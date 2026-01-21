# BYBIT 抵押品扫链服务

这是一个用于监控 BYBIT 抵押品链上转账的定时扫链服务，支持 BSC 和 Solana 两条链。

## 功能特性

- ✅ 支持 BSC 和 Solana 双链扫描
- ✅ 可配置的定时任务（支持 Cron 表达式）
- ✅ 自动识别转账方向（OC ↔ Bybit ↔ 质押钱包 ↔ 财务钱包）
- ✅ 白名单地址过滤和验证
- ✅ 扫链结果上报 `addUserMortgageScan` 接口
- ✅ 详细的日志记录（支持日志轮转）
- ✅ 自动故障转移（主 RPC 节点失败时切换到备用节点）
- ✅ 可配置的扫描优先级（优先执行 SOL 或 BSC）

## 项目结构

```
onchain-san/
├── src/
│   ├── config/           # 配置文件
│   │   └── index.ts      # 配置管理
│   ├── services/         # 核心服务
│   │   ├── whitelist.service.ts       # 白名单查询服务
│   │   ├── bsc-scanner.service.ts     # BSC 链扫描服务
│   │   ├── sol-scanner.service.ts     # Solana 链扫描服务
│   │   ├── scanner.service.ts         # 统一扫描服务
│   │   ├── scheduler.service.ts       # 定时任务调度服务
│   │   ├── storage.service.ts         # 扫描结果与转账存储
│   │   └── mortgage-scan-api.service.ts # 扫链数据上报 addUserMortgageScan
│   ├── types/            # TypeScript 类型定义
│   │   └── index.ts
│   ├── utils/            # 工具函数
│   │   └── logger.ts     # 日志工具
│   └── index.ts          # 应用入口
├── package.json
├── tsconfig.json
└── README.md
```

## 安装

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `env.example` 并创建 `.env` 文件（或按「两套环境」分别建 `.env.mainnet` / `.env.testnet`）：

```bash
cp env.example .env
```

编辑 `.env` 文件，配置以下参数：

```env
# API 配置
API_BASE_URL=https://onchaindao.finance
API_TOKEN=your_api_token_here

# Bybit 财务钱包地址（生产环境）
BYBIT_FINANCE_ADDRESS=0x0000000000000000000000000000000000000000

# BSC 链配置
BSC_RPC_URL=https://bsc-dataseed1.binance.org
BSC_RPC_URL_BACKUP=https://bsc-dataseed.bnbchain.org

# Solana 链配置
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_RPC_URL_BACKUP=https://solana-api.projectserum.com

# 扫描配置
SCAN_NETWORKS=BSC,SOL
SCAN_PRIORITY=SOL,BSC
SCAN_INTERVAL_MINUTES=60

# 定时任务配置（Cron 表达式）
# 每天 24:00 执行一次: 0 0 * * *
# 每 6 小时执行一次: 0 */6 * * *
# 每 4 小时执行一次: 0 */4 * * *
CRON_SCHEDULE=0 0 * * *

# 日志配置
LOG_LEVEL=info
LOG_DIR=./logs
# 日志保留天数（默认 7 天，可选 30 天）
LOG_RETENTION_DAYS=7

# 扫描区块配置
BSC_BLOCK_CONFIRMATIONS=12
SOL_BLOCK_CONFIRMATIONS=32
SCAN_BLOCK_RANGE=1000

# 扫描模式配置
# all: 扫描所有区块（较慢但更全面）
# transfers: 只扫描转账事件（更快，推荐，仅 BSC 有效）
SCAN_MODE=transfers
```

### 3. 编译 TypeScript

```bash
npm run build
```

## 两套环境（mainnet / testnet）

两套环境仅下列 5 项不同，其余配置相同：`API_BASE_URL`、`BSC_RPC_URL`、`BSC_RPC_URL_BACKUP`、`BYBIT_FINANCE_ADDRESS`、`OC_SERVICE_ADDRESS`。

