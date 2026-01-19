# USDT 转账测试说明

## 测试脚本

测试脚本位于 `src/test/test-usdt-transfer.ts`，用于查询两个指定地址之间的 USDT 转账记录。

## 使用方法

### 1. 运行测试

```bash
npm run test:usdt
```

### 2. 测试配置

测试脚本会查询以下两个地址之间的 USDT 转账：

- **地址 1**: `0x1E4a6c1bdF4e430D3B953938187860B47fc08A32`
- **地址 2**: `0x84f219eed2257f537e671460cb27f6da5dadae3f`
- **USDT 合约**: `0x55d398326f99059fF775485246999027B3197955` (BSC)
- **扫描范围**: 最近 10000 个区块（约 3-4 天）

### 3. 修改测试地址

如果需要测试其他地址，可以修改 `src/test/test-usdt-transfer.ts` 文件中的以下变量：

```typescript
// 测试地址
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

// 扫描范围（最近 N 个区块）
const SCAN_BLOCK_RANGE = 10000;
```

## 测试结果

### 输出内容

测试脚本会输出：

1. **查询统计**
   - 扫描的区块范围
   - 发现的转账记录数量
   - 总金额

2. **详细转账记录**
   - 交易哈希
   - 发送方地址
   - 接收方地址
   - 转账金额
   - 转账方向
   - 区块号和时间
   - BSCScan 链接

3. **结果文件**
   - 保存到 `./data/usdt-transfers-{timestamp}.json`
   - 包含完整的查询结果和统计数据

### 示例输出

```
========== 查询完成 ==========
查询统计: {
  totalLogsScanned: 1234,
  transfersFound: 5,
  blockRange: "35000000 - 35010000"
}

========== 转账记录汇总 ==========
转账统计: {
  totalTransfers: 5,
  totalAmount: "10000.0 USDT"
}

========== 详细转账记录 ==========
转账 #1: {
  txHash: "0x...",
  from: "0x1E4a6c1bdF4e430D3B953938187860B47fc08A32",
  to: "0x84f219eed2257f537e671460cb27f6da5dadae3f",
  amount: "2000.0 USDT",
  direction: "0x1E4a6c1b... → 0x84f219ee...",
  blockNumber: 35000500,
  blockTime: "2026-01-15T10:30:00.000Z",
  explorer: "https://bscscan.com/tx/0x..."
}
```

## 常见问题

### 1. RPC 节点连接超时

**问题**: 所有 RPC 节点连接失败

**解决方案**:
1. 检查网络连接是否正常
2. 如果使用代理，确保代理配置正确
3. 尝试使用其他 RPC 节点（如 QuickNode、Infura、Alchemy）
4. 在 `.env` 文件中配置自定义 RPC URL：

```env
BSC_RPC_URL=https://your-custom-rpc-url.com
BSC_RPC_URL_BACKUP=https://your-backup-rpc-url.com
```

### 2. 未找到转账记录

**可能原因**:
1. 这两个地址之间确实没有 USDT 转账
2. 扫描范围太小（转账发生在更早的区块）
3. 地址输入错误

**解决方案**:
1. 扩大扫描范围（修改 `SCAN_BLOCK_RANGE`）
2. 检查地址是否正确
3. 在 BSCScan 上手动验证这两个地址之间是否有转账

### 3. 查询速度慢

**原因**: 扫描大量区块需要时间

**优化建议**:
1. 缩小扫描范围（如果知道大概的区块号）
2. 使用更快的 RPC 节点（如付费节点）
3. 减少批量大小（修改 `batchSize`）

## 技术说明

### 查询原理

1. 使用 `eth_getLogs` 查询 USDT 合约的 `Transfer` 事件
2. 过滤出涉及两个测试地址的转账
3. 解析事件数据获取转账详情
4. 获取交易回执和区块信息

### 性能优化

- 批量查询（每批 2000 个区块）
- 只查询 USDT 合约的 Transfer 事件
- 自动跳过失败的交易
- 使用多个 RPC 节点作为备用

## 扩展测试

### 测试其他 Token

修改测试脚本中的 Token 合约地址：

```typescript
// BUSD
const TOKEN_CONTRACT = '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56';
const TOKEN_DECIMALS = 18;

// USDC
const TOKEN_CONTRACT = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d';
const TOKEN_DECIMALS = 18;
```

### 测试多个地址

修改测试脚本，支持多个地址之间的转账查询：

```typescript
const TEST_ADDRESSES = [
  '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32',
  '0x84f219eed2257f537e671460cb27f6da5dadae3f',
  '0x...', // 更多地址
];
```
