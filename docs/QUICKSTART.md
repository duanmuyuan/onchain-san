# 快速开始指南

## 1. 环境要求

- Node.js >= 16
- npm >= 7

## 2. 安装

### 方式一：使用安装脚本（推荐）

```bash
chmod +x scripts/setup.sh
./scripts/setup.sh
```

### 方式二：手动安装

```bash
# 安装依赖
npm install

# 创建环境变量文件
cp env.example .env

# 编辑 .env 文件，配置参数
# ...

# 编译 TypeScript
npm run build
```

## 3. 配置

编辑 `.env` 文件，至少需要配置以下参数：

```env
# API Token（必需）
API_TOKEN=your_api_token_here

# Bybit 财务钱包地址（必需）
BYBIT_FINANCE_ADDRESS=0x...

# 定时任务配置（必需）
CRON_SCHEDULE=0 0 * * *  # 每天 00:00 执行
```

### 常用定时配置示例

```env
# 每天 00:00 执行一次
CRON_SCHEDULE=0 0 * * *

# 每 6 小时执行一次（00:00, 06:00, 12:00, 18:00）
CRON_SCHEDULE=0 */6 * * *

# 每 4 小时执行一次
CRON_SCHEDULE=0 */4 * * *

# 每天 00:00 和 12:00 执行
CRON_SCHEDULE=0 0,12 * * *

# 每 30 分钟执行一次
CRON_SCHEDULE=*/30 * * * *
```

## 4. 启动

### 开发模式

```bash
npm run dev
```

### 生产模式

```bash
npm start
# 或指定环境：npm run start:mainnet | npm run start:testnet
```

### 两套环境（mainnet / testnet）

两套环境仅 5 项不同：`API_BASE_URL`、`BSC_RPC_URL`、`BSC_RPC_URL_BACKUP`、`BYBIT_FINANCE_ADDRESS`、`OC_SERVICE_ADDRESS`。复制 `env.mainnet.example` → `.env.mainnet`、`env.testnet.example` → `.env.testnet` 后，用 `npm run start:mainnet` / `npm run start:testnet`、`npm run dev:mainnet` / `npm run dev:testnet`、`npm run scan:mainnet` / `npm run scan:testnet` 分别运行。

### 使用 PM2（推荐用于生产环境）

```bash
# 安装 PM2
npm install -g pm2

# 启动服务（mainnet / testnet 二选一，通过 ENV_FILE 区分）
ENV_FILE=.env.mainnet pm2 start dist/index.js --name onchain-scan-mainnet
# 或: ENV_FILE=.env.testnet pm2 start dist/index.js --name onchain-scan-testnet

# 查看状态
pm2 status

# 查看日志
pm2 logs onchain-scan
```

## 5. 验证

服务启动后，你应该看到类似以下的日志：

```
2024-01-01 00:00:00.000 [info]: ========== BYBIT 抵押品扫链服务启动 ==========
2024-01-01 00:00:00.000 [info]: 配置信息 { networks: [ 'BSC', 'SOL' ], ... }
2024-01-01 00:00:00.000 [info]: 启动定时任务，Cron 表达式: 0 0 * * *
2024-01-01 00:00:00.000 [info]: 定时任务已启动
2024-01-01 00:00:00.000 [info]: 服务已启动，等待定时任务触发...
```

## 6. 查看日志

```bash
# 实时查看日志
tail -f logs/combined-$(date +%Y-%m-%d).log

# 查看错误日志
tail -f logs/error-$(date +%Y-%m-%d).log
```

## 7. 停止服务

### 开发模式

按 `Ctrl+C` 停止

### PM2

```bash
pm2 stop onchain-scan
```

## 常见问题

### Q: 服务启动失败，提示找不到模块

A: 确保已运行 `npm install` 安装所有依赖

### Q: 编译失败

A: 检查 TypeScript 版本，确保使用 `npm install` 安装的版本

### Q: 定时任务不执行

A: 
1. 检查 Cron 表达式是否正确
2. 检查系统时区设置
3. 查看日志确认任务是否已启动

### Q: RPC 节点连接失败

A:
1. 检查网络连接
2. 验证 RPC URL 是否正确
3. 服务会自动切换到备用节点

### Q: 白名单 API 调用失败

A:
1. 检查 API Token 是否正确
2. 验证 API 地址是否可访问
3. 查看错误日志获取详细信息

## 下一步

- 阅读 [README.md](../README.md) 了解详细功能与 API 说明
- 配置生产环境部署
- 设置监控和告警
