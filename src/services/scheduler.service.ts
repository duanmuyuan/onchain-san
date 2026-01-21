import cron from 'node-cron';
import { config } from '../config';
import { logger } from '../utils/logger';
import { TransferRecord } from '../types';
import { mortgageScanApiService } from './mortgage-scan-api.service';
import { scannerService } from './scanner.service';
import { storageService } from './storage.service';

/**
 * 定时任务调度服务
 */
export class SchedulerService {
  private tasks: Map<string, cron.ScheduledTask> = new Map();
  private isRunning: boolean = false;
  private cleanupTask: cron.ScheduledTask | null = null;

  /**
   * 启动定时任务
   */
  start(): void {
    if (this.isRunning) {
      logger.warn('定时任务已在运行中');
      return;
    }

    const schedule = config.cron.schedule;
    logger.info(`启动定时任务，Cron 表达式: ${schedule}`);

    // 验证 Cron 表达式
    if (!cron.validate(schedule)) {
      throw new Error(`无效的 Cron 表达式: ${schedule}`);
    }

    const task = cron.schedule(
      schedule,
      async () => {
        logger.info('定时任务触发，开始执行扫描');
        await this.executeScan();
      },
      {
        scheduled: true,
        timezone: 'Asia/Shanghai', // 使用中国时区
      }
    );

    this.tasks.set('main', task);
    this.isRunning = true;

    // 启动数据清理任务（每天凌晨 2:00 执行）
    this.startCleanupTask();

    logger.info('定时任务已启动', {
      schedule,
      timezone: 'Asia/Shanghai',
    });

    // 启动时先扫一次，再按 Cron 定时执行
    this.triggerScan().catch((err: any) =>
      logger.error('启动时首次扫描失败', { error: err?.message })
    );
  }

  /**
   * 启动数据清理任务
   */
  private startCleanupTask(): void {
    // 每天凌晨 2:00 执行清理
    const cleanupSchedule = '0 2 * * *';

    if (!cron.validate(cleanupSchedule)) {
      logger.warn('无效的清理任务 Cron 表达式');
      return;
    }

    this.cleanupTask = cron.schedule(
      cleanupSchedule,
      async () => {
        logger.info('开始执行数据清理任务');
        await this.executeCleanup();
      },
      {
        scheduled: true,
        timezone: 'Asia/Shanghai',
      }
    );

    logger.info('数据清理任务已启动', {
      schedule: cleanupSchedule,
      timezone: 'Asia/Shanghai',
    });
  }

  /**
   * 停止定时任务
   */
  stop(): void {
    if (!this.isRunning) {
      logger.warn('定时任务未运行');
      return;
    }

    logger.info('停止定时任务');
    for (const [name, task] of this.tasks) {
      task.stop();
      logger.info(`已停止任务: ${name}`);
    }

    if (this.cleanupTask) {
      this.cleanupTask.stop();
      logger.info('已停止清理任务');
    }

    this.tasks.clear();
    this.cleanupTask = null;
    this.isRunning = false;
  }

  /**
   * 执行扫描任务
   */
  private async executeScan(): Promise<void> {
    const startTime = Date.now();
    logger.info('========== 开始执行扫描任务 ==========');

    try {
      const results = await scannerService.scanAll();

      const duration = Date.now() - startTime;
      const totalTransactions = results.reduce((sum, r) => sum + r.transactions.length, 0);

      logger.info('========== 扫描任务完成 ==========', {
        duration: `${duration}ms`,
        networksScanned: results.length,
        totalTransactions,
        results: results.map((r) => ({
          network: r.network,
          transactions: r.transactions.length,
          duration: `${r.duration}ms`,
        })),
      });

      // 保存扫描结果到文件（每个网络一个文件）
      try {
        const savedFiles = await storageService.saveScanResults(results);
        logger.info('扫描结果已保存到文件', { 
          files: savedFiles,
          count: savedFiles.length 
        });

        // 按网络保存转账记录
        for (const result of results) {
          if (result.transactions.length > 0) {
            // result.transactions 是 TransferRecord[]（包含 direction 和 whitelistItem）
            await storageService.saveTransfers(
              result.transactions as TransferRecord[],
              result.network
            );
          }
        }

        // 将扫链数据上报至 addUserMortgageScan 接口
        for (const result of results) {
          if (result.transactions.length > 0) {
            try {
              const report = await mortgageScanApiService.addUserMortgageScanBatch(
                result.transactions as TransferRecord[]
              );
              logger.info('扫链数据已上报 addUserMortgageScan', {
                network: result.network,
                ...report,
              });
            } catch (err: any) {
              logger.error('上报 addUserMortgageScan 失败', {
                network: result.network,
                error: err?.message || String(err),
              });
            }
          }
        }
      } catch (error: any) {
        logger.error('保存扫描结果失败', {
          error: error.message,
        });
        // 不中断流程，继续执行
      }
    } catch (error: any) {
      logger.error('扫描任务执行失败', {
        error: error.message,
        stack: error.stack,
      });
    }
  }

  /**
   * 手动触发一次扫描
   */
  async triggerScan(): Promise<void> {
    logger.info('手动触发扫描任务');
    await this.executeScan();
  }

  /**
   * 执行数据清理
   */
  private async executeCleanup(): Promise<void> {
    try {
      const result = await storageService.cleanupOldData();
      logger.info('数据清理完成', result);
    } catch (error: any) {
      logger.error('数据清理失败', {
        error: error.message,
        stack: error.stack,
      });
    }
  }

  /**
   * 手动触发数据清理
   */
  async triggerCleanup(): Promise<void> {
    logger.info('手动触发数据清理');
    await this.executeCleanup();
  }

  /**
   * 获取任务状态
   */
  getStatus(): { isRunning: boolean; schedule: string; tasksCount: number } {
    return {
      isRunning: this.isRunning,
      schedule: config.cron.schedule,
      tasksCount: this.tasks.size,
    };
  }
}

export const schedulerService = new SchedulerService();
