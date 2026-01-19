/**
 * 检查地址信息（是否为合约地址、余额等）
 * 用于调试币安钱包地址
 */

import axios from 'axios';
import { logger } from '../utils/logger';

const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 检查地址信息
 */
async function checkAddressInfo(address: string) {
  logger.info(`========== 检查地址信息: ${address} ==========`);

  try {
    // 1. 检查是否为合约地址
    const contractParams = new URLSearchParams({
      module: 'proxy',
      action: 'eth_getCode',
      address: address,
      tag: 'latest',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const contractResponse = await axios.get(`${BSCSCAN_API_URL}?${contractParams.toString()}`);
    const isContract = contractResponse.data.result && contractResponse.data.result !== '0x';
    logger.info('地址类型', {
      address,
      isContract,
      code: isContract ? '有代码（合约地址）' : '无代码（普通地址）',
    });

    // 2. 查询 BNB 余额
    const balanceParams = new URLSearchParams({
      module: 'account',
      action: 'balance',
      address: address,
      tag: 'latest',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const balanceResponse = await axios.get(`${BSCSCAN_API_URL}?${balanceParams.toString()}`);
    const balanceWei = balanceResponse.data.result || '0';
    const balanceBNB = (parseInt(balanceWei) / 1e18).toFixed(4);
    logger.info('BNB 余额', {
      balance: `${balanceBNB} BNB`,
      balanceWei,
    });

    // 3. 查询 USDT 余额（需要 Token 合约地址）
    const USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955';
    const tokenBalanceParams = new URLSearchParams({
      module: 'account',
      action: 'tokenbalance',
      contractaddress: USDT_CONTRACT,
      address: address,
      tag: 'latest',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const tokenBalanceResponse = await axios.get(`${BSCSCAN_API_URL}?${tokenBalanceParams.toString()}`);
    const tokenBalanceWei = tokenBalanceResponse.data.result || '0';
    const tokenBalance = (parseInt(tokenBalanceWei) / 1e18).toFixed(2);
    logger.info('USDT 余额', {
      balance: `${tokenBalance} USDT`,
      balanceWei: tokenBalanceWei,
    });

    // 4. 查询交易数量
    const txCountParams = new URLSearchParams({
      module: 'proxy',
      action: 'eth_getTransactionCount',
      address: address,
      tag: 'latest',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const txCountResponse = await axios.get(`${BSCSCAN_API_URL}?${txCountParams.toString()}`);
    const txCount = parseInt(txCountResponse.data.result || '0', 16);
    logger.info('交易数量', {
      transactionCount: txCount,
    });

    // 5. 查询最近的交易（前 10 条）
    const recentTxParams = new URLSearchParams({
      module: 'account',
      action: 'txlist',
      address: address,
      startblock: '0',
      endblock: '99999999',
      page: '1',
      offset: '10',
      sort: 'desc',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const recentTxResponse = await axios.get(`${BSCSCAN_API_URL}?${recentTxParams.toString()}`);
    if (recentTxResponse.data.status === '1' && recentTxResponse.data.result) {
      const txs = Array.isArray(recentTxResponse.data.result)
        ? recentTxResponse.data.result
        : [recentTxResponse.data.result];
      logger.info('最近交易', {
        count: txs.length,
        transactions: txs.slice(0, 5).map((tx: any) => ({
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          value: (parseInt(tx.value) / 1e18).toFixed(4) + ' BNB',
          blockNumber: tx.blockNumber,
          timeStamp: tx.timeStamp
            ? new Date(parseInt(tx.timeStamp) * 1000).toISOString()
            : 'N/A',
        })),
      });
    }

    // 6. 查询 USDT 转账数量（不限制合约地址）
    const usdtTxParams = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      contractaddress: USDT_CONTRACT,
      address: address,
      startblock: '0',
      endblock: '99999999',
      page: '1',
      offset: '1', // 只查询 1 条，用于判断是否有转账
      sort: 'desc',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const usdtTxResponse = await axios.get(`${BSCSCAN_API_URL}?${usdtTxParams.toString()}`);
    if (usdtTxResponse.data.status === '1' && usdtTxResponse.data.result) {
      const usdtTxs = Array.isArray(usdtTxResponse.data.result)
        ? usdtTxResponse.data.result
        : [usdtTxResponse.data.result];
      logger.info('USDT 转账', {
        hasTransfers: usdtTxs.length > 0,
        latestTransfer: usdtTxs.length > 0
          ? {
              hash: usdtTxs[0].hash,
              from: usdtTxs[0].from,
              to: usdtTxs[0].to,
              value: (parseInt(usdtTxs[0].value) / 1e18).toFixed(2) + ' USDT',
              blockNumber: usdtTxs[0].blockNumber,
              timeStamp: usdtTxs[0].timeStamp
                ? new Date(parseInt(usdtTxs[0].timeStamp) * 1000).toISOString()
                : 'N/A',
            }
          : null,
      });
    } else {
      logger.info('USDT 转账', {
        hasTransfers: false,
        message: usdtTxResponse.data.message,
      });
    }

    logger.info(`BSCScan 链接: https://bscscan.com/address/${address}`);

    return {
      address,
      isContract,
      balanceBNB,
      balanceUSDT: tokenBalance,
      txCount,
    };
  } catch (error: any) {
    logger.error('查询地址信息失败', {
      address,
      error: error.message,
      response: error.response?.data,
    });
    throw error;
  }
}

/**
 * 运行测试
 */
async function runTest() {
  logger.info('========== 检查币安钱包地址信息 ==========');

  const info1 = await checkAddressInfo(ADDRESS_1);
  logger.info('\n');
  const info2 = await checkAddressInfo(ADDRESS_2);

  logger.info('\n========== 地址对比 ==========');
  logger.info('地址1', info1);
  logger.info('地址2', info2);
}

runTest().catch((error) => {
  logger.error('测试失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