| 项目 | mainnet | testnet |
|------|---------|---------|
| API_BASE_URL | https://onchaindao.finance | https://test1.onchaindao.finance |
| BSC RPC | bsc-rpc.publicnode.com / bsc-dataseed.bnbchain.org | bsc-testnet-rpc.publicnode.com / bsc-testnet-dataseed.bnbchain.org |
| BYBIT_FINANCE_ADDRESS / OC_SERVICE_ADDRESS | 主网地址 | 测试网地址 |

**配置：**

```bash
cp env.mainnet.example .env.mainnet
cp env.testnet.example .env.testnet
# 编辑 .env.mainnet、.env.testnet 中的 API_TOKEN、BYBIT_FINANCE_ADDRESS、OC_SERVICE_ADDRESS 等
```

**命令：**

| 命令 | 说明 |
|------|------|
| `npm run start:mainnet` | 生产：主网定时扫链（读 .env.mainnet） |
| `npm run start:testnet` | 生产：测试网定时扫链（读 .env.testnet） |
| `npm run dev:mainnet` | 开发：主网 |
| `npm run dev:testnet` | 开发：测试网 |
| `npm run scan:mainnet` | 一次性扫链+上报（主网） |
| `npm run scan:testnet` | 一次性扫链+上报（测试网） |

不指定 `ENV_FILE` 时使用 `.env`（默认可与 mainnet 一致）。

## 使用方法

### 启动服务

```bash
# 开发模式（使用 tsx）
npm run dev
# 或指定环境：npm run dev:mainnet | npm run dev:testnet

# 生产模式（使用编译后的代码）
npm start
# 或指定环境：npm run start:mainnet | npm run start:testnet
```

### 定时任务配置

通过 `CRON_SCHEDULE` 环境变量配置定时任务。支持标准的 Cron 表达式：

| 表达式 | 说明 | 示例 |
|--------|------|------|
| `0 0 * * *` | 每天 00:00 执行 | 每天午夜执行一次 |
| `0 */6 * * *` | 每 6 小时执行 | 00:00, 06:00, 12:00, 18:00 |
| `0 */4 * * *` | 每 4 小时执行 | 00:00, 04:00, 08:00, 12:00, 16:00, 20:00 |
| `0 0,12 * * *` | 每天 00:00 和 12:00 执行 | 每天两次 |
| `*/30 * * * *` | 每 30 分钟执行 | 每半小时执行一次 |

**Cron 表达式格式：**
```
* * * * *
│ │ │ │ │
│ │ │ │ └─── 星期几 (0-7, 0 和 7 都表示星期日)
│ │ │ └───── 月份 (1-12)
│ │ └─────── 日期 (1-31)
│ └───────── 小时 (0-23)
└─────────── 分钟 (0-59)
```

## 核心功能说明

### 1. 白名单查询

服务会定期从 API 获取用户白名单信息，包括：
- 用户 OC 钱包地址 (`userAddress`)
- 用户 Bybit 钱包地址 (`userWhitelistAddress1`)
- 用户 Bybit 质押钱包地址 (`userWhitelistAddress2`)

白名单数据会缓存 5 分钟，减少 API 调用。

### 2. 转账方向识别

服务会自动识别以下转账方向：

- **OC_TO_BYBIT**: 用户 OC 钱包 → 用户 Bybit 钱包
- **BYBIT_TO_OC**: 用户 Bybit 钱包 → 用户 OC 钱包
- **BYBIT_TO_STAKE**: 用户 Bybit 钱包 → 用户 Bybit 质押钱包
- **STAKE_TO_BYBIT**: 用户 Bybit 质押钱包 → 用户 Bybit 钱包
- **STAKE_TO_FINANCE**: 用户 Bybit 质押钱包 → Bybit 财务钱包
- **UNKNOWN**: 未知方向

### 3. 链上扫描

#### BSC 链扫描

支持两种扫描模式：

**1. 全部扫描模式 (`SCAN_MODE=all`)**
- 扫描所有区块中的所有交易
- 解析所有交易的日志
- 适用于需要完整数据的情况
- 速度较慢

