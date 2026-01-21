/**
 * Mock 白名单数据
 * 使用真实地址用于测试
 */

import { WhitelistItem, WhitelistResponse } from '../types';

/**
 * 真实地址（生产环境）
 */
export const REAL_ADDRESSES = {
  // OnChain 用户地址
  USER_OC_WALLET: '0x0136DF935390e08B713004BCC6193C77dFCF77b9',
  
  // Bybit 用户地址
  USER_BYBIT_WALLET: '0xE87EB559F1043B12c86fe44276483D081E780a69',
  
  // Bybit 用户抵押地址
  USER_BYBIT_STAKE_WALLET: '0x71e124aE05396742E66616289d5060f2164aAaF2',
  
  // Bybit 财务地址
  BYBIT_FINANCE_WALLET: '0x985C2f83E443Dcc8bda17BcA5a59ecF4949588e5',
};

/**
 * Mock 白名单数据（使用真实地址）
 * 
 * 注意：需要根据实际情况填写 tokenName 和 tokenAddress
 * 当前使用占位符，请替换为实际的代币信息
 */
export const MOCK_WHITELIST_ITEMS: WhitelistItem[] = [
  {
    tokenName: 'T-CMBYBIT', // TODO: 替换为实际的代币名称
    tokenAddress: '0x89ab15c29a213184b8ED281D7134a6f3C1A5a197', // TODO: 替换为实际的代币合约地址
    userAddress: REAL_ADDRESSES.USER_OC_WALLET,
    userWhitelistAddress1: REAL_ADDRESSES.USER_BYBIT_WALLET,
    userWhitelistAddress2: REAL_ADDRESSES.USER_BYBIT_STAKE_WALLET,
  },
];

/**
 * Mock API 响应数据
 */
export const MOCK_WHITELIST_RESPONSE: WhitelistResponse = {
  code: 200,
  message: 'success',
  data: MOCK_WHITELIST_ITEMS,
};

/**
 * 获取 Mock 白名单数据（用于测试）
 * 模拟 API 响应
 */
export function getMockWhitelistResponse(network?: 'BSC' | 'SOL'): WhitelistResponse {
  // 如果有网络过滤，可以在这里处理
  // 当前返回所有数据
  return MOCK_WHITELIST_RESPONSE;
}

/**
 * 获取 Mock 白名单项列表
 */
export function getMockWhitelistItems(network?: 'BSC' | 'SOL'): WhitelistItem[] {
  return MOCK_WHITELIST_ITEMS;
}
