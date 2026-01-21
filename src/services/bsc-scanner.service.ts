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
   * 
   * 说明：
   * - Transfer 事件签名是 ERC20 标准的一部分，所有 ERC20 代币都使用相同的签名
   * - 签名格式：Transfer(address,address,uint256) 的 keccak256 哈希
   * - 这不是地址，而是事件签名的哈希值，用于在日志中识别 Transfer 事件
   */
  parseTransferLogs(logs: readonly ethers.Log[]): Array<{
    from: string;
    to: string;
    amount: string;
    tokenAddress: string;
  }> {
    // ERC20 Transfer 事件签名：Transfer(address indexed from, address indexed to, uint256 value)
    // 使用 ethers.id() 计算事件签名的 keccak256 哈希，而不是硬编码
    const transferEventSignature = ethers.id('Transfer(address,address,uint256)');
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
    const normalizedOcService = config.oc.serviceAddress.toLowerCase();
    const zero = '0x0000000000000000000000000000000000000000';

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

    // OC 钱包 -> Bybit 钱包（同一用户的 OC → Bybit）
    if (
      fromItem &&
      fromItem.userAddress.toLowerCase() === normalizedFrom &&
      fromItem.userWhitelistAddress1?.toLowerCase() === normalizedTo
    ) {
      return 'OC_TO_BYBIT';
    }

    // Bybit 钱包 -> OC 钱包（同一用户的 Bybit → OC）
    if (
      fromItem &&
      fromItem.userWhitelistAddress1?.toLowerCase() === normalizedFrom &&
      fromItem.userAddress.toLowerCase() === normalizedTo
    ) {
      return 'BYBIT_TO_OC';
    }

    // Bybit 钱包 -> Bybit 质押钱包（同一用户）
    if (
      fromItem &&
      fromItem.userWhitelistAddress1?.toLowerCase() === normalizedFrom &&
      fromItem.userWhitelistAddress2?.toLowerCase() === normalizedTo
    ) {
      return 'BYBIT_TO_STAKE';
    }

    // Bybit 质押钱包 -> Bybit 钱包（同一用户）
    if (
      fromItem &&
      fromItem.userWhitelistAddress2?.toLowerCase() === normalizedFrom &&
      fromItem.userWhitelistAddress1?.toLowerCase() === normalizedTo
    ) {
      return 'STAKE_TO_BYBIT';
    }

    // Bybit 质押钱包 -> Bybit 财务钱包（to 为配置的财务地址）
    if (
      fromItem &&
      fromItem.userWhitelistAddress2?.toLowerCase() === normalizedFrom &&
      normalizedTo === normalizedFinance
    ) {
      return 'STAKE_TO_FINANCE';
    }

    // Bybit 财务钱包 -> OC 服务钱包（均为公共地址，from=财务、to=OC 服务）
    if (
      normalizedFinance !== zero &&
      normalizedOcService !== zero &&
      normalizedFrom === normalizedFinance &&
      normalizedTo === normalizedOcService
    ) {
      return 'FINANCE_TO_OC_SERVICE';
    }

    logger.debug('identifyTransferDirection 未匹配，返回 UNKNOWN', {
      from: normalizedFrom,
      to: normalizedTo,
      hasFromItem: !!fromItem,
      hasToItem: !!toItem,
      toIsFinance: normalizedTo === normalizedFinance,
      financeAddr: config.bybit.financeAddress ? `${config.bybit.financeAddress.slice(0, 10)}...` : '未配置',
    });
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

    // ERC20 Transfer 事件签名：Transfer(address indexed from, address indexed to, uint256 value)
    // 这是 ERC20 标准的事件签名，所有 ERC20 代币（USDT、USDC、CMSMINT 等）都使用相同的签名
    // 使用 ethers.id() 计算事件签名的 keccak256 哈希，而不是硬编码
    const transferEventSignature = ethers.id('Transfer(address,address,uint256)');

    try {
      // 获取所有白名单地址
      const allAddresses = new Set<string>();
      // 获取所有白名单中的 tokenAddress（只扫描指定的 Token）
      const whitelistTokenAddresses = new Set<string>();
      whitelist.forEach((item) => {
        allAddresses.add(item.userAddress.toLowerCase());
        allAddresses.add(item.userWhitelistAddress1.toLowerCase());
        allAddresses.add(item.userWhitelistAddress2.toLowerCase());
        // 收集白名单中的 tokenAddress（如果存在）
        if (item.tokenAddress) {
          whitelistTokenAddresses.add(item.tokenAddress.toLowerCase());
        }
      });
      // 公共地址：财务、OC 服务（用于 财务→OC服务 等）
      const zero = '0x0000000000000000000000000000000000000000';
      if (config.bybit.financeAddress.toLowerCase() !== zero) allAddresses.add(config.bybit.financeAddress.toLowerCase());
      if (config.oc.serviceAddress.toLowerCase() !== zero) allAddresses.add(config.oc.serviceAddress.toLowerCase());

      // 只扫描白名单中指定的 tokenAddress，如果没有则直接返回
      if (whitelistTokenAddresses.size === 0) {
        logger.warn('白名单中没有 tokenAddress，跳过扫描（只扫描 tokenAddress 指定的代币转账）');
        return [];
      }

      logger.info(`只扫描以下 Token: ${Array.from(whitelistTokenAddresses).join(', ')}`, {
        tokenCount: whitelistTokenAddresses.size,
      });

      // 批量查询事件日志（每批 1000 个区块）
      // 注意：一些 RPC 节点要求在查询事件日志时指定合约地址
      const batchSize = 1000;
      const tokenAddressesArray = Array.from(whitelistTokenAddresses);
      
      for (let fromBlock = startBlock; fromBlock <= safeEndBlock; fromBlock += batchSize) {
        const toBlock = Math.min(fromBlock + batchSize - 1, safeEndBlock);
        logger.debug(`查询事件日志批次: ${fromBlock} - ${toBlock}`);

        // 为每个 Token 合约地址分别查询（一些 RPC 节点要求指定地址）
        for (const tokenAddress of tokenAddressesArray) {
          try {
            // 查询指定 Token 合约的 Transfer 事件
            const filter = {
              fromBlock,
              toBlock,
              address: tokenAddress, // 指定合约地址（某些 RPC 节点要求）
              topics: [transferEventSignature] as any,
            };

            const logs = await this.provider.getLogs(filter).catch(async (error: any) => {
              logger.warn('主 RPC 节点失败，尝试备用节点', { 
                error: error.message,
                tokenAddress 
              });
              return await this.providerBackup.getLogs(filter);
            });

            logger.debug(`批次 ${fromBlock}-${toBlock} (Token: ${tokenAddress}) 发现 ${logs.length} 个 Transfer 事件`);

            // 处理每个事件
            for (const log of logs) {
              try {
                const from = ethers.getAddress('0x' + log.topics[1].slice(26));
                const to = ethers.getAddress('0x' + log.topics[2].slice(26));
                // Token 地址已经在 filter 中过滤，无需再次检查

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
              tokenAddress,
              error: error.message,
            });
          }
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

    // 获取所有白名单中的 tokenAddress（只扫描指定的 Token）
    const whitelistTokenAddresses = new Set<string>();
    whitelist.forEach((item) => {
      if (item.tokenAddress) {
        whitelistTokenAddresses.add(item.tokenAddress.toLowerCase());
      }
    });

    // 只扫描白名单中指定的 tokenAddress，如果没有则直接返回
    if (whitelistTokenAddresses.size === 0) {
      logger.warn('白名单中没有 tokenAddress，跳过扫描（只扫描 tokenAddress 指定的代币转账）');
      return [];
    }

    logger.info(`只扫描以下 Token: ${Array.from(whitelistTokenAddresses).join(', ')}`, {
      tokenCount: whitelistTokenAddresses.size,
    });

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

    const zero = '0x0000000000000000000000000000000000000000'.toLowerCase();
    const isPublicAddr = (a: string) => {
      const l = a.toLowerCase();
      return (config.bybit.financeAddress.toLowerCase() !== zero && l === config.bybit.financeAddress.toLowerCase())
        || (config.oc.serviceAddress.toLowerCase() !== zero && l === config.oc.serviceAddress.toLowerCase());
    };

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
              // 检查 Token 地址是否在白名单中（如果白名单有 tokenAddress，则必须匹配）
              if (whitelistTokenAddresses.size > 0) {
                const tokenAddressLower = transfer.tokenAddress.toLowerCase();
                if (!whitelistTokenAddresses.has(tokenAddressLower)) {
                  continue; // 跳过不在白名单中的 Token
                }
              }

              // 检查是否涉及白名单地址或公共地址（财务、OC 服务）
              const fromWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.from,
                'BSC'
              );
              const toWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.to,
                'BSC'
              );

              if (fromWhitelisted || toWhitelisted || isPublicAddr(transfer.from) || isPublicAddr(transfer.to)) {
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
   * 计算首次扫描的起始区块号（最近 3 天）
   * BSC 出块时间约 3 秒，一天约 28800 个区块，3 天约 86400
   */
  private async calculateTodayStartBlock(): Promise<number> {
    const currentBlock = await this.getCurrentBlockNumber();
    const blocksPer3Days = 28800 * 3; // 86400
    return Math.max(0, currentBlock - blocksPer3Days);
  }

  /**
   * 执行扫描
   * 有 lastScannedBlock 则从该区块续扫；否则扫描最近 3 天数据
   */
  async scan(): Promise<TransferRecord[]> {
    const currentBlock = await this.getCurrentBlockNumber();
    
    // 优先使用 lastScannedBlock，如果没有则扫描最近 3 天
    let startBlock: number;
    if (this.lastScannedBlock > 0) {
      startBlock = this.lastScannedBlock;
      logger.info('从上次扫描的区块继续', { lastScannedBlock: this.lastScannedBlock });
    } else {
      startBlock = await this.calculateTodayStartBlock();
      logger.info('扫描最近 3 天数据', { 
        startBlock, 
        currentBlock,
        blocksToScan: currentBlock - startBlock,
        estimatedHours: ((currentBlock - startBlock) * 3 / 3600).toFixed(2)
      });
    }

    let transfers: TransferRecord[];
    if (config.scan.mode === 'transfers') {
      // 只扫描转账事件（更快，RPC 使用量更少）
      transfers = await this.scanTransfersByEvents(startBlock, currentBlock);
    } else {
      // 扫描所有区块（较慢，RPC 使用量更多）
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