**2. 转账扫描模式 (`SCAN_MODE=transfers`，推荐)**
- 直接查询 Transfer 事件日志
- 跳过不相关的交易
- **速度提升 10-100 倍**
- 只获取转账相关的数据
- 自动跳过失败的交易
- 等待足够的区块确认数（默认 12 个确认）

#### Solana 链扫描

- 监听 SPL Token 转账指令
- 支持原生 SOL 转账监控
- 支持批量扫描 slot（默认每批 50 个 slot）
- 等待足够的确认数（默认 32 个确认）

### 4. 日志系统

日志使用 Winston 实现，支持：

- **日志级别**: `error`, `warn`, `info`, `debug`
- **日志轮转**: 按天轮转，自动清理过期日志
- **日志保留**: 默认保留 7 天（可通过 `LOG_RETENTION_DAYS` 配置为 30 天）
- **日志文件**:
  - `error-YYYY-MM-DD.log`: 仅错误日志
  - `combined-YYYY-MM-DD.log`: 所有日志
- **控制台输出**: 开发环境同时输出到控制台
- **自动清理**: 每天凌晨 2:00 自动清理过期日志文件

日志目录：`./logs/`

### 5. 故障转移

- RPC 节点故障时自动切换到备用节点
- 扫描失败时继续扫描其他网络，不中断整体流程
- 白名单 API 失败时使用缓存数据

### 6. 数据与日志管理

- **自动清理**: 每天凌晨 2:00 自动清理过期的日志和数据文件
- **日志保留**: 默认保留 7 天，可通过 `LOG_RETENTION_DAYS` 配置（支持 7 或 30 天）
- **数据保留**: 默认保留 7 天，可通过 `DATA_RETENTION_DAYS` 配置（支持 7 或 30 天）
- **手动清理**: 支持手动触发清理任务

## 配置说明

### 网络配置

- `SCAN_NETWORKS`: 要扫描的网络，用逗号分隔（如：`BSC,SOL`）
- `SCAN_PRIORITY`: 扫描优先级，用逗号分隔（如：`SOL,BSC` 表示优先扫描 SOL）

### 区块确认数

- `BSC_BLOCK_CONFIRMATIONS`: BSC 链需要的区块确认数（默认 12）
- `SOL_BLOCK_CONFIRMATIONS`: Solana 链需要的确认数（默认 32）

### 扫描范围

- `SCAN_BLOCK_RANGE`: 每次扫描的区块范围（默认 1000）
  - BSC: 扫描最近 1000 个区块
  - SOL: 扫描最近 100,000 个 slot（因为 SOL 的 slot 增长更快）

### 扫描模式

- `SCAN_MODE`: 扫描模式（默认 `transfers`）
  - `all`: 扫描所有区块（较慢但更全面）
    - 扫描所有区块中的所有交易
    - 解析所有交易的日志
    - 适用于需要完整数据的情况
  - `transfers`: 只扫描转账事件（更快，推荐）
    - 直接查询 Transfer 事件日志
    - 跳过不相关的交易
    - **速度提升 10-100 倍**（取决于区块中的交易数量）
    - 仅对 BSC 有效，SOL 仍使用全部扫描模式

### 日志和数据保留配置

- `LOG_RETENTION_DAYS`: 日志保留天数（默认 7 天，可选 30 天）
  - 日志文件按天轮转
  - 自动清理超过保留期的日志文件
  - 清理任务每天凌晨 2:00 执行

- `DATA_RETENTION_DAYS`: 数据保留天数（默认 7 天，可选 30 天）
  - 扫描结果和转账记录文件自动清理
  - 基于文件修改时间判断是否过期
  - 清理任务每天凌晨 2:00 执行

## API 接口

### 白名单查询接口

**接口地址**: `GET /api/wallet/v1/getWhitelist`

**请求头**:
```
apiToken: your_api_token
```

**查询参数**:
- `network` (可选): `BSC` 或 `SOL`

