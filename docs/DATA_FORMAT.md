# 扫描数据格式说明

## 数据存储与上报

扫描结果会保存在以下位置，且每条相关转账会同时上报至 `POST /api/wallet/v1/addUserMortgageScan`（见根目录 README 的「扫链数据上报接口」）。

1. **扫描结果文件**: `./data/scan-results-{network}-{timestamp}.json`（每个网络一个文件）
   - BSC: `scan-results-bsc-{timestamp}.json`
   - SOL: `scan-results-sol-{timestamp}.json`
2. **转账记录文件**: `./data/transfers-{network}-{date}.json`（每个网络一个文件）
   - BSC: `transfers-bsc-{date}.json`
   - SOL: `transfers-sol-{date}.json`
3. **日志文件**: `./logs/combined-{date}.log` 和 `./logs/error-{date}.log`

## 数据格式

### 1. 扫描结果文件格式

**BSC 网络文件**: `./data/scan-results-bsc-2026-01-15T23-57-46-180Z.json`
**SOL 网络文件**: `./data/scan-results-sol-2026-01-15T23-57-46-180Z.json`

每个网络单独一个文件，格式如下：

```json
{
  "network": "BSC",
  "timestamp": 1705273066180,
  "date": "2026-01-15T23:57:46.180Z",
  "summary": {
        "transactions": 3,
        "startBlock": 35000000,
        "endBlock": 35001000,
        "duration": 12000
  },
  "result": {
    "network": "BSC",
    "startBlock": 35000000,
    "endBlock": 35001000,
      "transactions": [
        {
          "txHash": "1111111111111111111111111111111111111111111111111111111111111111",
          "network": "SOL",
          "from": "USER_OC_WALLET_1",
          "to": "USER_BYBIT_WALLET_1",
          "amount": "1000.0",
          "tokenAddress": "CMBIMINT111111111111111111111111111111111111",
          "blockNumber": 1000050,
          "blockTime": 1705273000,
          "status": "success",
          "direction": "OC_TO_BYBIT",
          "whitelistItem": {
            "tokenName": "CMBIMINT",
            "tokenAddress": "CMBIMINT111111111111111111111111111111111111",
            "userAddress": "USER_OC_WALLET_1",
            "userWhitelistAddress1": "USER_BYBIT_WALLET_1",
            "userWhitelistAddress2": "USER_BYBIT_STAKE_WALLET_1"
          }
        }
      ],
      "timestamp": 1705273066180,
      "duration": 12000
    }
  }
}
```

### 2. 转账记录文件格式

文件路径: `./data/transfers-bsc-2026-01-15.json`

```json
{
  "network": "BSC",
  "date": "2026-01-15",
  "timestamp": 1705273066180,
  "total": 3,
  "new": 2,
  "transfers": [
    {
      "txHash": "0x1111111111111111111111111111111111111111111111111111111111111111",
      "network": "BSC",
      "from": "0x1111111111111111111111111111111111111111",
      "to": "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      "amount": "1000.0",
      "tokenAddress": "0x1234567890123456789012345678901234567890",
      "blockNumber": 35000500,
      "blockTime": 1705273000,
      "status": "success",
      "direction": "OC_TO_BYBIT",
      "whitelistItem": {
        "tokenName": "CMBIMINT",
        "tokenAddress": "0x1234567890123456789012345678901234567890",
        "userAddress": "0x1111111111111111111111111111111111111111",
        "userWhitelistAddress1": "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        "userWhitelistAddress2": "0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"
      }
    },
    {
      "txHash": "0x2222222222222222222222222222222222222222222222222222222222222222",
      "network": "BSC",
      "from": "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      "to": "0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD",
      "amount": "1000.0",
      "tokenAddress": "0x1234567890123456789012345678901234567890",
      "blockNumber": 35000510,
      "blockTime": 1705273010,
      "status": "success",
      "direction": "BYBIT_TO_STAKE",
      "whitelistItem": {
        "tokenName": "CMBIMINT",
        "tokenAddress": "0x1234567890123456789012345678901234567890",
        "userAddress": "0x1111111111111111111111111111111111111111",
        "userWhitelistAddress1": "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        "userWhitelistAddress2": "0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"
      }
    }
  ]
}
```

## 字段说明

### TransferRecord（转账记录）

