# 实现说明文档

## 架构设计

### 整体架构

```
┌─────────────────┐
│   index.ts      │  ← 应用入口，启动定时任务
└────────┬────────┘
         │
┌────────▼────────┐
│ SchedulerService│  ← 定时任务调度器
└────────┬────────┘
         │
┌────────▼────────┐
│ ScannerService  │  ← 统一扫描服务（协调多链）
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼───┐ ┌──▼────┐
│  BSC  │ │  SOL  │  ← 链扫描服务
│Scanner│ │Scanner│
└───┬───┘ └──┬────┘
    │        │
┌───▼────────▼───┐
│WhitelistService│  ← 白名单查询服务
└────────────────┘

Scheduler 在扫描完成后还会调用：StorageService（落盘）、MortgageScanApiService（POST addUserMortgageScan 上报扫链数据）。
```

## 核心模块说明

### 1. 配置管理 (`src/config/index.ts`)

- 从环境变量读取配置
- 支持默认值
- 类型安全的配置对象

**关键配置项：**
- API 配置（baseUrl, token）
- 网络配置（BSC, SOL RPC 节点）
- 扫描配置（网络列表、优先级、区块范围）
- 定时任务配置（Cron 表达式）
- 日志配置

### 2. 日志系统 (`src/utils/logger.ts`)

使用 Winston 实现：

- **日志级别**: error, warn, info, debug
- **日志轮转**: 按天轮转，使用 `winston-daily-rotate-file`
- **日志文件**:
  - `error-YYYY-MM-DD.log`: 仅错误日志
  - `combined-YYYY-MM-DD.log`: 所有日志
- **控制台输出**: 开发环境同时输出到控制台
- **日志格式**: JSON 格式（文件），彩色格式（控制台）

### 3. 白名单服务 (`src/services/whitelist.service.ts`)

**功能：**
- 从 API 获取白名单数据
- 支持按网络过滤（BSC/SOL）
- 5 分钟缓存机制
- 故障时使用缓存数据

**API 调用：**
```
GET /api/wallet/v1/getWhitelist
Headers: apiToken: {token}
Query: network=BSC|SOL (可选)
```

**数据结构：**
```typescript
{
  userAddress: string;           // 用户 OC 钱包地址
  userWhitelistAddress1: string; // 用户 Bybit 钱包地址
  userWhitelistAddress2: string; // 用户 Bybit 质押钱包地址
}
```

### 4. BSC 链扫描服务 (`src/services/bsc-scanner.service.ts`)

**核心功能：**

1. **区块扫描**
   - 批量扫描区块（每批 100 个）
   - 等待足够的区块确认（默认 12 个）
   - 自动故障转移到备用 RPC 节点

2. **交易解析**
   - 监听 ERC20 Token 的 `Transfer` 事件
   - 事件签名: `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef`
   - 解析 from, to, amount

3. **转账方向识别**
   - 根据白名单数据识别转账方向
   - 支持 6 种转账方向类型

4. **状态管理**
   - 记录最后扫描的区块号
   - 支持断点续扫

**技术细节：**
- 使用 `ethers.js` 与 BSC 链交互
- 主 RPC 失败时自动切换到备用节点
- 跳过失败的交易（status !== 1）

### 5. Solana 链扫描服务 (`src/services/sol-scanner.service.ts`)

**核心功能：**

1. **Slot 扫描**
   - 批量扫描 slot（每批 50 个）
   - 等待足够的确认数（默认 32 个）
   - 自动故障转移到备用 RPC 节点

2. **交易解析**
   - 解析 SPL Token 转账指令
   - 解析原生 SOL 转账（通过 balance 变化）
   - 支持 `transfer` 和 `transferChecked` 指令

3. **转账方向识别**
   - 与 BSC 相同的识别逻辑
   - 支持相同的转账方向类型

4. **状态管理**
   - 记录最后扫描的 slot
   - 支持断点续扫

**技术细节：**
- 使用 `@solana/web3.js` 与 Solana 链交互
- 主 RPC 失败时自动切换到备用节点
- 跳过失败的交易（meta.err 存在）

**注意：**
- SOL 的 slot 增长比 BSC 的区块快得多
- 扫描范围需要乘以 100（`blockRange * 100`）

### 6. 统一扫描服务 (`src/services/scanner.service.ts`)

**功能：**
- 协调多个链的扫描
- 按照配置的优先级顺序执行
- 单个链失败不影响其他链
- 返回统一的扫描结果格式

**扫描流程：**
1. 获取配置的网络列表
2. 按照优先级排序
3. 依次扫描每个网络
4. 汇总结果

### 7. 定时任务调度服务 (`src/services/scheduler.service.ts`)

**功能：**
- 使用 `node-cron` 实现定时任务
- 支持标准 Cron 表达式
- 使用 `Asia/Shanghai` 时区
- 支持手动触发扫描

**任务管理：**
- 启动/停止任务
- 任务状态查询
- 优雅关闭支持

### 8. 扫链上报服务 (`src/services/mortgage-scan-api.service.ts`)

**功能：**
- 将扫描到的转账记录上报至 `POST /api/wallet/v1/addUserMortgageScan`
- 请求头 `apiToken` 使用 `config.api.token`（与白名单接口相同）
- 将 `TransferDirection` 映射为接口 `type`：OC_TO_BYBIT→12，BYBIT_TO_OC→21，BYBIT_TO_STAKE→23，STAKE_TO_BYBIT→32，STAKE_TO_FINANCE→34；`UNKNOWN` 不上报

**调用时机：** 在 Scheduler 的 `executeScan` 中，保存完扫描结果与转账文件后，按网络批量上报。

