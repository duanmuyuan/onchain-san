/**
 * 白名单项
 */
export interface WhitelistItem {
  tokenName?: string; // 代币名称
  tokenAddress?: string; // Token 地址 - 代币地址
  userAddress: string; // 用户 OC 钱包地址
  userWhitelistAddress1: string; // 用户 Bybit 钱包地址
  userWhitelistAddress2: string; // 用户 Bybit 抵押钱包地址
}

/**
 * 白名单响应
 */
export interface WhitelistResponse {
  code: number;
  message: string;
  data: WhitelistItem[];
}

/**
 * 转账交易信息
 */
export interface TransferTransaction {
  txHash: string;
  network: 'BSC' | 'SOL';
  from: string;
  to: string;
  amount: string;
  tokenAddress?: string;
  blockNumber: number;
  blockTime: number;
  status: 'success' | 'failed';
}

/**
 * 扫描结果
 */
export interface ScanResult {
  network: 'BSC' | 'SOL';
  startBlock: number;
  endBlock: number;
  transactions: TransferRecord[]; // 使用 TransferRecord 包含方向识别信息
  timestamp: number;
  duration: number; // 扫描耗时（毫秒）
}

/**
 * 转账方向类型
 */
export type TransferDirection =
  | 'OC_TO_BYBIT' // 用户 OC 钱包 -> 用户 Bybit 钱包
  | 'BYBIT_TO_OC' // 用户 Bybit 钱包 -> 用户 OC 钱包
  | 'BYBIT_TO_STAKE' // 用户 Bybit 钱包 -> 用户 Bybit 抵押钱包
  | 'STAKE_TO_BYBIT' // 用户 Bybit 抵押钱包 -> 用户 Bybit 钱包
  | 'STAKE_TO_FINANCE' // 用户 Bybit 抵押钱包 -> Bybit 财务钱包
  | 'FINANCE_TO_OC_SERVICE' // Bybit 财务钱包 -> OC 服务钱包（均为公共地址）
  | 'UNKNOWN'; // 未知方向

/**
 * 转账记录（带方向识别）
 */
export interface TransferRecord extends TransferTransaction {
  direction: TransferDirection;
  whitelistItem?: WhitelistItem;
}
