/**
 * 使用 BSCScan API 查询特定地址之间的 USDT 转账记录
 * 测试地址：
 * - 0x1E4a6c1bdF4e430D3B953938187860B47fc08A32
 * - 0x84f219eed2257f537e671460cb27f6da5dadae3f
 * 
 * 注意：此方法使用 BSCScan API，不需要直接连接 RPC 节点
 */

import axios from 'axios';
import { logger } from '../utils/logger';

// USDT 在 BSC 上的合约地址
const USDT_CONTRACT_ADDRESS = '0x55d398326f99059fF775485246999027B3197955';

// 测试地址
// 注意：地址在 BSC 中不区分大小写，但为了兼容性，使用小写
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';
// 图片中显示的地址（带大小写）：0x84F219eED2257f537e671460cb27f6dA5DadAE3F
// 实际查询时使用小写地址，因为 BSCScan API 不区分大小写

// BSCScan API（免费版，有速率限制）
// 如果需要更高限制，可以注册获取 API Key: https://bscscan.com/apis
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
// 使用 V1 API（虽然提示弃用，但 V2 端点返回 404，V1 仍然可用）
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 使用 BSCScan API 查询两个地址之间的 USDT 转账
 */
async function queryUSDTTransfersViaBSCScan() {
  logger.info('========== 开始查询 USDT 转账记录（使用 BSCScan API）==========');
  logger.info('测试配置', {
    address1: ADDRESS_1,
    address2: ADDRESS_2,
    usdtContract: USDT_CONTRACT_ADDRESS,
    method: 'BSCScan API',
  });

  try {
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

    // 方法1：查询地址1的所有 USDT 转账，然后过滤出与地址2相关的
    logger.info('查询地址1的所有 USDT 转账记录...');
    const transfers1 = await queryAllTransfers(ADDRESS_1);
    logger.info(`地址1共有 ${transfers1.length} 条 USDT 转账记录`);
    
    // 过滤出与地址2相关的转账
    const transfersBetween1 = transfers1.filter(
      (tx) =>
        tx.from.toLowerCase() === ADDRESS_2.toLowerCase() ||
        tx.to.toLowerCase() === ADDRESS_2.toLowerCase()
    );
    logger.info(`地址1与地址2之间的转账: ${transfersBetween1.length} 条`);
    allTransfers.push(...transfersBetween1);

    // 方法2：查询地址2的所有 USDT 转账，然后过滤出与地址1相关的（去重）
    logger.info('查询地址2的所有 USDT 转账记录...');
    const transfers2 = await queryAllTransfers(ADDRESS_2);
    logger.info(`地址2共有 ${transfers2.length} 条 USDT 转账记录`);
    
    // 过滤出与地址1相关的转账
    const transfersBetween2 = transfers2.filter(
      (tx) =>
        tx.from.toLowerCase() === ADDRESS_1.toLowerCase() ||
        tx.to.toLowerCase() === ADDRESS_1.toLowerCase()
    );
    logger.info(`地址2与地址1之间的转账: ${transfersBetween2.length} 条`);
    allTransfers.push(...transfersBetween2);

    // 去重（基于 txHash）
    const uniqueTransfers = Array.from(
      new Map(allTransfers.map((t) => [t.txHash, t])).values()
    );

    // 按区块号排序（最新的在前）
    uniqueTransfers.sort((a, b) => b.blockNumber - a.blockNumber);

    // 输出结果
    logger.info('========== 查询完成 ==========');
    logger.info('查询统计', {
      totalTransfers: uniqueTransfers.length,
    });

    if (uniqueTransfers.length === 0) {
      logger.warn('未找到这两个地址之间的 USDT 转账记录');
      logger.info('提示：');
      logger.info('   1. 这两个地址之间可能确实没有 USDT 转账');
      logger.info('   2. 可以在 BSCScan 上手动验证：');
      logger.info(`      https://bscscan.com/token/${USDT_CONTRACT_ADDRESS}?a=${ADDRESS_1}`);
      logger.info(`      https://bscscan.com/token/${USDT_CONTRACT_ADDRESS}?a=${ADDRESS_2}`);
    } else {
      // 计算总金额
      let totalAmount = 0;
      for (const transfer of uniqueTransfers) {
        totalAmount += parseFloat(transfer.amount);
      }

      logger.info('========== 转账记录汇总 ==========');
      logger.info('转账统计', {
        totalTransfers: uniqueTransfers.length,
        totalAmount: totalAmount.toFixed(2) + ' USDT',
      });

      logger.info('========== 详细转账记录 ==========');
      for (let i = 0; i < uniqueTransfers.length; i++) {
        const transfer = uniqueTransfers[i];
        const date = transfer.blockTime
          ? new Date(transfer.blockTime * 1000).toISOString()
          : 'N/A';

        logger.info(`转账 #${i + 1}`, {
          txHash: transfer.txHash,
          from: transfer.from,
          to: transfer.to,
          amount: transfer.amount + ' USDT',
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

      const resultFile = path.join(dataDir, `usdt-transfers-bscscan-${Date.now()}.json`);

      const result = {
        query: {
          address1: ADDRESS_1,
          address2: ADDRESS_2,
          usdtContract: USDT_CONTRACT_ADDRESS,
          queryTime: new Date().toISOString(),
          method: 'BSCScan API',
        },
        summary: {
          totalTransfers: uniqueTransfers.length,
          totalAmount: totalAmount.toFixed(2),
        },
        transfers: uniqueTransfers,
      };

      await fs.writeFile(resultFile, JSON.stringify(result, null, 2), 'utf-8');
      logger.info('结果已保存到文件', { file: resultFile });
    }

    return uniqueTransfers;
  } catch (error: any) {
    logger.error('查询失败', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

/**
 * 查询指定地址的所有 USDT 转账记录
 * @param address 要查询的地址
 */
async function queryAllTransfers(
  address: string
): Promise<
  Array<{
    txHash: string;
    from: string;
    to: string;
    amount: string;
    blockNumber: number;
    blockTime: number;
    direction: string;
    tokenSymbol: string;
  }>
> {
  const transfers: Array<{
    txHash: string;
    from: string;
    to: string;
    amount: string;
    blockNumber: number;
    blockTime: number;
    direction: string;
    tokenSymbol: string;
  }> = [];

  try {
    // 使用 BSCScan API 查询 ERC20 Token 转账
    // API 文档: https://docs.bscscan.com/api-endpoints/tokens#get-erc20-token-transfer-events-by-address
    // 币安交易所钱包地址通常有大量转账记录
    // 需要分页查询，每次查询最多 10000 条
    // 币安交易所钱包地址通常有大量转账记录
    // 需要分页查询，每次查询最多 10000 条
    // 注意：startblock=0 会查询所有历史区块，包括很早的交易
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      contractaddress: USDT_CONTRACT_ADDRESS,
      address: address,
      startblock: '0', // 从创世区块开始查询（确保不遗漏历史交易）
      endblock: '99999999', // 到最新区块
      sort: 'desc', // 按时间倒序（最新的在前）
      page: '1',
      offset: '10000', // BSCScan API 单次最多返回 10000 条
    });

    // 如果有 API Key，添加到参数中
    if (BSCSCAN_API_KEY && BSCSCAN_API_KEY !== 'YourApiKeyToken') {
      params.append('apikey', BSCSCAN_API_KEY);
    }

    logger.info(`查询地址 ${address.slice(0, 10)}... 的所有 USDT 转账记录`);
    logger.info('注意：币安交易所钱包地址可能有大量转账记录，查询可能需要一些时间...');
    logger.info('查询范围：从创世区块到最新区块（包含所有历史交易）');

    // 分页查询所有转账记录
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

        // 处理 API 响应
        if (page === 1) {
          logger.info('API 响应详情', {
            status: response.data.status,
            message: response.data.message,
            result: response.data.result,
            resultType: Array.isArray(response.data.result) ? 'array' : typeof response.data.result,
            hasApiKey: BSCSCAN_API_KEY !== 'YourApiKeyToken',
          });
          
          // 如果返回错误，显示详细信息
          if (response.data.status === '0' || response.data.message?.includes('NOTOK')) {
            logger.warn('⚠️ API 返回错误，可能的原因：', {
              error: response.data.message || response.data.result,
              suggestion: '建议注册 BSCScan API Key 以提高查询限制',
              apiKeyUrl: 'https://bscscan.com/apis',
            });
          }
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
          logger.info(`第 ${page} 页: 获取到 ${results.length} 条记录，累计 ${allResults.length} 条`);

          // 如果返回的记录数少于 10000，说明已经是最后一页
          if (results.length < 10000) {
            hasMore = false;
          } else {
            page++;
            // 避免请求过快（币安 API 有速率限制）
            await new Promise((resolve) => setTimeout(resolve, 200));
          }
        } else {
          hasMore = false;
          if (response.data.status === '0') {
            if (response.data.message === 'No transactions found' || response.data.result === 'No transactions found') {
              logger.info('未找到更多转账记录');
            } else {
              logger.warn('API 返回', {
                status: response.data.status,
                message: response.data.message,
                result: response.data.result,
              });
            }
          } else {
            logger.warn('API 返回异常', {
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

    logger.info(`总共获取 ${allResults.length} 条 USDT 转账记录`);

    if (allResults.length > 0) {
      const results = allResults;

      // 如果结果不为空，显示前几条作为示例
      if (results.length > 0) {
        logger.info('前 3 条转账记录示例', {
          examples: results.slice(0, 3).map((tx: any) => ({
            hash: tx.hash,
            from: tx.from,
            to: tx.to,
            value: tx.value,
            tokenSymbol: tx.tokenSymbol,
            tokenName: tx.tokenName,
            blockNumber: tx.blockNumber,
            timeStamp: tx.timeStamp,
          })),
        });
        
        // 显示最后几条（最新的）
        if (results.length > 3) {
          logger.info('最后 3 条转账记录示例（最新的）', {
            examples: results.slice(-3).map((tx: any) => ({
              hash: tx.hash,
              from: tx.from,
              to: tx.to,
              value: tx.value,
              tokenSymbol: tx.tokenSymbol,
              blockNumber: tx.blockNumber,
              timeStamp: tx.timeStamp ? new Date(parseInt(tx.timeStamp) * 1000).toISOString() : 'N/A',
            })),
          });
        }
      }

      // 处理所有转账记录
      for (const tx of results) {
        try {
          // USDT 是 18 位小数
          const amount = (parseInt(tx.value) / 1e18).toFixed(2);

          const from = tx.from || '';
          const to = tx.to || '';
          const direction = `${from.slice(0, 10)}... → ${to.slice(0, 10)}...`;

          transfers.push({
            txHash: tx.hash,
            from: from,
            to: to,
            amount,
            blockNumber: parseInt(tx.blockNumber),
            blockTime: tx.timeStamp ? parseInt(tx.timeStamp) : 0,
            direction,
            tokenSymbol: tx.tokenSymbol || 'USDT',
          });
        } catch (error: any) {
          logger.warn('解析转账记录失败', { tx, error: error.message });
        }
      }

      logger.info(`成功解析 ${transfers.length} 条转账记录`);
    } else {
      if (allResults.length === 0) {
        logger.info(`地址 ${address.slice(0, 10)}... 未找到 USDT 转账记录`);
      }
    }
  } catch (error: any) {
    if (error.response) {
      logger.error('BSCScan API 请求失败', {
        status: error.response.status,
        data: error.response.data,
      });
    } else {
      logger.error('查询转账失败', {
        error: error.message,
      });
    }
  }

  return transfers;
}

/**
 * 运行测试
 */
async function runTest() {
  try {
    // 检查 API Key
    if (BSCSCAN_API_KEY === 'YourApiKeyToken') {
      logger.warn('⚠️  使用默认 API Key，可能受到速率限制');
      logger.info('💡 提示：');
      logger.info('   1. 注册 BSCScan 账号获取免费 API Key: https://bscscan.com/apis');
      logger.info('   2. 在 .env 文件中设置: BSCSCAN_API_KEY=your_api_key');
      logger.info('   3. 免费 API Key 限制：5 calls/sec');
      logger.info('');
    }

    await queryUSDTTransfersViaBSCScan();
    logger.info('测试完成');
    process.exit(0);
  } catch (error: any) {
    logger.error('测试失败', {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }
}

// 运行测试
runTest();
