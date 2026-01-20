# 扫描数据维度与数据量说明

## 一、数据维度

### 1.1 每条转账记录（TransferRecord）包含的字段

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `txHash` | string | 交易哈希（唯一标识） | `0x1234...5678` |
| `network` | 'BSC' \| 'SOL' | 网络类型 | `BSC` |
| `from` | string | 发送方钱包地址 | `0x1111...1111` |
| `to` | string | 接收方钱包地址 | `0x2222...2222` |
| `amount` | string | 转账金额（字符串格式，支持小数） | `"1000.0"` |
| `tokenAddress` | string? | Token 合约地址（可选） | `0x55d398326f99059fF775485246999027B3197955` (USDT) |
| `blockNumber` | number | 区块号（BSC）或 Slot（SOL） | `35000500` |
| `blockTime` | number | 区块时间戳（Unix 时间戳，秒） | `1705273000` |
| `status` | 'success' \| 'failed' | 交易状态 | `success` |
| `direction` | TransferDirection | 转账方向（见下方） | `OC_TO_BYBIT` |
| `whitelistItem` | WhitelistItem? | 关联的白名单项（可选） | 见下方 |

### 1.2 转账方向（TransferDirection）

系统会自动识别转账方向，共 6 种类型：

| 方向 | 说明 | 示例 |
|------|------|------|
| `OC_TO_BYBIT` | 用户 OC 钱包 → 用户 Bybit 钱包 | 用户充值到交易所 |
| `BYBIT_TO_OC` | 用户 Bybit 钱包 → 用户 OC 钱包 | 用户从交易所提现 |
| `BYBIT_TO_STAKE` | 用户 Bybit 钱包 → 用户 Bybit 抵押钱包 | 用户进行抵押操作 |
| `STAKE_TO_BYBIT` | 用户 Bybit 抵押钱包 → 用户 Bybit 钱包 | 用户解除抵押 |
| `STAKE_TO_FINANCE` | 用户 Bybit 抵押钱包 → Bybit 财务钱包 | 抵押资金转入财务钱包 |
| `UNKNOWN` | 未知方向（不在白名单中的转账） | 其他转账 |

### 1.3 白名单项（WhitelistItem）

如果转账涉及白名单地址，会包含以下信息：

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `tokenName` | string? | Token 名称（可选） | `USDT` |
| `tokenAddress` | string? | Token 合约地址（可选） | `0x55d398326f99059fF775485246999027B3197955` |
| `userAddress` | string | 用户 OC 钱包地址 | `0x1111...1111` |
| `userWhitelistAddress1` | string | 用户 Bybit 钱包地址 | `0x2222...2222` |
| `userWhitelistAddress2` | string | 用户 Bybit 抵押钱包地址 | `0x3333...3333` |

### 1.4 扫描结果文件结构

每次扫描会生成一个 JSON 文件，包含以下结构：

```json
{
  "network": "BSC",
  "timestamp": 1705273066180,
  "date": "2026-01-15T23:57:46.180Z",
  "summary": {
    "transactions": 10,        // 发现的转账记录数
    "startBlock": 35000000,     // 起始区块
    "endBlock": 35001000,       // 结束区块
    "duration": 12000          // 扫描耗时（毫秒）
  },
  "result": {
    "network": "BSC",
    "startBlock": 35000000,
    "endBlock": 35001000,
    "transactions": [           // TransferRecord 数组
      {
        "txHash": "0x...",
        "network": "BSC",
        "from": "0x...",
        "to": "0x...",
        "amount": "1000.0",
        "tokenAddress": "0x...",
        "blockNumber": 35000500,
        "blockTime": 1705273000,
        "status": "success",
        "direction": "OC_TO_BYBIT",
        "whitelistItem": { ... }
      }
    ],
    "timestamp": 1705273066180,
    "duration": 12000
  }
}
```

## 二、数据量

### 2.1 扫描范围

