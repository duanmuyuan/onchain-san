import { ethers } from 'ethers';
import { config } from '../config';
import { TransferDirection, TransferRecord } from '../types';
import { logger } from '../utils/logger';
import { whitelistService } from './whitelist.service';

/**
 * BSC 链扫描服务
 */
export class BSCScannerService {
  private provider: ethers.JsonRpcProvider;
  private providerBackup: ethers.JsonRpcProvider;
  private lastScannedBlock: number = 0;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(config.networks.bsc.rpcUrl);
    this.providerBackup = new ethers.JsonRpcProvider(config.networks.bsc.rpcUrlBackup);
  }

  /**
   * 获取当前区块号
   */
  async getCurrentBlockNumber(): Promise<number> {
    try {
      return await this.provider.getBlockNumber();
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { error: error.message });
      return await this.providerBackup.getBlockNumber();
    }
  }

  /**
   * 获取区块信息
   */
  async getBlock(blockNumber: number): Promise<ethers.Block | null> {
    try {
      return await this.provider.getBlock(blockNumber, true);
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { blockNumber, error: error.message });
      return await this.providerBackup.getBlock(blockNumber, true);
    }
  }

  /**
   * 获取交易详情
   */
  async getTransaction(txHash: string): Promise<ethers.TransactionResponse | null> {
    try {
      return await this.provider.getTransaction(txHash);
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { txHash, error: error.message });
      return await this.providerBackup.getTransaction(txHash);
    }
  }

  /**
   * 获取交易回执
   */
  async getTransactionReceipt(txHash: string): Promise<ethers.TransactionReceipt | null> {
    try {
      return await this.provider.getTransactionReceipt(txHash);
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { txHash, error: error.message });
      return await this.providerBackup.getTransactionReceipt(txHash);
    }
  }

  /**
   * 解析 ERC20 Transfer 事件
   */
  parseTransferLogs(logs: readonly ethers.Log[]): Array<{
    from: string;
    to: string;
    amount: string;
    tokenAddress: string;
  }> {
    const transferEventSignature = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'; // Transfer(address,address,uint256)
    const transfers: Array<{ from: string; to: string; amount: string; tokenAddress: string }> = [];

    for (const log of logs) {
      if (log.topics[0] === transferEventSignature && log.topics.length === 3) {
        const from = ethers.getAddress('0x' + log.topics[1].slice(26));
        const to = ethers.getAddress('0x' + log.topics[2].slice(26));
        const amount = ethers.formatUnits(log.data, 18); // 假设 18 位小数，实际应该从 token contract 获取

        transfers.push({
          from,
          to,
          amount,
          tokenAddress: log.address,
        });
      }
    }

    return transfers;
  }

  /**
   * 识别转账方向
   */
  async identifyTransferDirection(
    from: string,
    to: string,
    whitelist: any[]
  ): Promise<TransferDirection> {
    const normalizedFrom = from.toLowerCase();
    const normalizedTo = to.toLowerCase();
    const normalizedFinance = config.bybit.financeAddress.toLowerCase();

    // 查找相关的白名单项
    const fromItem = whitelist.find(
      (item) =>
        item.userAddress.toLowerCase() === normalizedFrom ||
        item.userWhitelistAddress1.toLowerCase() === normalizedFrom ||
        item.userWhitelistAddress2.toLowerCase() === normalizedFrom
    );

    const toItem = whitelist.find(
      (item) =>
        item.userAddress.toLowerCase() === normalizedTo ||
        item.userWhitelistAddress1.toLowerCase() === normalizedTo ||
        item.userWhitelistAddress2.toLowerCase() === normalizedTo
    );

    // OC 钱包 -> Bybit 钱包
    if (fromItem && toItem && fromItem.userAddress.toLowerCase() === normalizedFrom) {
      return 'OC_TO_BYBIT';
    }

    // Bybit 钱包 -> OC 钱包
    if (fromItem && toItem && toItem.userAddress.toLowerCase() === normalizedTo) {
      return 'BYBIT_TO_OC';
    }

    // Bybit 钱包 -> Bybit 质押钱包
    if (
      fromItem &&
      toItem &&
      fromItem.userWhitelistAddress1.toLowerCase() === normalizedFrom &&
      toItem.userWhitelistAddress2.toLowerCase() === normalizedTo
    ) {
      return 'BYBIT_TO_STAKE';
    }

    // Bybit 质押钱包 -> Bybit 钱包
    if (
      fromItem &&
      toItem &&
      fromItem.userWhitelistAddress2.toLowerCase() === normalizedFrom &&
      toItem.userWhitelistAddress1.toLowerCase() === normalizedTo
    ) {
      return 'STAKE_TO_BYBIT';
    }

    // Bybit 质押钱包 -> Bybit 财务钱包
    if (fromItem && normalizedTo === normalizedFinance) {
      return 'STAKE_TO_FINANCE';
    }

    return 'UNKNOWN';
  }

  /**
   * 通过事件日志查询转账（更快的方式）
   */
  async scanTransfersByEvents(startBlock: number, endBlock: number): Promise<TransferRecord[]> {
    const startTime = Date.now();
    logger.info(`开始通过事件日志扫描 BSC 链转账: ${startBlock} - ${endBlock}`);

    const whitelist = await whitelistService.getWhitelist('BSC');
    const allTransfers: TransferRecord[] = [];

    // 获取当前区块号
    const currentBlock = await this.getCurrentBlockNumber();
    const safeEndBlock = Math.min(endBlock, currentBlock - config.networks.bsc.blockConfirmations);

    if (safeEndBlock < startBlock) {
      logger.warn('扫描区块范围无效', { startBlock, safeEndBlock, currentBlock });
      return [];
    }

    logger.info(`实际扫描范围: ${startBlock} - ${safeEndBlock}`, {
      currentBlock,
      confirmations: config.networks.bsc.blockConfirmations,
    });

    // Transfer 事件签名: Transfer(address,address,uint256)
    const transferEventSignature = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

    try {
      // 获取所有白名单地址
      const allAddresses = new Set<string>();
      whitelist.forEach((item) => {
        allAddresses.add(item.userAddress.toLowerCase());
        allAddresses.add(item.userWhitelistAddress1.toLowerCase());
        allAddresses.add(item.userWhitelistAddress2.toLowerCase());
      });

      // 批量查询事件日志（每批 1000 个区块）
      const batchSize = 1000;
      for (let fromBlock = startBlock; fromBlock <= safeEndBlock; fromBlock += batchSize) {
        const toBlock = Math.min(fromBlock + batchSize - 1, safeEndBlock);
        logger.debug(`查询事件日志批次: ${fromBlock} - ${toBlock}`);

        try {
          // 查询 Transfer 事件
          const filter = {
            fromBlock,
            toBlock,
            topics: [transferEventSignature] as any,
          };

          const logs = await this.provider.getLogs(filter).catch(async (error: any) => {
            logger.warn('主 RPC 节点失败，尝试备用节点', { error: error.message });
            return await this.providerBackup.getLogs(filter);
          });

          logger.debug(`批次 ${fromBlock}-${toBlock} 发现 ${logs.length} 个 Transfer 事件`);

          // 处理每个事件
          for (const log of logs) {
            try {
              const from = ethers.getAddress('0x' + log.topics[1].slice(26));
              const to = ethers.getAddress('0x' + log.topics[2].slice(26));

              // 检查是否涉及白名单地址
              const fromLower = from.toLowerCase();
              const toLower = to.toLowerCase();

              if (!allAddresses.has(fromLower) && !allAddresses.has(toLower)) {
                continue; // 跳过不相关的转账
              }

              // 获取交易回执以获取更多信息
              const receipt = await this.getTransactionReceipt(log.transactionHash);
              if (!receipt || receipt.status !== 1) {
                continue;
              }

              // 解析金额
              const amount = ethers.formatUnits(log.data, 18);

              // 识别转账方向
              const direction = await this.identifyTransferDirection(from, to, whitelist);

              const whitelistItem = whitelist.find(
                (item) =>
                  item.userAddress.toLowerCase() === fromLower ||
                  item.userAddress.toLowerCase() === toLower ||
                  item.userWhitelistAddress1.toLowerCase() === fromLower ||
                  item.userWhitelistAddress1.toLowerCase() === toLower ||
                  item.userWhitelistAddress2.toLowerCase() === fromLower ||
                  item.userWhitelistAddress2.toLowerCase() === toLower
              );

              const block = await this.getBlock(receipt.blockNumber);

              const transferRecord: TransferRecord = {
                txHash: receipt.hash,
                network: 'BSC',
                from,
                to,
                amount,
                tokenAddress: log.address,
                blockNumber: receipt.blockNumber,
                blockTime: block?.timestamp || 0,
                status: receipt.status === 1 ? 'success' : 'failed',
                direction,
                whitelistItem,
              };

              allTransfers.push(transferRecord);

              logger.info('发现相关转账', {
                txHash: receipt.hash,
                from,
                to,
                amount,
                direction,
                blockNumber: receipt.blockNumber,
              });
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
    } catch (error: any) {
      logger.error('通过事件日志扫描失败', {
        error: error.message,
        stack: error.stack,
      });
    }

    const duration = Date.now() - startTime;
    logger.info(`BSC 链转账扫描完成`, {
      startBlock,
      endBlock: safeEndBlock,
      transactionsFound: allTransfers.length,
      duration: `${duration}ms`,
    });

    return allTransfers;
  }

  /**
   * 扫描指定区块范围（扫描所有区块）
   */
  async scanBlockRange(startBlock: number, endBlock: number): Promise<TransferRecord[]> {
    const startTime = Date.now();
    logger.info(`开始扫描 BSC 链: ${startBlock} - ${endBlock}`);

    const whitelist = await whitelistService.getWhitelist('BSC');
    const allTransfers: TransferRecord[] = [];

    // 获取当前区块号
    const currentBlock = await this.getCurrentBlockNumber();
    const safeEndBlock = Math.min(endBlock, currentBlock - config.networks.bsc.blockConfirmations);

    if (safeEndBlock < startBlock) {
      logger.warn('扫描区块范围无效', { startBlock, safeEndBlock, currentBlock });
      return [];
    }

    logger.info(`实际扫描范围: ${startBlock} - ${safeEndBlock}`, {
      currentBlock,
      confirmations: config.networks.bsc.blockConfirmations,
    });

    // 批量扫描区块
    const batchSize = 100;
    for (let blockNum = startBlock; blockNum <= safeEndBlock; blockNum += batchSize) {
      const batchEnd = Math.min(blockNum + batchSize - 1, safeEndBlock);
      logger.debug(`扫描区块批次: ${blockNum} - ${batchEnd}`);

      try {
        const block = await this.getBlock(blockNum);
        if (!block || !block.transactions) {
          continue;
        }

        // 处理每个交易
        for (const txHash of block.transactions) {
          try {
            const receipt = await this.getTransactionReceipt(txHash);
            if (!receipt || receipt.status !== 1) {
              continue; // 跳过失败的交易
            }

            // 解析 Transfer 事件
            const transfers = this.parseTransferLogs(receipt.logs);

            for (const transfer of transfers) {
              // 检查是否涉及白名单地址
              const fromWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.from,
                'BSC'
              );
              const toWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.to,
                'BSC'
              );

              if (fromWhitelisted || toWhitelisted) {
                const direction = await this.identifyTransferDirection(
                  transfer.from,
                  transfer.to,
                  whitelist
                );

                const whitelistItem = whitelist.find(
                  (item) =>
                    item.userAddress.toLowerCase() === transfer.from.toLowerCase() ||
                    item.userAddress.toLowerCase() === transfer.to.toLowerCase() ||
                    item.userWhitelistAddress1.toLowerCase() === transfer.from.toLowerCase() ||
                    item.userWhitelistAddress1.toLowerCase() === transfer.to.toLowerCase() ||
                    item.userWhitelistAddress2.toLowerCase() === transfer.from.toLowerCase() ||
                    item.userWhitelistAddress2.toLowerCase() === transfer.to.toLowerCase()
                );

                const transferRecord: TransferRecord = {
                  txHash: receipt.hash,
                  network: 'BSC',
                  from: transfer.from,
                  to: transfer.to,
                  amount: transfer.amount,
                  tokenAddress: transfer.tokenAddress,
                  blockNumber: receipt.blockNumber,
                  blockTime: (await this.getBlock(receipt.blockNumber))?.timestamp || 0,
                  status: receipt.status === 1 ? 'success' : 'failed',
                  direction,
                  whitelistItem,
                };

                allTransfers.push(transferRecord);

                logger.info('发现相关转账', {
                  txHash: receipt.hash,
                  from: transfer.from,
                  to: transfer.to,
                  amount: transfer.amount,
                  direction,
                  blockNumber: receipt.blockNumber,
                });
              }
            }
          } catch (error: any) {
            logger.error('处理交易失败', {
              txHash,
              blockNumber: blockNum,
              error: error.message,
            });
          }
        }
      } catch (error: any) {
        logger.error('扫描区块失败', {
          blockNumber: blockNum,
          error: error.message,
        });
      }
    }

    const duration = Date.now() - startTime;
    logger.info(`BSC 链扫描完成`, {
      startBlock,
      endBlock: safeEndBlock,
      transactionsFound: allTransfers.length,
      duration: `${duration}ms`,
    });

    return allTransfers;
  }

  /**
   * 执行扫描
   */
  async scan(): Promise<TransferRecord[]> {
    const currentBlock = await this.getCurrentBlockNumber();
    const startBlock = this.lastScannedBlock || currentBlock - config.scan.blockRange;

    let transfers: TransferRecord[];
    if (config.scan.mode === 'transfers') {
      // 只扫描转账事件（更快）
      transfers = await this.scanTransfersByEvents(startBlock, currentBlock);
    } else {
      // 扫描所有区块
      transfers = await this.scanBlockRange(startBlock, currentBlock);
    }

    this.lastScannedBlock = currentBlock;
    return transfers;
  }

  /**
   * 获取最后扫描的区块号
   */
  getLastScannedBlock(): number {
    return this.lastScannedBlock;
  }

  /**
   * 设置最后扫描的区块号
   */
  setLastScannedBlock(blockNumber: number): void {
    this.lastScannedBlock = blockNumber;
    logger.info(`设置 BSC 最后扫描区块: ${blockNumber}`);
  }
}

export const bscScannerService = new BSCScannerService();
