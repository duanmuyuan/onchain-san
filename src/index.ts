import { config } from './config';
import { schedulerService } from './services/scheduler.service';
import { logger } from './utils/logger';

/**
 * 应用入口
 */
async function main() {
  logger.info('========== BYBIT 抵押品扫链服务启动 ==========');
  logger.info('配置信息', {
    networks: config.scan.networks,
    priority: config.scan.priority,
    cronSchedule: config.cron.schedule,
    apiBaseUrl: config.api.baseUrl,
    bybitFinanceAddress: config.bybit.financeAddress,
  });

  // 启动定时任务
  try {
    schedulerService.start();
    logger.info('服务已启动，已触发首次扫描，并按 Cron 定时执行');
  } catch (error: any) {
    logger.error('启动服务失败', {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }

  // 处理优雅关闭
  process.on('SIGINT', () => {
    logger.info('收到 SIGINT 信号，开始优雅关闭...');
    shutdown();
  });

  process.on('SIGTERM', () => {
    logger.info('收到 SIGTERM 信号，开始优雅关闭...');
    shutdown();
  });

  // 处理未捕获的异常
  process.on('uncaughtException', (error) => {
    logger.error('未捕获的异常', {
      error: error.message,
      stack: error.stack,
    });
    shutdown();
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('未处理的 Promise 拒绝', {
      reason,
      promise,
    });
  });
}

/**
 * 优雅关闭
 */
function shutdown() {
  try {
    schedulerService.stop();
    logger.info('服务已关闭');
    process.exit(0);
  } catch (error: any) {
    logger.error('关闭服务时出错', {
      error: error.message,
    });
    process.exit(1);
  }
}

// 启动应用
main().catch((error) => {
  logger.error('应用启动失败', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});
