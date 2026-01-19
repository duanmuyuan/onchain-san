/**
 * 查询两个地址之间的任意 Token 转账记录（不限于 USDT）
 * 用于调试：如果 USDT 查询不到，可能是其他 Token
 */

import axios from 'axios';
import { logger } from '../utils/logger';

// 测试地址
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

// BSCScan API
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 查询地址的所有 Token 转账（不限制 Token）
 */
async function queryAllTokenTransfers(address: string) {
  try {
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      address: address,
      startblock: '0',
      endblock: '99999999',
      sort: 'desc',
      page: '1',
      offset: '100', // 先查询前 100 条
    });

    if (BSCSCAN_API_KEY && BSCSCAN_API_KEY !== 'YourApiKeyToken') {
      params.append('apikey', BSCSCAN_API_KEY);
    }

    logger.info(`查询地址 ${address} 的所有 Token 转账记录...`);

    const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
      timeout: 30000,
    });

    if (response.data.status === '1' && response.data.result) {
      const results = Array.isArray(response.data.result)
        ? response.data.result
        : [response.data.result];

      logger.info(`找到 ${results.length} 条 Token 转账记录`);

      // 统计涉及的 Token
      const tokenMap = new Map<string, number>();
      const transfersBetween: any[] = [];

      for (const tx of results) {
        const tokenSymbol = tx.tokenSymbol || 'UNKNOWN';
        const count = tokenMap.get(tokenSymbol) || 0;
        tokenMap.set(tokenSymbol, count + 1);

        // 检查是否涉及另一个地址
        const from = (tx.from || '').toLowerCase();
        const to = (tx.to || '').toLowerCase();
        const addr1Lower = ADDRESS_1.toLowerCase();
        const addr2Lower = ADDRESS_2.toLowerCase();

        if (
          (from === addr1Lower && to === addr2Lower) ||
          (from === addr2Lower && to === addr1Lower)
        ) {
          transfersBetween.push({
            txHash: tx.hash,
            tokenSymbol: tokenSymbol,
            tokenName: tx.tokenName,
            tokenAddress: tx.contractAddress,
            from: tx.from,
            to: tx.to,
            value: tx.value,
            blockNumber: tx.blockNumber,
            timeStamp: tx.timeStamp,
          });
        }
      }

      logger.info('========== Token 转账统计 ==========');
      logger.info('涉及的 Token 类型', {
        tokens: Array.from(tokenMap.entries()).map(([symbol, count]) => ({
          symbol,
          count,
        })),
      });

      if (transfersBetween.length > 0) {
        logger.info(`========== 找到 ${transfersBetween.length} 条两个地址之间的转账 ==========`);
        for (const tx of transfersBetween) {
          logger.info('转账记录', {
            txHash: tx.txHash,
            token: `${tx.tokenSymbol} (${tx.tokenName})`,
            from: tx.from,
            to: tx.to,
            value: tx.value,
            blockNumber: tx.blockNumber,
            timeStamp: tx.timeStamp
              ? new Date(parseInt(tx.timeStamp) * 1000).toISOString()
              : 'N/A',
            explorer: `https://bscscan.com/tx/${tx.txHash}`,
          });
        }
      } else {
        logger.warn('未找到两个地址之间的 Token 转账');
      }

      return { allTransfers: results, transfersBetween, tokenMap };
    } else {
      logger.warn('API 返回', {
        status: response.data.status,
        message: response.data.message,
        result: response.data.result,
      });
      return { allTransfers: [], transfersBetween: [], tokenMap: new Map() };
    }
  } catch (error: any) {
    logger.error('查询失败', {
      error: error.message,
      response: error.response?.data,
    });
    return { allTransfers: [], transfersBetween: [], tokenMap: new Map() };
  }
}

/**
 * 运行测试
 */
async function runTest() {
  logger.info('========== 查询两个地址之间的所有 Token 转账 ==========');
  logger.info('测试地址', {
    address1: ADDRESS_1,
    address2: ADDRESS_2,
  });

  // 查询地址1的所有 Token 转账
  logger.info('\n========== 查询地址1 ==========');
  const result1 = await queryAllTokenTransfers(ADDRESS_1);

  // 查询地址2的所有 Token 转账
  logger.info('\n========== 查询地址2 ==========');
  const result2 = await queryAllTokenTransfers(ADDRESS_2);

  // 汇总结果
  logger.info('\n========== 汇总结果 ==========');
  logger.info('地址1的 Token 转账统计', {
    totalTransfers: result1.allTransfers.length,
    tokens: Array.from(result1.tokenMap.entries()).map(([symbol, count]) => ({
      symbol,
      count,
    })),
    transfersBetween: result1.transfersBetween.length,
  });

  logger.info('地址2的 Token 转账统计', {
    totalTransfers: result2.allTransfers.length,
    tokens: Array.from(result2.tokenMap.entries()).map(([symbol, count]) => ({
      symbol,
      count,
    })),
    transfersBetween: result2.transfersBetween.length,
  });

  // 合并两个地址之间的转账（去重）
  const allTransfersBetween = [
    ...result1.transfersBetween,
    ...result2.transfersBetween,
  ];
  const uniqueTransfers = Array.from(
    new Map(allTransfersBetween.map((t) => [t.txHash, t])).values()
  );

  if (uniqueTransfers.length > 0) {
    logger.info(`\n========== 找到 ${uniqueTransfers.length} 条两个地址之间的转账 ==========`);
    for (const tx of uniqueTransfers) {
      logger.info('转账', {
        txHash: tx.txHash,
        token: `${tx.tokenSymbol} (${tx.tokenName})`,
        from: tx.from,
        to: tx.to,
        value: tx.value,
        blockNumber: tx.blockNumber,
        explorer: `https://bscscan.com/tx/${tx.txHash}`,
      });
    }
  } else {
    logger.warn('\n未找到两个地址之间的任何 Token 转账记录');
    logger.info('可能的原因：');
    logger.info('1. 这两个地址之间确实没有 Token 转账');
    logger.info('2. 转账发生在其他链上（不是 BSC）');
    logger.info('3. 转账发生在更早的区块（超出查询范围）');
    logger.info('4. 地址输入错误');
  }
}

runTest().catch((error) => {
  logger.error('测试失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
