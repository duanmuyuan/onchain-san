# 查询不到转账记录的问题和解决方案

## 问题诊断

### 当前情况

查询两个地址之间的转账记录时，返回：
- **API 状态**: `status: "0"`
- **错误信息**: `"You are using a deprecated V1 endpoint"`
- **结果**: 查询不到转账记录

### 根本原因

1. **没有 BSCScan API Key**
   - 币安交易所钱包地址（如 `0x1E4a6c1bdF4e430D3B953938187860B47fc08A32`）转账记录非常多
   - BSCScan API 在没有 API Key 的情况下，对这类地址的查询有限制
   - 免费 API 可能无法完整查询币安交易所钱包地址的历史记录

2. **API 版本问题**
   - BSCScan 提示 V1 端点已弃用
   - 但 V2 端点返回 404
   - V1 端点仍然可用，但需要 API Key

## 解决方案

### 方案1：注册 BSCScan API Key（推荐）

**步骤**：

1. **注册账号并获取 API Key**
   - 访问：https://bscscan.com/apis
   - 注册账号（免费）
   - 创建 API Key（免费版限制：5 calls/sec）

2. **配置 API Key**
   ```bash
   # 在 .env 文件中添加
   BSCSCAN_API_KEY=your_api_key_here
   ```

3. **重新运行查询**
   ```bash
   npm run test:query
   ```

**优点**：
- ✅ 免费
- ✅ 查询速度快
- ✅ 可以查询币安交易所钱包地址
- ✅ 支持分页查询大量记录

### 方案2：使用 RPC 节点直接查询

**步骤**：

1. **确保网络能连接 BSC RPC 节点**
   ```bash
   npm run test:usdt
   ```

2. **如果 RPC 连接失败**：
   - 检查网络连接
   - 使用代理或 VPN
   - 或使用付费 RPC 节点（如 QuickNode、Infura）

**优点**：
- ✅ 不依赖第三方 API
- ✅ 可以查询任意区块范围

**缺点**：
- ❌ 需要网络能连接 RPC 节点
- ❌ 查询大量区块可能较慢

### 方案3：在 BSCScan 网站上手动验证

如果只是想验证转账是否存在：

1. **访问地址页面**：
   - 地址1: https://bscscan.com/address/0x1E4a6c1bdF4e430D3B953938187860B47fc08A32
   - 地址2: https://bscscan.com/address/0x84f219eed2257f537e671460cb27f6da5dadae3f

2. **查看 Token 转账历史**：
   - 在地址页面找到 "Token Transfers" 标签
   - 筛选 USDT Token
   - 查看是否有与另一个地址相关的转账

## 验证方法

### 运行诊断工具

```bash
npm run test:diagnose
```

这会检查：
1. ✅ 是否设置了 API Key
2. ✅ API 连接是否正常
3. ✅ 地址是否有 Token 转账记录
4. ✅ 是否有 USDT 转账记录
5. ✅ 是否有与目标地址相关的转账

### 测试查询工具

```bash
# 使用 API Key 查询
BSCSCAN_API_KEY=your_api_key npm run test:query

# 或先设置到 .env 文件
echo "BSCSCAN_API_KEY=your_api_key" >> .env
npm run test:query
```

## 常见问题

### Q1: 为什么图片显示有转账，但查询不到？

**A**: 因为：
1. 没有 BSCScan API Key
2. 币安交易所钱包地址需要 API Key 才能查询
3. 免费 API 对某些地址的查询有限制

**解决**: 注册 BSCScan API Key（免费）

### Q2: 注册 API Key 需要付费吗？

**A**: 不需要，免费版 API Key 就够用：
- 免费版限制：5 calls/sec
- 对于查询转账记录，这个限制通常足够

### Q3: 使用 API Key 后还是查询不到怎么办？

**A**: 检查：
1. API Key 是否正确设置
2. 在 BSCScan 网站上是否能查到转账记录
3. Token 合约地址是否正确
4. 转账是否发生在查询的区块范围内

### Q4: 可以查询其他 Token 吗？

**A**: 可以！只需指定 Token 合约地址：
```bash
TOKEN_CONTRACT=0xToken合约地址 npm run test:query
```

常用 Token 合约地址：
- USDT: `0x55d398326f99059fF775485246999027B3197955`
- USDC: `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`
- BUSD: `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56`

## 总结

**问题**：没有 BSCScan API Key，导致无法查询币安交易所钱包地址的转账记录

**解决方案**：
1. ✅ 注册 BSCScan API Key（免费）
2. ✅ 在 `.env` 文件中设置 `BSCSCAN_API_KEY`
3. ✅ 重新运行查询

**验证**：
- 运行 `npm run test:diagnose` 检查问题
- 运行 `npm run test:query` 查询转账记录
