/**
 * 查询特定交易（根据已知的交易哈希或日期范围）
 * 用于调试：已知有转账但查询不到的情况
 */

import axios from 'axios';
import { logger } from '../utils/logger';

// 测试地址
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

// 已知的交易信息（从图片中获取）
const KNOWN_TX_HASH_PREFIX = '0xf263'; // 交易ID前缀
const KNOWN_DATE = '2025-08-15 20:49:14'; // 可能是 2024-08-15
const KNOWN_AMOUNT = '3999'; // USDT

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
    const params = new URLSearchParams({
      module: 'proxy',
      action: 'eth_getTransactionByHash',
      txhash: txHash,
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    logger.info(`查询交易: ${txHash}`);

    const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
      timeout: 30000,
    });

    if (response.data.result) {
      logger.info('交易详情', {
        hash: response.data.result.hash,
        from: response.data.result.from,
        to: response.data.result.to,
        value: response.data.result.value,
        blockNumber: parseInt(response.data.result.blockNumber, 16),
      });
      return response.data.result;
    } else {
      logger.warn('未找到交易', { txHash });
      return null;
    }
  } catch (error: any) {
    logger.error('查询交易失败', {
      txHash,
      error: error.message,
    });
    return null;
  }
}

/**
 * 根据日期范围查询转账
 */
async function queryTransfersByDateRange(
  address: string,
  startDate: string,
  endDate: string
) {
  try {
    // 将日期转换为时间戳
    const startTimestamp = Math.floor(new Date(startDate).getTime() / 1000);
    const endTimestamp = Math.floor(new Date(endDate).getTime() / 1000);

    logger.info('按日期范围查询', {
      address: address.slice(0, 10) + '...',
      startDate,
      endDate,
      startTimestamp,
      endTimestamp,
    });

    // 先获取区块号范围（通过时间戳估算）
    // BSC 区块时间约 3 秒，从 2024-08-15 到现在大约有 5 个月
    // 5 个月 ≈ 150 天 ≈ 4,320,000 秒 ≈ 1,440,000 个区块

    // 查询地址的所有 USDT 转账，然后按时间戳过滤
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      contractaddress: USDT_CONTRACT_ADDRESS,
      address: address,
      startblock: '0',
      endblock: '99999999',
      sort: 'desc',
      page: '1',
      offset: '10000',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
      timeout: 30000,
    });

    if (response.data.status === '1' && response.data.result) {
      const results = Array.isArray(response.data.result)
        ? response.data.result
        : [response.data.result];

      logger.info(`找到 ${results.length} 条转账记录，正在过滤...`);

      // 过滤出日期范围内的转账
      const filtered = results.filter((tx: any) => {
        const txTimestamp = parseInt(tx.timeStamp || '0');
        return txTimestamp >= startTimestamp && txTimestamp <= endTimestamp;
      });

      logger.info(`日期范围内找到 ${filtered.length} 条转账记录`);

      // 过滤出与目标地址相关的转账
      const addr1Lower = ADDRESS_1.toLowerCase();
      const addr2Lower = ADDRESS_2.toLowerCase();
      const addressLower = address.toLowerCase();

      const transfersBetween = filtered.filter((tx: any) => {
        const from = (tx.from || '').toLowerCase();
        const to = (tx.to || '').toLowerCase();

        // 如果查询的是地址1，检查是否与地址2相关
        if (addressLower === addr1Lower) {
          return from === addr1Lower && to === addr2Lower;
        }
        // 如果查询的是地址2，检查是否与地址1相关
        if (addressLower === addr2Lower) {
          return from === addr2Lower && to === addr1Lower;
        }

        return false;
      });

      logger.info(`找到 ${transfersBetween.length} 条两个地址之间的转账`);

      return transfersBetween;
    } else {
      logger.warn('API 返回', {
        status: response.data.status,
        message: response.data.message,
      });
      return [];
    }
  } catch (error: any) {
    logger.error('查询失败', {
      error: error.message,
    });
    return [];
  }
}

/**
 * 运行测试
 */
async function runTest() {
  logger.info('========== 查询特定交易 ==========');
  logger.info('已知信息', {
    address1: ADDRESS_1,
    address2: ADDRESS_2,
    knownDate: KNOWN_DATE,
    knownAmount: KNOWN_AMOUNT + ' USDT',
    txHashPrefix: KNOWN_TX_HASH_PREFIX,
  });

  // 方法1：按日期范围查询（2024-08-15 前后）
  logger.info('\n========== 方法1: 按日期范围查询 ==========');
  
  // 尝试两个日期（可能是 2024 或 2025）
  const dateOptions = [
    { start: '2024-08-01', end: '2024-08-31' },
    { start: '2025-08-01', end: '2025-08-31' },
    { start: '2024-07-01', end: '2024-09-30' }, // 扩大范围
  ];

  for (const dateRange of dateOptions) {
    logger.info(`\n查询日期范围: ${dateRange.start} - ${dateRange.end}`);
    
    const transfers1 = await queryTransfersByDateRange(
      ADDRESS_1,
      dateRange.start,
      dateRange.end
    );

    if (transfers1.length > 0) {
      logger.info('找到转账记录！', {
        count: transfers1.length,
        transfers: transfers1.map((tx: any) => ({
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          value: (parseInt(tx.value) / 1e18).toFixed(2) + ' USDT',
          blockNumber: tx.blockNumber,
          timeStamp: tx.timeStamp
            ? new Date(parseInt(tx.timeStamp) * 1000).toISOString()
            : 'N/A',
          explorer: `https://bscscan.com/tx/${tx.hash}`,
        })),
      });
      break;
    }

    // 避免请求过快
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // 方法2：如果知道完整的交易哈希，可以直接查询
  logger.info('\n========== 方法2: 直接查询交易哈希 ==========');
  logger.info('提示：如果知道完整的交易哈希，可以取消注释下面的代码进行查询');
  // const fullTxHash = '0xf263...c69563'; // 替换为完整的交易哈希
  // await queryTransactionByHash(fullTxHash);

  logger.info('\n========== 建议 ==========');
  logger.info('1. 在 BSCScan 上搜索交易哈希前缀:', {
    searchUrl: `https://bscscan.com/tx/${KNOWN_TX_HASH_PREFIX}`,
  });
  logger.info('2. 或者提供完整的交易哈希，我可以直接查询');
  logger.info('3. 检查日期是否正确（可能是 2024-08-15 而不是 2025-08-15）');
}

runTest().catch((error) => {
  logger.error('测试失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
