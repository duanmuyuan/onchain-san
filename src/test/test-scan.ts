/**
 * 测试扫描功能
 * 实际调用扫描服务进行测试（需要连接 RPC 节点）
 */

import { logger } from '../utils/logger';
import { scannerService } from '../services/scanner.service';
import { config } from '../config';

/**
 * 测试单个网络扫描
 */
async function testSingleNetwork(network: 'BSC' | 'SOL') {
  logger.info(`========== 测试 ${network} 网络扫描 ==========`);

  try {
    logger.info(`开始扫描 ${network} 网络...`);
    const result = await scannerService.scanSingle(network);

    logger.info(`${network} 网络扫描完成`, {
      startBlock: result.startBlock,
      endBlock: result.endBlock,
      transactionsFound: result.transactions.length,
      duration: `${result.duration}ms`,
    });

    if (result.transactions.length > 0) {
      const tx = result.transactions[0];
      logger.info('发现的交易示例', {
        txHash: tx.txHash,
        from: tx.from,
        to: tx.to,
        direction: 'direction' in tx ? tx.direction : 'N/A',
      });
    }

    return true;
  } catch (error: any) {
    logger.error(`${network} 网络扫描失败`, {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

/**
 * 测试所有网络扫描
 */
async function testAllNetworks() {
  logger.info('========== 测试所有网络扫描 ==========');

  try {
    logger.info('开始扫描所有网络...');
    const results = await scannerService.scanAll();

    logger.info('所有网络扫描完成', {
      networksScanned: results.length,
      totalTransactions: results.reduce((sum, r) => sum + r.transactions.length, 0),
    });

    for (const result of results) {
      logger.info(`${result.network} 网络结果`, {
        transactions: result.transactions.length,
        duration: `${result.duration}ms`,
      });
    }

    return true;
  } catch (error: any) {
    logger.error('所有网络扫描失败', {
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
  logger.info('========== 开始测试扫描功能 ==========');
  logger.info('配置信息', {
    networks: config.scan.networks,
    priority: config.scan.priority,
    blockRange: config.scan.blockRange,
  });

  // 检查网络配置
  const networks = config.scan.networks.map((n) => n.toUpperCase() as 'BSC' | 'SOL');
  logger.info(`将测试以下网络: ${networks.join(', ')}`);

  // 测试单个网络
  if (networks.length === 1) {
    const success = await testSingleNetwork(networks[0]);
    process.exit(success ? 0 : 1);
  } else {
    // 测试所有网络
    const success = await testAllNetworks();
    process.exit(success ? 0 : 1);
  }
}

// 运行测试
runTest().catch((error) => {
  logger.error('测试运行失败', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});
