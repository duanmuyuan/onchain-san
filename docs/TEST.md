# 测试说明文档

## 测试文件说明

### 1. 测试数据文件 (`src/test/test-data.ts`)

包含所有测试用的地址和 Token 地址：

#### BSC 测试地址
- **用户 OC 钱包地址**:
  - `USER_OC_WALLET_1`: `0x1111111111111111111111111111111111111111`
  - `USER_OC_WALLET_2`: `0x2222222222222222222222222222222222222222`
  - `USER_OC_WALLET_3`: `0x3333333333333333333333333333333333333333`

- **用户 Bybit 钱包地址**:
  - `USER_BYBIT_WALLET_1`: `0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`
  - `USER_BYBIT_WALLET_2`: `0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB`
  - `USER_BYBIT_WALLET_3`: `0xCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC`

- **用户 Bybit 抵押钱包地址**:
  - `USER_BYBIT_STAKE_WALLET_1`: `0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD`
  - `USER_BYBIT_STAKE_WALLET_2`: `0xEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE`
  - `USER_BYBIT_STAKE_WALLET_3`: `0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF`

- **Bybit 财务钱包地址**: `0x0000000000000000000000000000000000000000`

#### Solana 测试地址
- 类似的地址结构，使用 Solana 地址格式

#### 测试 Token 地址
- **BSC**:
  - `CMBIMINT`: `0x1234567890123456789012345678901234567890`
  - `USDT`: `0x55d398326f99059fF775485246999027B3197955`
  - `USDC`: `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`
  - `BUSD`: `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56`

- **Solana**:
  - `CMBIMINT`: `CMBIMINT111111111111111111111111111111111111`
  - `USDC`: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
  - `USDT`: `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB`

#### 测试白名单数据
包含 5 条测试白名单记录，覆盖 BSC 和 Solana 网络。

#### 测试转账交易数据
包含模拟的转账交易数据，用于测试转账方向识别。

### 2. 测试扫描器 (`src/test/test-scanner.ts`)

用于测试扫描服务的核心功能，不实际连接链：

- **测试白名单服务**: 测试白名单数据查找
- **测试转账方向识别**: 测试 5 种转账方向的识别逻辑
- **测试扫描服务配置**: 验证扫描配置

**运行方式**:
```bash
npm test
# 或
npm run test
```

### 3. 测试扫描 (`src/test/test-scan.ts`)

实际调用扫描服务进行测试（需要连接 RPC 节点）：

- **测试单个网络扫描**: 测试 BSC 或 SOL 网络
- **测试所有网络扫描**: 按优先级顺序测试所有网络

**运行方式**:
```bash
npm run test:scan
```

**注意**: 此测试需要：
- 网络连接（访问 RPC 节点）
- 有效的 RPC 节点 URL
- 可能需要较长时间（实际扫描链上数据）

## 运行测试

### 1. 单元测试（不连接链）

```bash
# 运行所有单元测试
npm test

# 查看测试数据
npm run test:data
```

### 2. 集成测试（连接链）

```bash
# 运行扫描测试（需要 RPC 节点）
npm run test:scan

# 使用 Mock 白名单跑 BSC 扫描（不依赖 getWhitelist API）
npm run test:bsc:mock
```

### 3. 查询类脚本（需 RPC 或 BSCScan，见 [REGISTER_BSCSCAN_API_KEY](REGISTER_BSCSCAN_API_KEY.md)）

| 命令 | 说明 |
|------|------|
| `npm run test:usdt` | RPC 查询两地址间 USDT 转账 |
| `npm run test:usdt:api` | BSCScan API 查询 USDT 转账 |
| `npm run test:token` | 查询任意 Token 转账 |
| `npm run test:query` | 查询两地址间转账（query-transfers-between-addresses） |
| `npm run test:txhash` | 按 txHash 查询 |
| `npm run test:address` | 检查地址信息 |
| `npm run test:diagnose` | 诊断 BSCScan/查询 问题 |

## 测试用例

### 转账方向识别测试

测试以下 5 种转账方向：

1. **OC_TO_BYBIT**: 用户 OC 钱包 → 用户 Bybit 钱包
2. **BYBIT_TO_OC**: 用户 Bybit 钱包 → 用户 OC 钱包
3. **BYBIT_TO_STAKE**: 用户 Bybit 钱包 → 用户 Bybit 抵押钱包
4. **STAKE_TO_BYBIT**: 用户 Bybit 抵押钱包 → 用户 Bybit 钱包
5. **STAKE_TO_FINANCE**: 用户 Bybit 抵押钱包 → Bybit 财务钱包

### 白名单测试

- 测试白名单数据获取
- 测试地址查找
- 测试白名单验证

## 使用测试数据

### 在代码中使用测试数据

```typescript
import { 
  TEST_ADDRESSES, 
  TEST_TOKEN_ADDRESSES, 
  TEST_WHITELIST_DATA 
} from './test/test-data';

// 使用测试地址
const userAddress = TEST_ADDRESSES.BSC.USER_OC_WALLET_1;
const tokenAddress = TEST_TOKEN_ADDRESSES.BSC.CMBIMINT;

// 使用测试白名单
const whitelist = TEST_WHITELIST_DATA;
```

## 注意事项

1. **测试地址**: 测试地址是模拟地址，不会在真实链上存在
2. **RPC 节点**: 集成测试需要有效的 RPC 节点连接
3. **网络延迟**: 实际扫描测试可能需要较长时间
4. **测试环境**: 建议在测试网络或开发环境运行集成测试

## 测试覆盖

- ✅ 白名单服务
- ✅ 转账方向识别
- ✅ 扫描服务配置
- ⚠️ 实际链扫描（需要 RPC 节点）

## 扩展测试

可以添加以下测试：

1. **Mock RPC 节点**: 使用 Mock 数据测试扫描逻辑
2. **性能测试**: 测试大量交易的处理性能
3. **错误处理测试**: 测试各种错误场景
4. **边界条件测试**: 测试边界情况
