/**
 * 诊断查询问题：为什么查询不到转账记录
 */

import axios from 'axios';
import { logger } from '../utils/logger';

const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';
const USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955';

const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || 'YourApiKeyToken';
const BSCSCAN_API_URL = 'https://api.bscscan.com/api';

/**
 * 诊断步骤
 */
async function diagnose() {
  logger.info('========== 诊断查询问题 ==========');
  logger.info('测试地址', {
    address1: ADDRESS_1,
    address2: ADDRESS_2,
    usdtContract: USDT_CONTRACT,
  });

  // 步骤1：检查 API Key
  logger.info('\n========== 步骤1: 检查 API Key ==========');
  if (BSCSCAN_API_KEY === 'YourApiKeyToken') {
    logger.warn('❌ 未设置 BSCScan API Key');
    logger.info('💡 币安交易所钱包地址可能需要 API Key 才能查询');
    logger.info('   注册地址: https://bscscan.com/apis');
    logger.info('   设置方法: 在 .env 文件中添加 BSCSCAN_API_KEY=your_api_key');
  } else {
    logger.info('✅ 已设置 BSCScan API Key');
  }

  // 步骤2：测试 API 连接
  logger.info('\n========== 步骤2: 测试 API 连接 ==========');
  try {
    const testParams = new URLSearchParams({
      module: 'proxy',
      action: 'eth_blockNumber',
      apikey: BSCSCAN_API_KEY !== 'YourApiKeyToken' ? BSCSCAN_API_KEY : '',
    });

    const testResponse = await axios.get(`${BSCSCAN_API_URL}?${testParams.toString()}`, {
      timeout: 10000,
    });

    if (testResponse.data.result) {
      const blockNumber = parseInt(testResponse.data.result, 16);
      logger.info('✅ API 连接正常', {
        currentBlock: blockNumber,
      });
    } else {
      logger.warn('⚠️ API 响应异常', { response: testResponse.data });
    }
  } catch (error: any) {
    logger.error('❌ API 连接失败', {
      error: error.message,
    });
  }

  // 步骤3：查询地址1的 USDT 转账（不限制合约地址，看是否有任何转账）
  logger.info('\n========== 步骤3: 查询地址1的所有 Token 转账 ==========');
  try {
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      address: ADDRESS_1,
      startblock: '0',
      endblock: '99999999',
      sort: 'desc',
      page: '1',
      offset: '10', // 只查询前 10 条，用于测试
    });

    if (BSCSCAN_API_KEY !== 'YourApiKeyToken') {
      params.append('apikey', BSCSCAN_API_KEY);
    }

    const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
      timeout: 30000,
    });

    logger.info('API 响应', {
      status: response.data.status,
      message: response.data.message,
      resultType: Array.isArray(response.data.result) ? 'array' : typeof response.data.result,
      resultLength: Array.isArray(response.data.result) ? response.data.result.length : response.data.result ? 1 : 0,
      result: typeof response.data.result === 'string' 
        ? response.data.result.substring(0, 200) 
        : Array.isArray(response.data.result) && response.data.result.length > 0
          ? `Array(${response.data.result.length}) - 第一条: ${JSON.stringify(response.data.result[0]).substring(0, 200)}`
          : response.data.result,
    });

    if (response.data.status === '1' && response.data.result) {
      const results = Array.isArray(response.data.result)
        ? response.data.result
        : [response.data.result];

      logger.info(`✅ 地址1有 ${results.length} 条 Token 转账记录`);

      // 检查是否有 USDT 转账
      const usdtTransfers = results.filter(
        (tx: any) => tx.contractAddress?.toLowerCase() === USDT_CONTRACT.toLowerCase()
      );
      logger.info(`   其中 USDT 转账: ${usdtTransfers.length} 条`);

      // 检查是否有与地址2相关的转账
      const transfersToAddress2 = results.filter(
        (tx: any) =>
          tx.from?.toLowerCase() === ADDRESS_2.toLowerCase() ||
          tx.to?.toLowerCase() === ADDRESS_2.toLowerCase()
      );
      logger.info(`   其中与地址2相关的转账: ${transfersToAddress2.length} 条`);

      if (transfersToAddress2.length > 0) {
        logger.info('✅ 找到与地址2相关的转账！', {
          transfers: transfersToAddress2.map((tx: any) => ({
            hash: tx.hash,
            token: tx.tokenSymbol || tx.contractAddress,
            from: tx.from,
            to: tx.to,
            value: tx.value,
          })),
        });
      }
    } else if (response.data.status === '0') {
      if (response.data.message === 'No transactions found' || response.data.result === 'No transactions found') {
        logger.warn('⚠️ 地址1未找到任何 Token 转账记录');
        logger.info('可能的原因：');
        logger.info('   1. 该地址确实没有 Token 转账');
        logger.info('   2. 需要 BSCScan API Key 才能查询（币安交易所钱包地址）');
        logger.info('   3. API 限制（免费版可能无法查询某些地址）');
      } else {
        logger.warn('⚠️ API 返回错误', {
          message: response.data.message,
          result: response.data.result,
        });
      }
    }
  } catch (error: any) {
    logger.error('❌ 查询失败', {
      error: error.message,
      response: error.response?.data,
    });
  }

  // 步骤4：尝试查询指定 USDT 合约的转账
  logger.info('\n========== 步骤4: 查询地址1的 USDT 转账（指定合约）==========');
  try {
    const params = new URLSearchParams({
      module: 'account',
      action: 'tokentx',
      contractaddress: USDT_CONTRACT,
      address: ADDRESS_1,
      startblock: '0',
      endblock: '99999999',
      sort: 'desc',
      page: '1',
      offset: '10',
    });

    if (BSCSCAN_API_KEY !== 'YourApiKeyToken') {
      params.append('apikey', BSCSCAN_API_KEY);
    }

    const response = await axios.get(`${BSCSCAN_API_URL}?${params.toString()}`, {
      timeout: 30000,
    });

    logger.info('API 响应', {
      status: response.data.status,
      message: response.data.message,
      resultLength: Array.isArray(response.data.result) ? response.data.result.length : response.data.result ? 1 : 0,
    });

    if (response.data.status === '1' && response.data.result) {
      const results = Array.isArray(response.data.result)
        ? response.data.result
        : [response.data.result];

      logger.info(`✅ 地址1有 ${results.length} 条 USDT 转账记录`);

      // 检查是否有与地址2相关的转账
      const transfersToAddress2 = results.filter(
        (tx: any) =>
          tx.from?.toLowerCase() === ADDRESS_2.toLowerCase() ||
          tx.to?.toLowerCase() === ADDRESS_2.toLowerCase()
      );
      logger.info(`   其中与地址2相关的转账: ${transfersToAddress2.length} 条`);

      if (transfersToAddress2.length > 0) {
        logger.info('✅ 找到两个地址之间的 USDT 转账！', {
          transfers: transfersToAddress2.map((tx: any) => ({
            hash: tx.hash,
            from: tx.from,
            to: tx.to,
            value: (parseInt(tx.value) / 1e18).toFixed(2) + ' USDT',
            blockNumber: tx.blockNumber,
            timeStamp: tx.timeStamp
              ? new Date(parseInt(tx.timeStamp) * 1000).toISOString()
              : 'N/A',
          })),
        });
      } else {
        logger.warn('⚠️ 未找到与地址2相关的 USDT 转账');
      }
    } else if (response.data.status === '0') {
      logger.warn('⚠️ 未找到 USDT 转账记录', {
        message: response.data.message,
        result: response.data.result,
      });
    }
  } catch (error: any) {
    logger.error('❌ 查询失败', {
      error: error.message,
    });
  }

  // 步骤5：总结和建议
  logger.info('\n========== 诊断总结 ==========');
  logger.info('可能的原因：');
  logger.info('1. ❌ 没有 BSCScan API Key');
  logger.info('   - 币安交易所钱包地址可能需要 API Key 才能查询');
  logger.info('   - 免费 API 对某些地址的查询可能有限制');
  logger.info('');
  logger.info('2. ⚠️ API 版本问题');
  logger.info('   - BSCScan 提示使用 V1 端点已弃用');
  logger.info('   - 但 V2 端点返回 404，V1 仍然可用');
  logger.info('');
  logger.info('3. 💡 解决方案：');
  logger.info('   a) 注册 BSCScan API Key: https://bscscan.com/apis');
  logger.info('   b) 在 .env 文件中设置: BSCSCAN_API_KEY=your_api_key');
  logger.info('   c) 重新运行查询: npm run test:query');
  logger.info('');
  logger.info('4. 🔍 验证方法：');
  logger.info('   - 在 BSCScan 上手动查看:');
  logger.info(`     https://bscscan.com/address/${ADDRESS_1}`);
  logger.info(`     https://bscscan.com/address/${ADDRESS_2}`);
  logger.info('   - 如果网站上能看到转账记录，说明需要 API Key');
}

diagnose().catch((error) => {
  logger.error('诊断失败', { error: error.message, stack: error.stack });
  process.exit(1);
});
