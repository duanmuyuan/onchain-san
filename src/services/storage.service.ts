import fs from 'fs/promises';
import path from 'path';
import { ScanResult, TransferRecord } from '../types';
import { logger } from '../utils/logger';
import { config } from '../config';

/**
 * 数据存储服务
 * 负责将扫描结果保存到文件
 */
export class StorageService {
  private dataDir: string;
  private retentionDays: number;

  constructor(dataDir: string = './data', retentionDays: number = 7) {
    this.dataDir = dataDir;
    this.retentionDays = retentionDays;
  }

  /**
   * 确保数据目录存在
   */
  private async ensureDataDir(): Promise<void> {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
    } catch (error: any) {
      logger.error('创建数据目录失败', {
        dir: this.dataDir,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * 保存单个网络的扫描结果到文件
   * @param result 单个网络的扫描结果
   * @param filename 文件名（可选，默认使用时间戳和网络）
   */
  async saveScanResult(result: ScanResult, filename?: string): Promise<string> {
    await this.ensureDataDir();

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const network = result.network.toLowerCase();
    const file = filename || `scan-results-${network}-${timestamp}.json`;
    const filePath = path.join(this.dataDir, file);

    try {
      const data = {
        network: result.network,
        timestamp: Date.now(),
        date: new Date().toISOString(),
        summary: {
          transactions: result.transactions.length,
          startBlock: result.startBlock,
          endBlock: result.endBlock,
          duration: result.duration,
        },
        result: result,
      };

      await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');

      logger.info('扫描结果已保存', {
        file: filePath,
        network: result.network,
        transactions: result.transactions.length,
      });

      return filePath;
    } catch (error: any) {
      logger.error('保存扫描结果失败', {
        file: filePath,
        network: result.network,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * 保存多个网络的扫描结果（每个网络一个文件）
   * @param results 扫描结果数组
   */
  async saveScanResults(results: ScanResult[]): Promise<string[]> {
    const savedFiles: string[] = [];
    for (const result of results) {
      try {
        const filePath = await this.saveScanResult(result);
        savedFiles.push(filePath);
      } catch (error: any) {
        logger.error('保存扫描结果失败', {
          network: result.network,
          error: error.message,
        });
        // 继续保存其他网络
      }
    }
    return savedFiles;
  }

  /**
   * 保存转账记录到文件（按日期）
   * @param transfers 转账记录数组
   * @param network 网络类型
   */
  async saveTransfers(transfers: TransferRecord[], network: 'BSC' | 'SOL'): Promise<string> {
    await this.ensureDataDir();

    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const filename = `transfers-${network.toLowerCase()}-${date}.json`;
    const filePath = path.join(this.dataDir, filename);

    try {
      // 如果文件已存在，读取并合并
      let existingData: TransferRecord[] = [];
      try {
        const content = await fs.readFile(filePath, 'utf-8');
        existingData = JSON.parse(content);
      } catch {
        // 文件不存在，使用空数组
      }

      // 合并数据，去重（基于 txHash）
      const txHashSet = new Set(existingData.map((t) => t.txHash));
      const newTransfers = transfers.filter((t) => !txHashSet.has(t.txHash));
      const mergedData = [...existingData, ...newTransfers];

      const data = {
        network,
        date,
        timestamp: Date.now(),
        total: mergedData.length,
        new: newTransfers.length,
        transfers: mergedData,
      };

      await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');

      logger.info('转账记录已保存', {
        file: filePath,
        total: mergedData.length,
        new: newTransfers.length,
      });

      return filePath;
    } catch (error: any) {
      logger.error('保存转账记录失败', {
        file: filePath,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * 读取扫描结果文件
   */
  async readScanResults(filename: string): Promise<any> {
    const filePath = path.join(this.dataDir, filename);
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content);
    } catch (error: any) {
      logger.error('读取扫描结果失败', {
        file: filePath,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * 列出所有扫描结果文件
   * @param network 网络类型（可选，用于过滤）
   */
  async listScanResults(network?: 'BSC' | 'SOL'): Promise<string[]> {
    await this.ensureDataDir();
    try {
      const files = await fs.readdir(this.dataDir);
      const prefix = network 
        ? `scan-results-${network.toLowerCase()}-` 
        : 'scan-results-';
      return files.filter((f) => f.startsWith(prefix) && f.endsWith('.json'));
    } catch (error: any) {
      logger.error('列出扫描结果文件失败', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * 列出所有转账记录文件
   */
  async listTransferFiles(network?: 'BSC' | 'SOL'): Promise<string[]> {
    await this.ensureDataDir();
    try {
      const files = await fs.readdir(this.dataDir);
      const prefix = network ? `transfers-${network.toLowerCase()}-` : 'transfers-';
      return files.filter((f) => f.startsWith(prefix) && f.endsWith('.json'));
    } catch (error: any) {
      logger.error('列出转账记录文件失败', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * 清理过期数据文件
   */
  async cleanupOldData(): Promise<{ deleted: number; errors: number }> {
    await this.ensureDataDir();

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);
    const cutoffTimestamp = cutoffDate.getTime();

    let deleted = 0;
    let errors = 0;

    try {
      const files = await fs.readdir(this.dataDir);
      const dataFiles = files.filter(
        (f) => f.endsWith('.json') && (f.startsWith('scan-results-') || f.startsWith('transfers-'))
      );

      for (const file of dataFiles) {
        try {
          const filePath = path.join(this.dataDir, file);
          const stats = await fs.stat(filePath);

          // 检查文件修改时间
          if (stats.mtime.getTime() < cutoffTimestamp) {
            await fs.unlink(filePath);
            deleted++;
            logger.debug('删除过期数据文件', { file });
          }
        } catch (error: any) {
          errors++;
          logger.error('删除数据文件失败', {
            file,
            error: error.message,
          });
        }
      }

      if (deleted > 0) {
        logger.info('数据清理完成', {
          deleted,
          errors,
          retentionDays: this.retentionDays,
        });
      }

      return { deleted, errors };
    } catch (error: any) {
      logger.error('清理数据文件失败', {
        error: error.message,
      });
      return { deleted, errors };
    }
  }

  /**
   * 获取数据目录统计信息
   */
  async getDataStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    oldestFile?: string;
    newestFile?: string;
  }> {
    await this.ensureDataDir();

    try {
      const files = await fs.readdir(this.dataDir);
      const dataFiles = files.filter(
        (f) => f.endsWith('.json') && (f.startsWith('scan-results-') || f.startsWith('transfers-'))
      );

      let totalSize = 0;
      let oldestTime = Infinity;
      let newestTime = 0;
      let oldestFile: string | undefined;
      let newestFile: string | undefined;

      for (const file of dataFiles) {
        try {
          const filePath = path.join(this.dataDir, file);
          const stats = await fs.stat(filePath);
          totalSize += stats.size;

          const mtime = stats.mtime.getTime();
          if (mtime < oldestTime) {
            oldestTime = mtime;
            oldestFile = file;
          }
          if (mtime > newestTime) {
            newestTime = mtime;
            newestFile = file;
          }
        } catch (error: any) {
          // 忽略单个文件的错误
        }
      }

      return {
        totalFiles: dataFiles.length,
        totalSize,
        oldestFile,
        newestFile,
      };
    } catch (error: any) {
      logger.error('获取数据统计失败', {
        error: error.message,
      });
      return {
        totalFiles: 0,
        totalSize: 0,
      };
    }
  }
}

export const storageService = new StorageService(config.data.dir, config.data.retentionDays);
