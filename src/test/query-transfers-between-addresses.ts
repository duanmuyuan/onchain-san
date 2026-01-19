/**
 * 通用工具：查询两个地址之间的转账记录
 * 支持指定任意 Token 合约地址
 * 
 * 使用方法：
 *   ADDRESS1=0x... ADDRESS2=0x... TOKEN_CONTRACT=0x... npm run test:query
 * 
 * 或者修改下面的常量
 */

import axios from 'axios';
import { logger } from '../utils/logger';

// 可以从环境变量读取，或直接修改这里
const ADDRESS_1 = process.env.ADDRESS1 || '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = process.env.ADDRESS2 || '0x84f219eed2257f537e671460cb27f6da5dadae3f';
const TOKEN_CONTRACT = process.env.TOKEN_CONTRACT || '0x55d398326f99059fF775485246999027B3197955'; // USDT

// 常用 Token 合约地址（BSC）
const COMMON_TOKENS = {
  USDT: '0x55d398326f99059fF775485246999027B3197955',
  USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
  BUSD: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
  BNB: 'native', // 原生 BNB，需要特殊处理
};

// BSCScan API
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 查询地址的所有 Token 转账记录
 */
async function queryAllTransfers(address: string, tokenContract: string) {
  const transfers: Array<{
    txHash: string;
    from: string;
    to: string;
    amount: string;
    blockNumber: number;
    blockTime: number;
    tokenSymbol: string;
  }> = [];

  try {
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      contractaddress: tokenContract,
      address: address,
      startblock: '0',
      endblock: '99999999',
      sort: 'desc',
      page: '1',
      offset: '10000',
    });

    if (BSCSCAN_API_KEY && BSCSCAN_API_KEY !== 'YourApiKeyToken') {
      params.append('apikey', BSCSCAN_API_KEY);
    }

    logger.info(`查询地址 ${address.slice(0, 10)}... 的 Token 转账记录`);

    // 分页查询
    let allResults: any[] = [];
    let page = 1;
    const maxPages = 10; // 最多查询 10 页（10万条记录）
    let hasMore = true;

    while (hasMore && page <= maxPages) {
      params.set('page', page.toString());

      try {
        const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
          timeout: 30000,
        });

        // 详细记录 API 响应（第一页）
        if (page === 1) {
          logger.info('API 响应详情', {
            status: response.data.status,
            message: response.data.message,
            result: typeof response.data.result === 'string' 
              ? response.data.result.substring(0, 200) 
              : Array.isArray(response.data.result) 
                ? `Array(${response.data.result.length})` 
                : response.data.result,
            hasApiKey: BSCSCAN_API_KEY !== 'YourApiKeyToken',
          });
        }

        if (response.data.status === '1' && response.data.result) {
          const results = Array.isArray(response.data.result)
            ? response.data.result
            : [response.data.result];

          if (results.length === 0) {
            hasMore = false;
            break;
          }

          allResults.push(...results);

          if (page === 1) {
            logger.info(`第 ${page} 页: 获取到 ${results.length} 条记录`);
          } else {
            logger.info(`第 ${page} 页: 获取到 ${results.length} 条记录，累计 ${allResults.length} 条`);
          }

          if (results.length < 10000) {
            hasMore = false;
          } else {
            page++;
            await new Promise((resolve) => setTimeout(resolve, 200));
          }
        } else {
          hasMore = false;
          if (response.data.status === '0') {
            if (response.data.message === 'No transactions found' || response.data.result === 'No transactions found') {
              logger.info('未找到转账记录');
            } else {
              logger.warn('⚠️ API 返回错误', {
                status: response.data.status,
                message: response.data.message,
                result: response.data.result,
              });
              
              // 如果是 API Key 相关错误，给出提示
              if (response.data.result?.includes('deprecated') || response.data.message?.includes('NOTOK')) {
                logger.info('💡 建议：');
                logger.info('   1. 注册 BSCScan API Key: https://bscscan.com/apis');
                logger.info('   2. 在 .env 文件中设置: BSCSCAN_API_KEY=your_api_key');
                logger.info('   3. 币安交易所钱包地址可能需要 API Key 才能查询');
              }
            }
          } else {
            logger.warn('API 响应异常', {
              status: response.data.status,
              message: response.data.message,
              result: response.data.result,
            });
          }
        }
      } catch (error: any) {
        logger.error('查询失败', {
          page,
          error: error.message,
        });
        hasMore = false;
      }
    }

    logger.info(`总共获取 ${allResults.length} 条转账记录`);

    // 处理所有转账记录
    for (const tx of allResults) {
      try {
        const amount = (parseInt(tx.value) / 1e18).toFixed(2);

        transfers.push({
          txHash: tx.hash,
          from: tx.from,
          to: tx.to,
          amount,
          blockNumber: parseInt(tx.blockNumber),
          blockTime: tx.timeStamp ? parseInt(tx.timeStamp) : 0,
          tokenSymbol: tx.tokenSymbol || 'UNKNOWN',
        });
      } catch (error: any) {
        logger.warn('解析转账记录失败', { tx, error: error.message });
      }
    }

    return transfers;
  } catch (error: any) {
    logger.error('查询失败', {
      address,
      error: error.message,
    });
    return [];
  }
}

/**
 * 查询两个地址之间的转账记录
 */
