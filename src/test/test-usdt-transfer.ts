/**
 * 测试特定地址之间的 USDT 转账记录
 * 测试地址：
 * - 0x1E4a6c1bdF4e430D3B953938187860B47fc08A32
 * - 0x84f219eed2257f537e671460cb27f6da5dadae3f
 */

import { ethers } from 'ethers';
import { config } from '../config';
import { logger } from '../utils/logger';

// USDT 在 BSC 上的合约地址
const USDT_CONTRACT_ADDRESS = '0x55d398326f99059fF775485246999027B3197955';
const USDT_DECIMALS = 18;

// 测试地址
const ADDRESS_1 = '0x1E4a6c1bdF4e430D3B953938187860B47fc08A32';
const ADDRESS_2 = '0x84f219eed2257f537e671460cb27f6da5dadae3f';

// BSC 链扫描范围（最近 N 个区块）
// 注意：此脚本专门用于扫描 BSC 链，因为：
// 1. USDT 合约地址是 BSC 链上的地址
// 2. 使用的 RPC 节点都是 BSC 节点
// 3. BSC 区块时间约 3 秒，10000 个区块 ≈ 3-4 天
// 如果需要扫描更早的区块，可以增大这个值
// 建议：如果转账发生在更早的区块，可以设置为更大的值，如 100000（约 30-40 天）
const SCAN_BLOCK_RANGE = 100000; // 增加到 100000 以扫描更多历史区块

/**
 * 查询两个地址之间的 USDT 转账
 */