| 字段 | 类型 | 说明 |
|------|------|------|
| `txHash` | string | 交易哈希 |
| `network` | 'BSC' \| 'SOL' | 网络类型 |
| `from` | string | 发送方地址 |
| `to` | string | 接收方地址 |
| `amount` | string | 转账金额（字符串格式，支持小数） |
| `tokenAddress` | string? | Token 合约地址（可选） |
| `blockNumber` | number | 区块号（BSC）或 Slot（SOL） |
| `blockTime` | number | 区块时间戳（Unix 时间戳） |
| `status` | 'success' \| 'failed' | 交易状态 |
| `direction` | TransferDirection | 转账方向（见下方） |
| `whitelistItem` | WhitelistItem? | 关联的白名单项（可选） |

### TransferDirection（转账方向）

- `OC_TO_BYBIT`: 用户 OC 钱包 → 用户 Bybit 钱包
- `BYBIT_TO_OC`: 用户 Bybit 钱包 → 用户 OC 钱包
- `BYBIT_TO_STAKE`: 用户 Bybit 钱包 → 用户 Bybit 抵押钱包
- `STAKE_TO_BYBIT`: 用户 Bybit 抵押钱包 → 用户 Bybit 钱包
- `STAKE_TO_FINANCE`: 用户 Bybit 抵押钱包 → Bybit 财务钱包
- `UNKNOWN`: 未知方向

### WhitelistItem（白名单项）

| 字段 | 类型 | 说明 |
|------|------|------|
| `tokenName` | string? | Token 名称（可选） |
| `tokenAddress` | string? | Token 合约地址（可选） |
| `userAddress` | string | 用户 OC 钱包地址 |
| `userWhitelistAddress1` | string | 用户 Bybit 钱包地址 |
| `userWhitelistAddress2` | string | 用户 Bybit 抵押钱包地址 |

## 文件命名规则

### 扫描结果文件
- 格式: `scan-results-{network}-{ISO-timestamp}.json`
- 示例: 
  - `scan-results-bsc-2026-01-15T23-57-46-180Z.json`
  - `scan-results-sol-2026-01-15T23-57-46-180Z.json`
- 说明: 每个网络单独生成一个文件

### 转账记录文件
- 格式: `transfers-{network}-{date}.json`
- 示例: 
  - `transfers-bsc-2026-01-15.json`
  - `transfers-sol-2026-01-15.json`
- 说明: 按网络和日期分组，同一天的记录会合并到同一个文件

## 数据去重

转账记录文件会自动去重：
- 基于 `txHash` 判断是否重复
- 如果同一天多次扫描，新发现的交易会追加到文件
- `total`: 文件中的总记录数
- `new`: 本次新增的记录数

## 数据目录结构

```
data/
├── scan-results-bsc-2026-01-15T00-00-00-000Z.json
├── scan-results-sol-2026-01-15T00-00-00-000Z.json
├── scan-results-bsc-2026-01-15T12-00-00-000Z.json
├── scan-results-sol-2026-01-15T12-00-00-000Z.json
├── transfers-bsc-2026-01-15.json
├── transfers-sol-2026-01-15.json
├── transfers-bsc-2026-01-16.json
└── transfers-sol-2026-01-16.json
```

## 使用示例

### 读取扫描结果

```typescript
import { storageService } from './services/storage.service';

// 列出 BSC 网络的扫描结果文件
const bscFiles = await storageService.listScanResults('BSC');

// 列出 SOL 网络的扫描结果文件
const solFiles = await storageService.listScanResults('SOL');

// 读取最新的 BSC 扫描结果
const latestBscFile = bscFiles[bscFiles.length - 1];
const bscData = await storageService.readScanResults(latestBscFile);
console.log(`BSC 网络发现 ${bscData.summary.transactions} 笔交易`);

// 读取最新的 SOL 扫描结果
const latestSolFile = solFiles[solFiles.length - 1];
const solData = await storageService.readScanResults(latestSolFile);
console.log(`SOL 网络发现 ${solData.summary.transactions} 笔交易`);
```

### 读取转账记录

```typescript
// 列出 BSC 网络的转账记录文件
const files = await storageService.listTransferFiles('BSC');

// 读取指定日期的转账记录
const data = await storageService.readScanResults('transfers-bsc-2026-01-15.json');
console.log(`共 ${data.total} 笔转账，本次新增 ${data.new} 笔`);
```

## 配置

数据存储目录可以通过环境变量配置（未来版本）：

```env
DATA_DIR=./data
```

默认目录: `./data`

## 注意事项

1. **文件大小**: 如果交易量很大，文件可能会很大，建议定期归档
2. **磁盘空间**: 确保有足够的磁盘空间存储数据文件
3. **备份**: 建议定期备份 `data/` 目录
4. **清理**: 可以手动删除旧的数据文件，或添加自动清理策略
