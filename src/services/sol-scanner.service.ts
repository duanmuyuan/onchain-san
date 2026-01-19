import { Connection, ParsedTransactionWithMeta } from '@solana/web3.js';
import bs58 from 'bs58';
import { config } from '../config';
import { TransferDirection, TransferRecord } from '../types';
import { logger } from '../utils/logger';
import { whitelistService } from './whitelist.service';

/**
 * SOL 链扫描服务
 */
export class SOLScannerService {
  private connection: Connection;
  private connectionBackup: Connection;
  private lastScannedSlot: number = 0;

  constructor() {
    this.connection = new Connection(config.networks.sol.rpcUrl, 'confirmed');
    this.connectionBackup = new Connection(config.networks.sol.rpcUrlBackup, 'confirmed');
  }

  /**
   * 获取当前区块高度（slot）
   */
  async getCurrentSlot(): Promise<number> {
    try {
      return await this.connection.getSlot();
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { error: error.message });
      return await this.connectionBackup.getSlot();
    }
  }

  /**
   * 获取区块签名列表
   */
  async getBlockSignatures(slot: number): Promise<string[]> {
    try {
      const block = await this.connection.getBlock(slot, {
        maxSupportedTransactionVersion: 0,
      });
      return (
        block?.transactions.map((tx) => {
          // Solana signatures 是 Uint8Array，使用双重类型断言
          const signature = tx.transaction.signatures[0] as unknown as Uint8Array;
          return bs58.encode(signature);
        }) || []
      );
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { slot, error: error.message });
      const block = await this.connectionBackup.getBlock(slot, {
        maxSupportedTransactionVersion: 0,
      });
      return (
        block?.transactions.map((tx) => {
          // Solana signatures 是 Uint8Array，使用双重类型断言
          const signature = tx.transaction.signatures[0] as unknown as Uint8Array;
          return bs58.encode(signature);
        }) || []
      );
    }
  }

  /**
   * 获取交易详情
   */
  async getTransaction(signature: string): Promise<ParsedTransactionWithMeta | null> {
    try {
      return await this.connection.getParsedTransaction(signature, {
        maxSupportedTransactionVersion: 0,
      });
    } catch (error: any) {
      logger.warn('主 RPC 节点失败，尝试备用节点', { signature, error: error.message });
      return await this.connectionBackup.getParsedTransaction(signature, {
        maxSupportedTransactionVersion: 0,
      });
    }
  }

  /**
   * 解析 SPL Token 转账
   */
  parseTokenTransfers(tx: ParsedTransactionWithMeta): Array<{
    from: string;
    to: string;
    amount: string;
    tokenAddress: string;
  }> {
    const transfers: Array<{ from: string; to: string; amount: string; tokenAddress: string }> =
      [];

    if (!tx.meta || !tx.transaction.message.instructions) {
      return transfers;
    }

    // 解析 SPL Token 转账指令
    for (const instruction of tx.transaction.message.instructions) {
      if ('parsed' in instruction && instruction.program === 'spl-token') {
        const parsed = instruction.parsed as any;
        if (parsed.type === 'transfer' || parsed.type === 'transferChecked') {
          const info = parsed.info;
          transfers.push({
            from: info.authority || info.source || '',
            to: info.destination || '',
            amount: info.amount || info.tokenAmount?.amount || '0',
            tokenAddress: info.mint || info.source || '',
          });
        }
      }
    }

    // 解析 preBalances 和 postBalances 的变化（原生 SOL 转账）
    if (tx.meta.preBalances && tx.meta.postBalances) {
      const accountKeys = tx.transaction.message.accountKeys.map((key: any) =>
        typeof key === 'string' ? key : key.pubkey.toString()
      );

      for (let i = 0; i < accountKeys.length; i++) {
        const preBalance = tx.meta.preBalances[i];
        const postBalance = tx.meta.postBalances[i];
        const diff = postBalance - preBalance;

        if (diff !== 0 && Math.abs(diff) > 5000) {
          // 忽略小额变化（可能是手续费）
          // 查找对应的接收方
          for (let j = 0; j < accountKeys.length; j++) {
            if (i !== j) {
              const otherDiff = (tx.meta.postBalances[j] || 0) - (tx.meta.preBalances[j] || 0);
              if (otherDiff === -diff) {
                transfers.push({
                  from: accountKeys[i],
                  to: accountKeys[j],
                  amount: (diff / 1e9).toString(), // SOL 有 9 位小数
                  tokenAddress: 'SOL', // 原生 SOL
                });
                break;
              }
            }
          }
        }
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
   * 扫描指定区块范围
   */
  async scanSlotRange(startSlot: number, endSlot: number): Promise<TransferRecord[]> {
    const startTime = Date.now();
    logger.info(`开始扫描 SOL 链: ${startSlot} - ${endSlot}`);

    const whitelist = await whitelistService.getWhitelist('SOL');
    const allTransfers: TransferRecord[] = [];

    // 获取当前 slot
    const currentSlot = await this.getCurrentSlot();
    const safeEndSlot = Math.min(endSlot, currentSlot - config.networks.sol.blockConfirmations);

    if (safeEndSlot < startSlot) {
      logger.warn('扫描区块范围无效', { startSlot, safeEndSlot, currentSlot });
      return [];
    }

    logger.info(`实际扫描范围: ${startSlot} - ${safeEndSlot}`, {
      currentSlot,
      confirmations: config.networks.sol.blockConfirmations,
    });

    // 批量扫描区块
    const batchSize = 50;
    for (let slot = startSlot; slot <= safeEndSlot; slot += batchSize) {
      const batchEnd = Math.min(slot + batchSize - 1, safeEndSlot);
      logger.debug(`扫描区块批次: ${slot} - ${batchEnd}`);

      try {
        const signatures = await this.getBlockSignatures(slot);
        logger.debug(`区块 ${slot} 包含 ${signatures.length} 个交易`);

        // 处理每个交易
        for (const signature of signatures) {
          try {
            const tx = await this.getTransaction(signature);
            if (!tx || tx.meta?.err) {
              continue; // 跳过失败的交易
            }

            // 解析转账
            const transfers = this.parseTokenTransfers(tx);

            for (const transfer of transfers) {
              // 检查是否涉及白名单地址
              const fromWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.from,
                'SOL'
              );
              const toWhitelisted = await whitelistService.isWhitelistedAddress(
                transfer.to,
                'SOL'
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

                const blockTime = tx.blockTime || 0;

                const transferRecord: TransferRecord = {
                  txHash: signature,
                  network: 'SOL',
                  from: transfer.from,
                  to: transfer.to,
                  amount: transfer.amount,
                  tokenAddress: transfer.tokenAddress,
                  blockNumber: tx.slot || 0,
                  blockTime,
                  status: tx.meta?.err ? 'failed' : 'success',
                  direction,
                  whitelistItem,
                };

                allTransfers.push(transferRecord);

                logger.info('发现相关转账', {
                  txHash: signature,
                  from: transfer.from,
                  to: transfer.to,
                  amount: transfer.amount,
                  direction,
                  slot: tx.slot,
                });
              }
            }
          } catch (error: any) {
            logger.error('处理交易失败', {
              signature,
              slot,
              error: error.message,
            });
          }
        }
      } catch (error: any) {
        logger.error('扫描区块失败', {
          slot,
          error: error.message,
        });
      }
    }

    const duration = Date.now() - startTime;
    logger.info(`SOL 链扫描完成`, {
      startSlot,
      endSlot: safeEndSlot,
      transactionsFound: allTransfers.length,
      duration: `${duration}ms`,
    });

    return allTransfers;
  }

  /**
   * 执行扫描
   */
  async scan(): Promise<TransferRecord[]> {
    const currentSlot = await this.getCurrentSlot();
    const startSlot = this.lastScannedSlot || currentSlot - config.scan.blockRange * 100; // SOL 的 slot 增长更快

    // SOL 目前只支持扫描所有区块模式
    // transfers 模式在 SOL 上效果不明显，因为需要解析交易才能知道是否包含转账
    const transfers = await this.scanSlotRange(startSlot, currentSlot);
    this.lastScannedSlot = currentSlot;

    return transfers;
  }

  /**
   * 获取最后扫描的 slot
   */
  getLastScannedSlot(): number {
    return this.lastScannedSlot;
  }

  /**
   * 设置最后扫描的 slot
   */
  setLastScannedSlot(slot: number): void {
    this.lastScannedSlot = slot;
    logger.info(`设置 SOL 最后扫描 slot: ${slot}`);
  }
}

export const solScannerService = new SOLScannerService();