**响应格式**:
```json
{
  "code": 0,
  "message": "success",
  "data": [
    {
      "tokenName": "CMBIMINT",
      "tokenAddress": "0x...",
      "userAddress": "0x...",
      "userWhitelistAddress1": "0x...",
      "userWhitelistAddress2": "0x..."
    }
  ]
}
```

### 扫链数据上报接口

**接口地址**: `POST /api/wallet/v1/addUserMortgageScan`

**请求头**:
```
apiToken: {API_TOKEN}
Content-Type: application/json
```

**Body**（每笔扫描到的转账一条）:
```json
{
  "from": "0x...",
  "to": "0x...",
  "type": 12,
  "amount": 10000,
  "tokenName": "OC_TEST",
  "txHash": "0x...",
  "txTime": 1705273000,
  "tokenAddress": "0x..."
}
```

**type 与转账方向**：12=OC→Bybit，21=Bybit→OC，23=Bybit→质押，32=质押→Bybit，34=质押→财务。`UNKNOWN` 不上报。

扫描完成后会自动将每笔相关转账上报至该接口；`API_TOKEN` 与白名单接口相同（`API_TOKEN` 环境变量）。

## 部署

### 使用 PM2 部署（推荐）

```bash
# 安装 PM2
npm install -g pm2

# 启动服务
pm2 start dist/index.js --name onchain-scan

# 查看状态
pm2 status

# 查看日志
pm2 logs onchain-scan

# 停止服务
pm2 stop onchain-scan

# 重启服务
pm2 restart onchain-scan
```

### 使用 systemd 部署

创建 `/etc/systemd/system/onchain-scan.service`:

```ini
[Unit]
Description=BYBIT Collateral Scan Service
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/onchain-san
ExecStart=/usr/bin/node /path/to/onchain-san/dist/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

启动服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable onchain-scan
sudo systemctl start onchain-scan
sudo systemctl status onchain-scan
```

## 监控和维护

### 查看日志

```bash
# 实时查看日志
tail -f logs/combined-$(date +%Y-%m-%d).log

# 查看错误日志
tail -f logs/error-$(date +%Y-%m-%d).log

# 搜索特定交易
grep "0x..." logs/combined-*.log
```

### 性能监控

服务会记录每次扫描的：
- 扫描的区块范围
- 发现的交易数量
- 扫描耗时
- 网络状态

### 故障排查

1. **RPC 节点连接失败**
   - 检查网络连接
   - 验证 RPC URL 是否正确
   - 检查备用节点是否可用

2. **白名单 API 失败**
   - 检查 API Token 是否正确
   - 验证 API 地址是否可访问
   - 查看错误日志获取详细信息

3. **扫描速度慢**
   - 使用 `transfers` 模式（`SCAN_MODE=transfers`）可以大幅提升速度
   - 调整 `SCAN_BLOCK_RANGE` 减少扫描范围
   - 增加 RPC 节点并发数
   - 检查网络延迟

## 开发

### 开发模式

```bash
npm run dev
```

### 编译

```bash
npm run build
```

### 类型检查

```bash
npx tsc --noEmit
```

## 注意事项

1. **RPC 节点限制**: 注意 RPC 节点的请求频率限制，避免被限流
2. **区块确认数**: 确保等待足够的区块确认，避免扫描未确认的交易
3. **日志存储**: 
   - 日志自动按天轮转，自动清理过期日志
   - 默认保留 7 天，可通过 `LOG_RETENTION_DAYS` 配置（支持 7 或 30 天）
   - 清理任务每天凌晨 2:00 自动执行
4. **数据存储**:
   - 数据文件自动清理过期数据
   - 默认保留 7 天，可通过 `DATA_RETENTION_DAYS` 配置（支持 7 或 30 天）
   - 清理任务每天凌晨 2:00 自动执行
5. **API Token 安全**: 妥善保管 API Token，不要提交到代码仓库
6. **时区设置**: 定时任务使用 `Asia/Shanghai` 时区

## 许可证

ISC

## 联系方式

如有问题或建议，请联系开发团队。