**默认配置**：
- **扫描区块数**：`1000` 个区块（`SCAN_BLOCK_RANGE=1000`）
- **BSC 链出块时间**：约 3 秒/区块
- **时间跨度**：1000 个区块 ≈ **50 分钟**的历史数据

**可配置参数**：
- 通过 `.env` 文件修改 `SCAN_BLOCK_RANGE` 来调整扫描范围
- 例如：`SCAN_BLOCK_RANGE=5000` 会扫描约 **4 小时**的历史数据

### 2.2 扫描模式

系统支持两种扫描模式：

#### 模式 1：`transfers`（推荐，默认）
- **说明**：只扫描 ERC20 Transfer 事件日志
- **优点**：
  - 速度快（直接查询事件日志，无需遍历所有区块）
  - 资源消耗低
  - 适合只关注转账的场景
- **扫描方式**：
  - 使用 `getLogs` API 查询 Transfer 事件
  - 批量查询（每批 1000 个区块）
  - 只返回涉及白名单地址的转账

#### 模式 2：`all`
- **说明**：扫描所有区块，遍历所有交易
- **优点**：
  - 更全面，不会遗漏任何交易
- **缺点**：
  - 速度慢（需要遍历每个区块和每笔交易）
  - 资源消耗高
- **扫描方式**：
  - 批量扫描区块（每批 100 个区块）
  - 遍历每个区块的所有交易
  - 解析每笔交易的日志

### 2.3 数据过滤

**重要**：系统只会保存**涉及白名单地址的转账**，不相关的转账会被过滤掉。

过滤逻辑：
1. 从 API 获取白名单地址列表
2. 扫描时检查转账的 `from` 和 `to` 地址
3. 只有当 `from` 或 `to` 在白名单中时，才会保存该转账记录
4. 这样可以大幅减少数据量，只关注相关交易

### 2.4 实际数据量估算

#### BSC 链数据量估算

假设条件：
- 扫描范围：1000 个区块（约 50 分钟）
- BSC 链平均每秒约 0.33 个区块
- 每个区块平均约 100 笔交易
- 其中约 30% 是 ERC20 转账
- 白名单地址相关的转账占比：假设 0.1%（实际取决于白名单规模）

**估算结果**：
- 总交易数：1000 区块 × 100 交易/区块 = **100,000 笔交易**
- ERC20 转账数：100,000 × 30% = **30,000 笔转账**
- 相关转账数（涉及白名单）：30,000 × 0.1% = **约 30 笔转账**

**实际数据量**：
- 每条转账记录约 **500 字节**（JSON 格式）
- 30 笔转账 ≈ **15 KB**
- 加上文件元数据，单个扫描结果文件约 **20-30 KB**

#### 每日数据量估算

假设每天扫描 1 次（默认配置 `CRON_SCHEDULE=0 0 * * *`）：
- 每次扫描：约 30 笔转账
- 每天：30 笔转账
- 每周（7 天）：210 笔转账 ≈ **100-150 KB**
- 每月（30 天）：900 笔转账 ≈ **450-600 KB**

**注意**：实际数据量取决于：
1. 白名单地址数量
2. 这些地址的交易活跃度
3. 扫描的区块范围
4. 链上整体交易量

### 2.5 数据存储

#### 文件类型

1. **扫描结果文件**：
   - 格式：`scan-results-{network}-{timestamp}.json`
   - 示例：`scan-results-bsc-2026-01-15T23-57-46-180Z.json`
   - 每次扫描生成一个文件

2. **转账记录文件**：
   - 格式：`transfers-{network}-{date}.json`
   - 示例：`transfers-bsc-2026-01-15.json`
   - 按日期合并，同一天的记录会追加到同一个文件
   - 自动去重（基于 `txHash`）

#### 数据保留

- **默认保留**：7 天（`DATA_RETENTION_DAYS=7`）
- **可配置**：通过 `.env` 修改 `DATA_RETENTION_DAYS`
- **自动清理**：每天定时清理过期数据

#### 存储位置

- **默认目录**：`./data`
- **可配置**：通过 `.env` 修改 `DATA_DIR`

