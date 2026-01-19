/**
 * 根据交易哈希直接查询交易详情
 * 用于验证已知的交易是否存在
 */

import axios from 'axios';
import { logger } from '../utils/logger';

// 从图片中获取的交易信息
const TX_HASH_PREFIX = '0xf263'; // 交易哈希前缀
const FULL_TX_HASH = process.env.TX_HASH || ''; // 可以通过环境变量传入完整哈希

// 测试地址
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

// USDT 合约地址
const USDT_CONTRACT_ADDRESS = '0x55d398326f99059fF775485246999027B3197955';

// BSCScan API
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 根据交易哈希查询交易详情
 */
async function queryTransactionByHash(txHash: string) {
  try {
    logger.info(`查询交易: ${txHash}`);

    // 方法1：使用 eth_getTransactionByHash
    const params1 = new URLSearchParams({
      module: 'proxy',
      action: 'eth_getTransactionByHash',
      txhash: txHash,
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const response1 = await axios.get(`${BSCSCAN_API_URL}?${params1.toString()}`, {
      timeout: 30000,
    });

    if (response1.data.result && response1.data.result.hash) {
      const tx = response1.data.result;
      logger.info('✅ 找到交易（方法1）', {
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: tx.value,
        blockNumber: parseInt(tx.blockNumber, 16),
        explorer: `https://bscscan.com/tx/${tx.hash}`,
      });

      // 获取交易回执以获取更多信息
      const receiptParams = new URLSearchParams({
        module: 'proxy',
        action: 'eth_getTransactionReceipt',
        txhash: txHash,
        apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
      });

      const receiptResponse = await axios.get(`${BSCSCAN_API_URL}?${receiptParams.toString()}`, {
        timeout: 30000,
      });

      if (receiptResponse.data.result) {
        const receipt = receiptResponse.data.result;
        logger.info('交易回执', {
          status: receipt.status === '0x1' ? '成功' : '失败',
          blockNumber: parseInt(receipt.blockNumber, 16),
          gasUsed: receipt.gasUsed,
          logs: receipt.logs?.length || 0,
        });

        // 解析 Transfer 事件日志
        if (receipt.logs && receipt.logs.length > 0) {
          logger.info('事件日志', {
            totalLogs: receipt.logs.length,
            transferLogs: receipt.logs.filter((log: any) => {
              // Transfer 事件签名: 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef
              return log.topics && log.topics[0] === '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
            }).length,
          });
        }
      }

      return tx;
    }

    // 方法2：使用 txlist 查询
    const params2 = new URLSearchParams({
      module: 'account',
      action: 'txlist',
      address: ADDRESS_1,
      startblock: '0',
      endblock: '99999999',
      page: '1',
      offset: '10000',
      sort: 'desc',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const response2 = await axios.get(`${BSCSCAN_API_URL}?${params2.toString()}`, {
      timeout: 30000,
    });

    if (response2.data.status === '1' && response2.data.result) {
      const txs = Array.isArray(response2.data.result)
        ? response2.data.result
        : [response2.data.result];

      const foundTx = txs.find((tx: any) => tx.hash.toLowerCase() === txHash.toLowerCase());

      if (foundTx) {
        logger.info('✅ 找到交易（方法2）', {
          hash: foundTx.hash,
          from: foundTx.from,
          to: foundTx.to,
          value: (parseInt(foundTx.value) / 1e18).toFixed(4) + ' BNB',
          blockNumber: foundTx.blockNumber,
          timeStamp: foundTx.timeStamp
            ? new Date(parseInt(foundTx.timeStamp) * 1000).toISOString()
            : 'N/A',
          explorer: `https://bscscan.com/tx/${foundTx.hash}`,
        });
        return foundTx;
      }
    }

    logger.warn('❌ 未找到交易', { txHash });
    return null;
  } catch (error: any) {
    logger.error('查询失败', {
      txHash,
      error: error.message,
      response: error.response?.data,
    });
    return null;
  }
}

/**
 * 根据交易哈希前缀搜索
 */
async function searchByHashPrefix(prefix: string) {
  logger.info(`根据哈希前缀搜索: ${prefix}...`);
  logger.info('提示：BSCScan API 不支持前缀搜索，需要完整的交易哈希');
  logger.info('建议：');
  logger.info('1. 在 BSCScan 网站上搜索: https://bscscan.com/tx/' + prefix);
  logger.info('2. 或者提供完整的交易哈希');
  logger.info('3. 或者使用环境变量: TX_HASH=0x完整哈希 npm run test:txhash');
}

/**
 * 运行测试
 */
async function runTest() {
  logger.info('========== 根据交易哈希查询 ==========');

  if (FULL_TX_HASH) {
    logger.info('使用提供的完整交易哈希查询');
    await queryTransactionByHash(FULL_TX_HASH);
  } else if (TX_HASH_PREFIX) {
    logger.info('只有交易哈希前缀，尝试搜索...');
    await searchByHashPrefix(TX_HASH_PREFIX);
    
    logger.info('\n========== 建议 ==========');
    logger.info('1. 在 BSCScan 上搜索交易哈希前缀:');
    logger.info(`   https://bscscan.com/tx/${TX_HASH_PREFIX}`);
    logger.info('2. 或者提供完整的交易哈希：');
    logger.info('   TX_HASH=0x完整哈希 npm run test:txhash');
    logger.info('3. 或者直接访问图片中显示的完整交易哈希链接');
  } else {
    logger.error('未提供交易哈希');
    logger.info('使用方法：');
    logger.info('  TX_HASH=0x完整哈希 npm run test:txhash');
  }
}

runTest().catch((error) => {
  logger.error('测试失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
