# 查询两个地址之间的转账记录

## 原理说明

**是的，可以查询！** 只要知道两个钱包地址，就可以查询它们之间的转账记录。

### 查询方式

#### 1. 通过 Token 合约地址查询（推荐）

**原理**：
- 每个 ERC20 Token（如 USDT）都有合约地址
- 每次转账都会触发 `Transfer` 事件
- 事件中包含 `from`、`to` 和 `amount` 信息
- 通过查询这些事件，可以找到两个地址之间的转账

**步骤**：
1. 指定 Token 合约地址（如 USDT: `0x55d398326f99059fF775485246999027B3197955`）
2. 查询地址1的所有该 Token 转账记录
3. 过滤出与地址2相关的转账
4. 或者查询地址2的所有该 Token 转账记录
5. 过滤出与地址1相关的转账
6. 合并结果并去重

#### 2. 通过 RPC 节点直接查询（需要网络连接）

**原理**：
- 直接连接 BSC RPC 节点
- 查询指定区块范围内的 `Transfer` 事件日志
- 过滤出涉及两个地址的转账

**优点**：
- 不依赖第三方 API
- 可以查询任意区块范围

**缺点**：
- 需要网络能连接 RPC 节点
- 查询大量区块可能较慢

## 实现方式

### 方式1：使用 BSCScan API（推荐）

**优点**：
- 查询速度快
- 支持分页查询
- 数据准确

**缺点**：
- 免费版有速率限制（5 calls/sec）
- 币安交易所钱包地址可能需要 API Key

**使用方法**：
```bash
# 查询 USDT 转账
npm run test:usdt:api

# 查询所有 Token 转账
npm run test:token
```

### 方式2：使用 RPC 节点查询

**优点**：
- 不依赖第三方 API
- 可以查询任意区块范围

**缺点**：
- 需要网络能连接 RPC 节点
- 查询大量区块可能较慢

**使用方法**：
```bash
# 查询 USDT 转账（需要 RPC 连接）
npm run test:usdt
```

## 查询示例

### 示例1：查询 USDT 转账

```typescript
// 地址1
const address1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
// 地址2
const address2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';
// USDT 合约地址
const usdtContract = '0x55d398326f99059fF775485246999027B3197955';

// 查询地址1的所有 USDT 转账
// 过滤出与地址2相关的转账
// 结果：找到两个地址之间的 USDT 转账记录
```

### 示例2：查询其他 Token 转账

```typescript
// BUSD 合约地址
const busdContract = '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56';
// USDC 合约地址
const usdcContract = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d';

// 使用相同的查询逻辑，只需更换合约地址
```

## 查询限制

### BSCScan API 限制

1. **免费版限制**：
   - 5 calls/sec
   - 单次最多返回 10000 条记录
   - 需要分页查询大量记录

2. **币安交易所钱包地址**：
   - 转账记录可能非常多（数万到数十万条）
   - 建议使用 API Key 以提高查询限制
   - 需要分页查询所有记录

### RPC 节点限制

1. **网络连接**：
   - 需要能访问 BSC RPC 节点
   - 某些网络环境可能无法连接

2. **查询范围**：
   - 可以指定区块范围
   - 查询大量区块可能较慢

## 优化建议

### 1. 使用 API Key

注册 BSCScan API Key 以提高查询限制：
- 访问：https://bscscan.com/apis
- 在 `.env` 文件中设置：`BSCSCAN_API_KEY=your_api_key`

### 2. 指定区块范围

如果知道大概的转账时间，可以指定区块范围：
```typescript
// 只查询最近 10000 个区块（约 3-4 天）
const SCAN_BLOCK_RANGE = 10000;

// 或者指定具体区块范围
const startBlock = 35000000;
const endBlock = 35010000;
```

### 3. 分页查询

对于大量转账记录，使用分页查询：
```typescript
// 每次查询 10000 条
const offset = 10000;
let page = 1;
let hasMore = true;

while (hasMore) {
  // 查询第 page 页
  // 如果返回的记录数 < 10000，说明是最后一页
}
```

## 测试工具

项目提供了多个测试工具：

1. **`npm run test:usdt:api`** - 使用 BSCScan API 查询 USDT 转账
2. **`npm run test:usdt`** - 使用 RPC 节点查询 USDT 转账
3. **`npm run test:token`** - 查询所有 Token 转账（不限于 USDT）
4. **`npm run test:address`** - 检查地址信息
5. **`npm run test:txhash`** - 根据交易哈希查询

## 总结

**答案：可以查询！**

只要知道：
1. 两个钱包地址
2. Token 合约地址（如 USDT、BUSD、USDC 等）

就可以查询到它们之间的转账记录。

**推荐方式**：
- 使用 BSCScan API（`npm run test:usdt:api`）
- 注册 API Key 以提高查询限制
- 对于币安交易所钱包地址，使用分页查询