## 三、数据示例

### 3.1 单条转账记录示例

```json
{
  "txHash": "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
  "network": "BSC",
  "from": "0x1E4a6c1bdF4e430D3B953938187860B47fc08A32",
  "to": "0x84f219eed2257f537e671460cb27f6da5dadae3f",
  "amount": "1000.0",
  "tokenAddress": "0x55d398326f99059fF775485246999027B3197955",
  "blockNumber": 35000500,
  "blockTime": 1705273000,
  "status": "success",
  "direction": "OC_TO_BYBIT",
  "whitelistItem": {
    "tokenName": "USDT",
    "tokenAddress": "0x55d398326f99059fF775485246999027B3197955",
    "userAddress": "0x1E4a6c1bdF4e430D3B953938187860B47fc08A32",
    "userWhitelistAddress1": "0x84f219eed2257f537e671460cb27f6da5dadae3f",
    "userWhitelistAddress2": "0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD"
  }
}
```

### 3.2 扫描结果文件示例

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
        "txHash": "0x1111...",
        "network": "BSC",
        "from": "0x1E4a...",
        "to": "0x84f2...",
        "amount": "1000.0",
        "tokenAddress": "0x55d3...",
        "blockNumber": 35000500,
        "blockTime": 1705273000,
        "status": "success",
        "direction": "OC_TO_BYBIT",
        "whitelistItem": { ... }
      },
      {
        "txHash": "0x2222...",
        "network": "BSC",
        "from": "0x84f2...",
        "to": "0xDDDD...",
        "amount": "1000.0",
        "tokenAddress": "0x55d3...",
        "blockNumber": 35000510,
        "blockTime": 1705273010,
        "status": "success",
        "direction": "BYBIT_TO_STAKE",
        "whitelistItem": { ... }
      }
    ],
    "timestamp": 1705273066180,
    "duration": 12000
  }
}
```

## 四、配置建议

### 4.1 根据需求调整扫描范围

- **高频扫描**（每 1 小时）：
  - `SCAN_BLOCK_RANGE=1000`（约 50 分钟数据）
  - `SCAN_INTERVAL_MINUTES=60`

- **中频扫描**（每 6 小时）：
  - `SCAN_BLOCK_RANGE=5000`（约 4 小时数据）
  - `SCAN_INTERVAL_MINUTES=360`

- **低频扫描**（每天 1 次）：
  - `SCAN_BLOCK_RANGE=10000`（约 8 小时数据）
  - `CRON_SCHEDULE=0 0 * * *`

### 4.2 数据保留策略

- **开发/测试环境**：
  - `DATA_RETENTION_DAYS=7`（保留 7 天）

- **生产环境**：
  - `DATA_RETENTION_DAYS=30`（保留 30 天）
  - 建议定期备份重要数据

### 4.3 性能优化

- **推荐使用 `transfers` 模式**：
  - 速度更快
  - 资源消耗更低
  - 适合大多数场景

- **如果数据量很大**：
  - 考虑增加扫描频率，减少每次扫描的区块范围
  - 例如：每 1 小时扫描 1000 个区块，而不是每天扫描 10000 个区块

## 五、总结

### 数据维度
- **11 个核心字段**：交易哈希、网络、发送方、接收方、金额、Token 地址、区块号、时间戳、状态、方向、白名单项
- **6 种转账方向**：自动识别转账流向
- **白名单关联**：自动关联用户钱包和交易所钱包

### 数据量
- **默认扫描**：1000 个区块（约 50 分钟数据）
- **实际数据**：每次扫描约 10-50 笔相关转账（取决于白名单规模）
- **存储大小**：每次扫描约 20-30 KB，每天约 100-150 KB
- **自动过滤**：只保存涉及白名单地址的转账，大幅减少数据量

### 优势
1. **精准过滤**：只关注相关交易，不存储无关数据
2. **自动识别**：自动识别转账方向和关联白名单
3. **高效存储**：按日期合并，自动去重
4. **自动清理**：定期清理过期数据，节省存储空间
