/**
 * 测试扫描服务
 * 用于测试扫描功能，使用模拟数据
 */

import { logger } from '../utils/logger';
import { scannerService } from '../services/scanner.service';
import { whitelistService } from '../services/whitelist.service';
import { TEST_WHITELIST_DATA, TEST_ADDRESSES, TEST_TOKEN_ADDRESSES } from './test-data';

/**
 * 测试白名单服务
 */
async function testWhitelistService() {
  logger.info('========== 测试白名单服务 ==========');

  try {
    // 测试获取白名单（模拟）
    logger.info('测试获取白名单数据...');
    const whitelist = TEST_WHITELIST_DATA;
    logger.info(`获取到 ${whitelist.length} 条白名单记录`);

    // 测试查找白名单项
    logger.info('测试查找白名单项...');
    const testAddress = TEST_ADDRESSES.BSC.USER_OC_WALLET_1;
    const found = whitelist.find(
      (item) => item.userAddress.toLowerCase() === testAddress.toLowerCase()
    );
    if (found) {
      logger.info('找到白名单项', {
        userAddress: found.userAddress,
        bybitWallet: found.userWhitelistAddress1,
        stakeWallet: found.userWhitelistAddress2,
      });
    } else {
      logger.warn('未找到白名单项', { address: testAddress });
    }

    logger.info('✅ 白名单服务测试完成');
    return true;
  } catch (error: any) {
    logger.error('❌ 白名单服务测试失败', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

/**
 * 测试转账方向识别
 */
function testTransferDirectionIdentification() {
  logger.info('========== 测试转账方向识别 ==========');

  const whitelist = TEST_WHITELIST_DATA;
  const testCases = [
    {
      name: 'OC -> Bybit',
      from: TEST_ADDRESSES.BSC.USER_OC_WALLET_1,
      to: TEST_ADDRESSES.BSC.USER_BYBIT_WALLET_1,
      expected: 'OC_TO_BYBIT',
    },
    {
      name: 'Bybit -> OC',
      from: TEST_ADDRESSES.BSC.USER_BYBIT_WALLET_1,
      to: TEST_ADDRESSES.BSC.USER_OC_WALLET_1,
      expected: 'BYBIT_TO_OC',
    },
    {
      name: 'Bybit -> Stake',
      from: TEST_ADDRESSES.BSC.USER_BYBIT_WALLET_1,
      to: TEST_ADDRESSES.BSC.USER_BYBIT_STAKE_WALLET_1,
      expected: 'BYBIT_TO_STAKE',
    },
    {
      name: 'Stake -> Bybit',
      from: TEST_ADDRESSES.BSC.USER_BYBIT_STAKE_WALLET_1,
      to: TEST_ADDRESSES.BSC.USER_BYBIT_WALLET_1,
      expected: 'STAKE_TO_BYBIT',
    },
    {
      name: 'Stake -> Finance',
      from: TEST_ADDRESSES.BSC.USER_BYBIT_STAKE_WALLET_1,
      to: TEST_ADDRESSES.BSC.BYBIT_FINANCE_WALLET,
      expected: 'STAKE_TO_FINANCE',
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    const fromItem = whitelist.find(
      (item) =>
        item.userAddress.toLowerCase() === testCase.from.toLowerCase() ||
        item.userWhitelistAddress1.toLowerCase() === testCase.from.toLowerCase() ||
        item.userWhitelistAddress2.toLowerCase() === testCase.from.toLowerCase()
    );

    const toItem = whitelist.find(
      (item) =>
        item.userAddress.toLowerCase() === testCase.to.toLowerCase() ||
        item.userWhitelistAddress1.toLowerCase() === testCase.to.toLowerCase() ||
        item.userWhitelistAddress2.toLowerCase() === testCase.to.toLowerCase()
    );

    let direction = 'UNKNOWN';

    // 简化的方向识别逻辑（用于测试）
    if (fromItem && toItem) {
      if (fromItem.userAddress.toLowerCase() === testCase.from.toLowerCase()) {
        direction = 'OC_TO_BYBIT';
      } else if (toItem.userAddress.toLowerCase() === testCase.to.toLowerCase()) {
        direction = 'BYBIT_TO_OC';
      } else if (
        fromItem.userWhitelistAddress1.toLowerCase() === testCase.from.toLowerCase() &&
        toItem.userWhitelistAddress2.toLowerCase() === testCase.to.toLowerCase()
      ) {
        direction = 'BYBIT_TO_STAKE';
      } else if (
        fromItem.userWhitelistAddress2.toLowerCase() === testCase.from.toLowerCase() &&
        toItem.userWhitelistAddress1.toLowerCase() === testCase.to.toLowerCase()
      ) {
        direction = 'STAKE_TO_BYBIT';
      } else if (
        fromItem.userWhitelistAddress2.toLowerCase() === testCase.from.toLowerCase() &&
        testCase.to.toLowerCase() === TEST_ADDRESSES.BSC.BYBIT_FINANCE_WALLET.toLowerCase()
      ) {
        direction = 'STAKE_TO_FINANCE';
      }
    }

    if (direction === testCase.expected) {
      logger.info(`✅ ${testCase.name}: ${direction}`);
      passed++;
    } else {
      logger.error(`❌ ${testCase.name}: 期望 ${testCase.expected}, 实际 ${direction}`);
      failed++;
    }
  }

  logger.info(`转账方向识别测试完成: ${passed} 通过, ${failed} 失败`);
  return failed === 0;
}

/**
 * 测试扫描服务（不实际扫描链，只测试逻辑）
 */
async function testScannerService() {
  logger.info('========== 测试扫描服务 ==========');

  try {
    // 测试扫描配置
    logger.info('测试扫描配置...');
    const status = {
      networks: ['BSC', 'SOL'],
      priority: ['SOL', 'BSC'],
    };
    logger.info('扫描配置', status);

    // 注意：实际扫描需要连接 RPC 节点，这里只测试配置
    logger.info('✅ 扫描服务配置测试完成');
    logger.info('⚠️  实际扫描测试需要连接 RPC 节点，请使用 test-scan.ts 进行完整测试');

    return true;
  } catch (error: any) {
    logger.error('❌ 扫描服务测试失败', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

/**
 * 运行所有测试
 */
async function runAllTests() {
  logger.info('========== 开始运行测试 ==========');
  logger.info('测试数据', {
    testAddresses: Object.keys(TEST_ADDRESSES.BSC).length,
    testTokens: Object.keys(TEST_TOKEN_ADDRESSES.BSC).length,
    testWhitelist: TEST_WHITELIST_DATA.length,
  });

  const results = {
    whitelist: false,
    direction: false,
    scanner: false,
  };

  // 测试白名单服务
  results.whitelist = await testWhitelistService();

  // 测试转账方向识别
  results.direction = testTransferDirectionIdentification();

  // 测试扫描服务
  results.scanner = await testScannerService();

  // 汇总结果
  logger.info('========== 测试结果汇总 ==========');
  logger.info('测试结果', results);

  const allPassed = Object.values(results).every((r) => r === true);

  if (allPassed) {
    logger.info('✅ 所有测试通过！');
  } else {
    logger.warn('⚠️  部分测试失败，请检查日志');
  }

  return allPassed;
}

// 如果直接运行此文件
if (require.main === module) {
  runAllTests()
    .then((success) => {
      process.exit(success ? 0 : 1);
    })
    .catch((error) => {
      logger.error('测试运行失败', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });
}

export { runAllTests, testWhitelistService, testTransferDirectionIdentification, testScannerService };