async function queryTransfersBetween(address1: string, address2: string, tokenContract: string) {
  logger.info('========== 查询两个地址之间的转账记录 ==========');
  logger.info('查询配置', {
    address1,
    address2,
    tokenContract,
    tokenName: Object.entries(COMMON_TOKENS).find(([_, addr]) => addr === tokenContract)?.[0] || 'Custom Token',
  });

  const allTransfers: Array<{
    txHash: string;
    from: string;
    to: string;
    amount: string;
    blockNumber: number;
    blockTime: number;
    direction: string;
    tokenSymbol: string;
  }> = [];

  // 查询地址1的所有转账
  logger.info('\n========== 查询地址1的转账记录 ==========');
  const transfers1 = await queryAllTransfers(address1, tokenContract);
  logger.info(`地址1共有 ${transfers1.length} 条转账记录`);

  // 过滤出与地址2相关的转账
  const transfersBetween1 = transfers1.filter(
    (tx) =>
      tx.from.toLowerCase() === address2.toLowerCase() ||
      tx.to.toLowerCase() === address2.toLowerCase()
  );
  logger.info(`地址1与地址2之间的转账: ${transfersBetween1.length} 条`);

  // 添加方向信息
  for (const tx of transfersBetween1) {
    const direction =
      tx.from.toLowerCase() === address1.toLowerCase()
        ? `${address1.slice(0, 10)}... → ${address2.slice(0, 10)}...`
        : `${address2.slice(0, 10)}... → ${address1.slice(0, 10)}...`;
    allTransfers.push({ ...tx, direction });
  }

  // 查询地址2的所有转账（用于去重和验证）
  logger.info('\n========== 查询地址2的转账记录 ==========');
  const transfers2 = await queryAllTransfers(address2, tokenContract);
  logger.info(`地址2共有 ${transfers2.length} 条转账记录`);

  // 过滤出与地址1相关的转账
  const transfersBetween2 = transfers2.filter(
    (tx) =>
      tx.from.toLowerCase() === address1.toLowerCase() ||
      tx.to.toLowerCase() === address1.toLowerCase()
  );
  logger.info(`地址2与地址1之间的转账: ${transfersBetween2.length} 条`);

  // 添加方向信息
  for (const tx of transfersBetween2) {
    const direction =
      tx.from.toLowerCase() === address1.toLowerCase()
        ? `${address1.slice(0, 10)}... → ${address2.slice(0, 10)}...`
        : `${address2.slice(0, 10)}... → ${address1.slice(0, 10)}...`;
    allTransfers.push({ ...tx, direction });
  }

  // 去重（基于 txHash）
  const uniqueTransfers = Array.from(
    new Map(allTransfers.map((t) => [t.txHash, t])).values()
  );

  // 按区块号排序（最新的在前）
  uniqueTransfers.sort((a, b) => b.blockNumber - a.blockNumber);

  // 输出结果
  logger.info('\n========== 查询结果 ==========');
  logger.info('统计', {
    totalTransfers: uniqueTransfers.length,
    address1Total: transfers1.length,
    address2Total: transfers2.length,
  });

  if (uniqueTransfers.length === 0) {
    logger.warn('未找到两个地址之间的转账记录');
    logger.info('可能的原因：');
    logger.info('1. 这两个地址之间确实没有该 Token 的转账');
    logger.info('2. 转账发生在更早的区块（超出查询范围）');
    logger.info('3. Token 合约地址不正确');
    logger.info('4. 需要 BSCScan API Key 才能查询（币安交易所钱包地址）');
  } else {
    // 计算总金额
    let totalAmount = 0;
    for (const transfer of uniqueTransfers) {
      totalAmount += parseFloat(transfer.amount);
    }

    logger.info('转账汇总', {
      totalTransfers: uniqueTransfers.length,
      totalAmount: totalAmount.toFixed(2),
      tokenSymbol: uniqueTransfers[0]?.tokenSymbol || 'UNKNOWN',
    });

    logger.info('\n========== 详细转账记录 ==========');
    for (let i = 0; i < uniqueTransfers.length; i++) {
      const transfer = uniqueTransfers[i];
      const date = transfer.blockTime
        ? new Date(transfer.blockTime * 1000).toISOString()
        : 'N/A';

      logger.info(`转账 #${i + 1}`, {
        txHash: transfer.txHash,
        from: transfer.from,
        to: transfer.to,
        amount: transfer.amount,
        direction: transfer.direction,
        blockNumber: transfer.blockNumber,
        blockTime: date,
        explorer: `https://bscscan.com/tx/${transfer.txHash}`,
      });
    }

    // 保存结果到文件
    const fs = await import('fs/promises');
    const path = await import('path');
    const dataDir = './data';
    await fs.mkdir(dataDir, { recursive: true });

    const resultFile = path.join(
      dataDir,
      `transfers-between-${Date.now()}.json`
    );

    const result = {
      query: {
        address1,
        address2,
        tokenContract,
        queryTime: new Date().toISOString(),
      },
      summary: {
        totalTransfers: uniqueTransfers.length,
        totalAmount: totalAmount.toFixed(2),
        tokenSymbol: uniqueTransfers[0]?.tokenSymbol || 'UNKNOWN',
      },
      transfers: uniqueTransfers,
    };

    await fs.writeFile(resultFile, JSON.stringify(result, null, 2), 'utf-8');
    logger.info('\n结果已保存到文件', { file: resultFile });
  }

  return uniqueTransfers;
}

/**
 * 运行测试
 */
async function runTest() {
  logger.info('========== 查询两个地址之间的转账记录 ==========');
  logger.info('提示：可以通过环境变量指定地址和 Token');
  logger.info('  ADDRESS1=0x... ADDRESS2=0x... TOKEN_CONTRACT=0x... npm run test:query');
  logger.info('常用 Token 合约地址：', COMMON_TOKENS);
  logger.info('');

  await queryTransfersBetween(ADDRESS_1, ADDRESS_2, TOKEN_CONTRACT);
}

runTest().catch((error) => {
  logger.error('测试失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
