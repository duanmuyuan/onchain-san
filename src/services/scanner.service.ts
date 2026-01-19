import { config } from '../config';
import { ScanResult, TransferRecord } from '../types';
import { logger } from '../utils/logger';
import { bscScannerService } from './bsc-scanner.service';
import { solScannerService } from './sol-scanner.service';

/**
 * 统一扫描服务
 * 负责协调 BSC 和 SOL 链的扫描
 */
export class ScannerService {
  /**
   * 扫描指定网络
   */
  async scanNetwork(network: 'BSC' | 'SOL'): Promise<ScanResult> {
    const startTime = Date.now();
    logger.info(`开始扫描 ${network} 网络`);

    let transfers: TransferRecord[] = [];
    let startBlock = 0;
    let endBlock = 0;

    try {
      if (network === 'BSC') {
        const currentBlock = await bscScannerService.getCurrentBlockNumber();
        startBlock = bscScannerService.getLastScannedBlock() || currentBlock - config.scan.blockRange;
        endBlock = currentBlock;
        transfers = await bscScannerService.scan();
      } else if (network === 'SOL') {
        const currentSlot = await solScannerService.getCurrentSlot();
        startBlock =
          solScannerService.getLastScannedSlot() || currentSlot - config.scan.blockRange * 100;
        endBlock = currentSlot;
        transfers = await solScannerService.scan();
      }

      const duration = Date.now() - startTime;

      const result: ScanResult = {
        network,
        startBlock,
        endBlock,
        transactions: transfers,
        timestamp: Date.now(),
        duration,
      };

      logger.info(`${network} 网络扫描完成`, {
        startBlock,
        endBlock,
        transactionsFound: transfers.length,
        duration: `${duration}ms`,
      });

      return result;
    } catch (error: any) {
      logger.error(`${network} 网络扫描失败`, {
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }

  /**
   * 扫描所有配置的网络
   * 按照优先级顺序执行
   */
  async scanAll(): Promise<ScanResult[]> {
    const results: ScanResult[] = [];
    const networksToScan = config.scan.networks.map((n) => n.toUpperCase() as 'BSC' | 'SOL');

    // 按照优先级排序
    const priorityOrder = config.scan.priority.map((n) => n.toUpperCase());
    const sortedNetworks = networksToScan.sort((a, b) => {
      const indexA = priorityOrder.indexOf(a);
      const indexB = priorityOrder.indexOf(b);
      return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
    });

    logger.info(`开始扫描所有网络，优先级: ${sortedNetworks.join(' -> ')}`);

    for (const network of sortedNetworks) {
      try {
        const result = await this.scanNetwork(network);
        results.push(result);
      } catch (error: any) {
        logger.error(`网络 ${network} 扫描失败，继续扫描其他网络`, {
          error: error.message,
        });
        // 继续扫描其他网络，不中断
      }
    }

    const totalTransactions = results.reduce((sum, r) => sum + r.transactions.length, 0);
    logger.info(`所有网络扫描完成`, {
      networksScanned: results.length,
      totalTransactions,
    });

    return results;
  }

  /**
   * 扫描单个指定网络
   */
  async scanSingle(network: 'BSC' | 'SOL'): Promise<ScanResult> {
    if (!config.scan.networks.includes(network)) {
      throw new Error(`网络 ${network} 未在配置中启用`);
    }

    return await this.scanNetwork(network);
  }
}

export const scannerService = new ScannerService();