async function queryUSDTTransfers() {
  logger.info('========== 开始查询 USDT 转账记录 ==========');
  logger.info('测试配置', {
    address1: ADDRESS_1,
    address2: ADDRESS_2,
    usdtContract: USDT_CONTRACT_ADDRESS,
    blockRange: SCAN_BLOCK_RANGE,
  });

  // 使用更可靠的公共 RPC 节点
  const rpcUrls = [
    'https://bsc-dataseed1.binance.org',
    'https://bsc-dataseed2.binance.org',
    'https://bsc-dataseed3.binance.org',
    'https://bsc-dataseed4.binance.org',
    'https://bsc-dataseed1.defibit.io',
    'https://bsc-dataseed1.ninicoin.io',
  ];

  // 尝试连接 RPC 节点（带超时控制）
  let provider: ethers.JsonRpcProvider | null = null;
  for (const url of rpcUrls) {
    try {
      logger.info(`尝试连接 RPC 节点: ${url}`);
      const testProvider = new ethers.JsonRpcProvider(url);
      // 设置 10 秒超时
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('连接超时')), 10000)
      );
      await Promise.race([testProvider.getBlockNumber(), timeoutPromise]);
      provider = testProvider;
      logger.info('✅ 成功连接到 RPC 节点', { url });
      break;
    } catch (error: any) {
      logger.warn(`❌ RPC 节点连接失败: ${url}`, { error: error.message });
    }
  }

  if (!provider) {
    logger.error('❌ 所有 RPC 节点连接失败');
    logger.info('💡 提示：');
    logger.info('   1. 请检查网络连接是否正常');
    logger.info('   2. 如果使用代理，请确保代理配置正确');
    logger.info('   3. 可以尝试使用其他 RPC 节点（如 QuickNode、Infura 等）');
    logger.info('   4. 可以在 .env 文件中配置自定义 RPC URL');
    throw new Error('所有 RPC 节点连接失败，请检查网络连接');
  }

  try {
    // 获取当前区块号
    const currentBlock = await provider.getBlockNumber();

    logger.info('当前区块号', { currentBlock });

    // 计算扫描范围
    const endBlock = currentBlock - config.networks.bsc.blockConfirmations;
    const startBlock = Math.max(0, endBlock - SCAN_BLOCK_RANGE);

    logger.info('扫描区块范围', {
      startBlock,
      endBlock,
      totalBlocks: endBlock - startBlock + 1,
    });

    // Transfer 事件签名: Transfer(address,address,uint256)
    const transferEventSignature = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

    // 标准化地址
    const addr1Lower = ADDRESS_1.toLowerCase();
    const addr2Lower = ADDRESS_2.toLowerCase();

    // 查询 USDT 合约的 Transfer 事件
    // 过滤条件：from 或 to 是这两个地址之一
    const allTransfers: Array<{
      txHash: string;
      from: string;
      to: string;
      amount: string;
      blockNumber: number;
      blockTime: number;
      direction: string;
    }> = [];

    // 批量查询（每批 2000 个区块，避免 RPC 限制）
    const batchSize = 2000;
    let totalLogs = 0;

    for (let fromBlock = startBlock; fromBlock <= endBlock; fromBlock += batchSize) {
      const toBlock = Math.min(fromBlock + batchSize - 1, endBlock);
      logger.info(`查询区块范围: ${fromBlock} - ${toBlock}`);

      try {
        // 查询 USDT 合约的 Transfer 事件
        const filter = {
          address: USDT_CONTRACT_ADDRESS,
          fromBlock,
          toBlock,
          topics: [
            transferEventSignature,
            // from 地址（可选，可以是 addr1 或 addr2）
            null,
            // to 地址（可选，可以是 addr1 或 addr2）
            null,
          ] as any,
        };

        const logs = await provider.getLogs(filter);

        totalLogs += logs.length;
        logger.info(`批次 ${fromBlock}-${toBlock} 发现 ${logs.length} 个 Transfer 事件`);

        // 处理每个事件
        for (const log of logs) {
          try {
            // 解析 Transfer 事件
            // topics[0]: Transfer(address,address,uint256)
            // topics[1]: from address (padded to 32 bytes)
            // topics[2]: to address (padded to 32 bytes)
            // data: amount (uint256)

            const from = ethers.getAddress('0x' + log.topics[1].slice(26));
            const to = ethers.getAddress('0x' + log.topics[2].slice(26));

            const fromLower = from.toLowerCase();
            const toLower = to.toLowerCase();

            // 检查是否涉及这两个地址
            const involvesAddress1 = fromLower === addr1Lower || toLower === addr1Lower;
            const involvesAddress2 = fromLower === addr2Lower || toLower === addr2Lower;

            // 只记录两个地址之间的转账
            if (involvesAddress1 && involvesAddress2) {
              // 解析金额
              const amount = ethers.formatUnits(log.data, USDT_DECIMALS);

              // 获取交易回执
              const receipt = await provider.getTransactionReceipt(log.transactionHash);

              if (!receipt || receipt.status !== 1) {
                continue; // 跳过失败的交易
              }

              // 获取区块信息
              const block = await provider.getBlock(receipt.blockNumber);

              // 确定转账方向
              let direction = '';
              if (fromLower === addr1Lower && toLower === addr2Lower) {
                direction = `${ADDRESS_1.slice(0, 10)}... → ${ADDRESS_2.slice(0, 10)}...`;
              } else if (fromLower === addr2Lower && toLower === addr1Lower) {
                direction = `${ADDRESS_2.slice(0, 10)}... → ${ADDRESS_1.slice(0, 10)}...`;
              }

              const transfer = {
                txHash: receipt.hash,
                from,
                to,
                amount,
                blockNumber: receipt.blockNumber,
                blockTime: block?.timestamp || 0,
                direction,
              };

              allTransfers.push(transfer);

              logger.info('发现 USDT 转账', {
                txHash: receipt.hash,
                from,
                to,
                amount,
                direction,
                blockNumber: receipt.blockNumber,
                blockTime: block?.timestamp
                  ? new Date(block.timestamp * 1000).toISOString()
                  : 'N/A',
              });
            }
          } catch (error: any) {
            logger.error('处理事件失败', {
              txHash: log.transactionHash,
              error: error.message,
            });
          }
        }
      } catch (error: any) {
        logger.error('查询事件日志失败', {
          fromBlock,
          toBlock,
          error: error.message,
        });
      }
    }

    // 输出结果摘要
    logger.info('========== 查询完成 ==========');
    logger.info('查询统计', {
      totalLogsScanned: totalLogs,
      transfersFound: allTransfers.length,
      blockRange: `${startBlock} - ${endBlock}`,
    });

    if (allTransfers.length === 0) {
      logger.warn('未找到这两个地址之间的 USDT 转账记录');
      logger.info('提示：可以尝试扩大扫描范围或检查地址是否正确');
    } else {
      // 按区块号排序（最新的在前）
      allTransfers.sort((a, b) => b.blockNumber - a.blockNumber);

      // 计算总金额
      let totalAmount = ethers.parseUnits('0', USDT_DECIMALS);
      for (const transfer of allTransfers) {
        totalAmount += ethers.parseUnits(transfer.amount, USDT_DECIMALS);
      }

      logger.info('========== 转账记录汇总 ==========');
      logger.info('转账统计', {
        totalTransfers: allTransfers.length,
        totalAmount: ethers.formatUnits(totalAmount, USDT_DECIMALS) + ' USDT',
      });

      logger.info('========== 详细转账记录 ==========');
      for (let i = 0; i < allTransfers.length; i++) {
        const transfer = allTransfers[i];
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

      const resultFile = path.join(
        dataDir,
        `usdt-transfers-${Date.now()}.json`
      );

      const result = {
        query: {
          address1: ADDRESS_1,
          address2: ADDRESS_2,
          usdtContract: USDT_CONTRACT_ADDRESS,
          blockRange: { startBlock, endBlock },
          queryTime: new Date().toISOString(),
        },
        summary: {
          totalTransfers: allTransfers.length,
          totalAmount: ethers.formatUnits(totalAmount, USDT_DECIMALS),
        },
        transfers: allTransfers,
      };

      await fs.writeFile(resultFile, JSON.stringify(result, null, 2), 'utf-8');
      logger.info('结果已保存到文件', { file: resultFile });
    }

    return allTransfers;
  } catch (error: any) {
    logger.error('查询失败', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

/**
 * 运行测试
 */
async function runTest() {
  try {
    await queryUSDTTransfers();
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
