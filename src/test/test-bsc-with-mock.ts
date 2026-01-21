/**
 * 使用 Mock 数据测试 BSC 扫描
 * 使用真实地址进行测试
 */

import { ethers } from 'ethers';
import { config } from '../config';
import { bscScannerService } from '../services/bsc-scanner.service';
import { mortgageScanApiService } from '../services/mortgage-scan-api.service';
import { whitelistService } from '../services/whitelist.service';
import { logger } from '../utils/logger';
import {
    MOCK_WHITELIST_ITEMS,
    REAL_ADDRESSES
} from './mock-whitelist-data';

/**
 * 设置 Mock 白名单数据到缓存
 */
function setupMockWhitelist() {
  // 使用反射访问私有 cache 属性，模拟 API 返回的数据
  // 这样可以在测试中避免实际调用 API
  const cache = (whitelistService as any).cache as Map<string, { data: any[]; timestamp: number }>;
  if (cache) {
    cache.set('BSC', {
      data: MOCK_WHITELIST_ITEMS,
      timestamp: Date.now(),
    });
    
    logger.info('已设置 Mock 白名单数据到缓存', {
      count: MOCK_WHITELIST_ITEMS.length,
      addresses: MOCK_WHITELIST_ITEMS.map(item => ({
        tokenName: item.tokenName,
        tokenAddress: item.tokenAddress,
        userAddress: item.userAddress,
      })),
    });
  } else {
    logger.warn('无法访问 whitelistService 缓存，将使用实际 API');
  }
}

/**
 * 测试 BSC 扫描
 */
async function testBSCScan() {
  logger.info('========== 使用 Mock 数据测试 BSC 扫描 ==========');
  
  try {
    // 使用测试网 RPC 地址
    const testnetRpcUrl = 'https://bsc-testnet-rpc.publicnode.com';
    logger.info('使用测试网 RPC 地址', { rpcUrl: testnetRpcUrl });
    
    // 临时替换 RPC 地址（用于测试）
    (bscScannerService as any).provider = new ethers.JsonRpcProvider(testnetRpcUrl);
    (bscScannerService as any).providerBackup = new ethers.JsonRpcProvider(testnetRpcUrl);

    // 使用 Mock 的财务地址，否则 STAKE_TO_FINANCE（质押→财务）会因 BYBIT_FINANCE_ADDRESS 未配而判成 UNKNOWN
    (config as any).bybit.financeAddress = REAL_ADDRESSES.BYBIT_FINANCE_WALLET;

    // 设置 Mock 白名单数据
    setupMockWhitelist();
    
    // 显示配置信息
    logger.info('配置信息', {
      networks: config.scan.networks,
      blockRange: config.scan.blockRange,
      scanMode: config.scan.mode,
    });
    
    // 显示 Mock 数据信息
    logger.info('Mock 白名单数据', {
      tokenName: MOCK_WHITELIST_ITEMS[0].tokenName,
      tokenAddress: MOCK_WHITELIST_ITEMS[0].tokenAddress,
      userAddress: REAL_ADDRESSES.USER_OC_WALLET,
      bybitWallet: REAL_ADDRESSES.USER_BYBIT_WALLET,
      stakeWallet: REAL_ADDRESSES.USER_BYBIT_STAKE_WALLET,
      financeWallet: REAL_ADDRESSES.BYBIT_FINANCE_WALLET,
    });
    
    // 验证白名单数据
    const whitelist = await whitelistService.getWhitelist('BSC');
    logger.info(`成功获取白名单数据: ${whitelist.length} 条记录`);
    
    if (whitelist.length === 0) {
      logger.error('白名单数据为空，无法进行扫描');
      return false;
    }
    
    // 获取当前区块号
    const currentBlock = await bscScannerService.getCurrentBlockNumber();
    logger.info(`当前 BSC 区块号: ${currentBlock}`);
    
    // 执行扫描
    logger.info('开始扫描 BSC 链...');
    const startTime = Date.now();
    const transfers = await bscScannerService.scan();
    const duration = Date.now() - startTime;
    
    logger.info('========== BSC 扫描完成 ==========', {
      transfersFound: transfers.length,
      duration: `${duration}ms`,
    });
    
    // 显示扫描结果
    if (transfers.length > 0) {
      logger.info(`发现 ${transfers.length} 笔相关转账`);
      
      transfers.forEach((transfer, index) => {
        logger.info(`转账 ${index + 1}`, {
          txHash: transfer.txHash,
          from: transfer.from,
          to: transfer.to,
          amount: transfer.amount,
          tokenAddress: transfer.tokenAddress,
          blockNumber: transfer.blockNumber,
          direction: transfer.direction,
          tokenName: transfer.whitelistItem?.tokenName,
        });
      });
      
      // 统计转账方向
      const directionStats: Record<string, number> = {};
      transfers.forEach(tx => {
        const dir = tx.direction;
        directionStats[dir] = (directionStats[dir] || 0) + 1;
      });
      
      logger.info('转账方向统计', directionStats);

      // 上报到 addUserMortgageScan（使用 .env 的 API_BASE_URL、API_TOKEN）
      const report = await mortgageScanApiService.addUserMortgageScanBatch(transfers);
      logger.info('addUserMortgageScan 上报', report);
    } else {
      logger.warn('未发现相关转账记录', {
        message: '可能原因：1. 扫描范围内没有相关交易 2. 地址或 Token 配置不正确',
        tokenAddress: MOCK_WHITELIST_ITEMS[0].tokenAddress,
        addresses: [
          REAL_ADDRESSES.USER_OC_WALLET,
          REAL_ADDRESSES.USER_BYBIT_WALLET,
          REAL_ADDRESSES.USER_BYBIT_STAKE_WALLET,
        ],
      });
    }
    
    return true;
  } catch (error: any) {
    logger.error('BSC 扫描测试失败', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

/**
 * 运行测试
 */
async function runTest() {
  try {
    const success = await testBSCScan();
    process.exit(success ? 0 : 1);
  } catch (error: any) {
    logger.error('测试运行失败', {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }
}

// 运行测试
runTest();