### 9. 存储服务 (`src/services/storage.service.ts`)

**功能：** 将扫描结果与转账记录写入 `./data` 目录，支持按网络、按日期的文件命名与去重，以及过期数据清理。

## 转账方向识别逻辑

### 转账方向类型

1. **OC_TO_BYBIT**: 用户 OC 钱包 → 用户 Bybit 钱包
   - 条件: from = userAddress, to = userWhitelistAddress1

2. **BYBIT_TO_OC**: 用户 Bybit 钱包 → 用户 OC 钱包
   - 条件: from = userWhitelistAddress1, to = userAddress

3. **BYBIT_TO_STAKE**: 用户 Bybit 钱包 → 用户 Bybit 质押钱包
   - 条件: from = userWhitelistAddress1, to = userWhitelistAddress2

4. **STAKE_TO_BYBIT**: 用户 Bybit 质押钱包 → 用户 Bybit 钱包
   - 条件: from = userWhitelistAddress2, to = userWhitelistAddress1

5. **STAKE_TO_FINANCE**: 用户 Bybit 质押钱包 → Bybit 财务钱包
   - 条件: from = userWhitelistAddress2, to = BYBIT_FINANCE_ADDRESS

6. **UNKNOWN**: 未知方向
   - 其他所有情况

### 识别算法

```typescript
1. 查找 from 地址对应的白名单项
2. 查找 to 地址对应的白名单项
3. 根据地址类型（userAddress, userWhitelistAddress1, userWhitelistAddress2）判断方向
4. 如果 to 是财务钱包地址，判断为 STAKE_TO_FINANCE
5. 其他情况返回 UNKNOWN
```

## 数据流

### 扫描流程

```
1. 定时任务触发
   ↓
2. 获取白名单数据（带缓存）
   ↓
3. 按优先级扫描网络
   ├─→ BSC: 扫描区块 → 解析交易 → 识别方向
   └─→ SOL: 扫描 slot → 解析交易 → 识别方向
   ↓
4. 汇总结果
   ↓
5. 保存到文件（StorageService：scan-results、transfers）
   ↓
6. 上报 addUserMortgageScan（MortgageScanApiService，每条转账一条）
   ↓
7. 记录日志
```

### 交易处理流程

```
1. 获取区块/交易
   ↓
2. 解析 Transfer 事件/指令
   ↓
3. 检查是否涉及白名单地址
   ↓
4. 识别转账方向
   ↓
5. 创建 TransferRecord
   ↓
6. 记录日志
```

## 错误处理

### 分层错误处理

1. **RPC 节点错误**
   - 自动切换到备用节点
   - 记录警告日志

2. **API 错误**
   - 使用缓存数据
   - 记录错误日志
   - 不中断扫描流程

3. **单个交易错误**
   - 记录错误日志
   - 继续处理其他交易

4. **单个网络错误**
   - 记录错误日志
   - 继续扫描其他网络

5. **全局错误**
   - 记录错误日志
   - 优雅关闭服务

## 性能优化

1. **批量处理**
   - BSC: 每批 100 个区块
   - SOL: 每批 50 个 slot

2. **缓存机制**
   - 白名单数据缓存 5 分钟
   - 减少 API 调用

3. **并发控制**
   - 顺序扫描区块，避免 RPC 限流
   - 可配置扫描范围

4. **故障转移**
   - 主节点失败时自动切换
   - 减少重试时间

## 扩展性

### 添加新链

1. 创建新的扫描服务（参考 `bsc-scanner.service.ts`）
2. 实现 `scan()` 方法
3. 在 `scanner.service.ts` 中添加网络支持
4. 更新配置和类型定义

### 添加新功能

1. **数据库存储**
   - 在 `scheduler.service.ts` 的 `executeScan()` 中添加保存逻辑
   - 使用 ORM（如 TypeORM, Prisma）

2. **通知功能**
   - 在扫描完成后发送通知
   - 支持邮件、Webhook、短信等

3. **API 服务**
   - 添加 REST API 查询扫描结果
   - 使用 Express 或 Fastify

## 安全考虑

1. **API Token**
   - 存储在环境变量中
   - 不要提交到代码仓库
   - 使用 `.gitignore` 忽略 `.env`

2. **RPC 节点**
   - 使用 HTTPS
   - 考虑使用私有节点

3. **日志**
   - 避免记录敏感信息
   - 定期清理旧日志

## 监控指标

建议监控以下指标：

1. **扫描性能**
   - 每次扫描耗时
   - 发现的交易数量
   - 扫描的区块范围

2. **错误率**
   - RPC 节点错误次数
   - API 调用失败次数
   - 交易解析失败次数

3. **系统资源**
   - CPU 使用率
   - 内存使用率
   - 磁盘空间（日志）

4. **业务指标**
   - 各方向转账数量
   - 涉及的用户数量
   - 转账总金额

## 测试建议

1. **单元测试**
   - 测试转账方向识别逻辑
   - 测试白名单查询
   - 测试配置解析

2. **集成测试**
   - 测试完整的扫描流程
   - 测试错误处理
   - 测试故障转移

3. **端到端测试**
   - 在测试网络运行完整流程
   - 验证扫描结果准确性

## 部署建议

1. **使用 PM2**
   - 自动重启
   - 日志管理
   - 进程监控

2. **使用 Docker**
   - 环境隔离
   - 易于部署
   - 版本管理

3. **使用 systemd**
   - 系统级服务管理
   - 开机自启
   - 资源限制

4. **监控和告警**
   - 使用 Prometheus + Grafana
   - 设置告警规则
   - 监控关键指标
