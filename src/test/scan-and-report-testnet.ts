/**
 * 测试环境：先扫 BSC 测试网，再将结果上报到 addUserMortgageScan
 * - API：https://test1.onchaindao.finance（白名单、addUserMortgageScan）
 * - BSC：https://bsc-testnet-rpc.publicnode.com（BSC 测试网）
 *
 * 运行：npm run scan:testnet
 */

// 必须在加载 config 之前覆盖
process.env.API_BASE_URL = 'https://test1.onchaindao.finance';
process.env.BSC_RPC_URL = 'https://bsc-testnet-rpc.publicnode.com';
process.env.BSC_RPC_URL_BACKUP = 'https://bsc-testnet-dataseed.bnbchain.org';
process.env.SCAN_NETWORKS = 'BSC';

async function main() {
  const { config } = await import('../config');
  const { logger } = await import('../utils/logger');
  const { scannerService } = await import('../services/scanner.service');
  const { mortgageScanApiService } = await import('../services/mortgage-scan-api.service');

  logger.info('========== 测试环境：BSC 测试网扫链并上报 ==========');
  logger.info('API_BASE_URL=' + config.api.baseUrl);
  logger.info('BSC_RPC_URL=' + config.networks.bsc.rpcUrl);
  logger.info('扫描网络=' + config.scan.networks.join(', '));

  // 1. 先扫一次
  const results = await scannerService.scanAll();
  const total = results.reduce((s, r) => s + r.transactions.length, 0);
  logger.info('扫链完成', {
    networks: results.length,
    totalTransfers: total,
    detail: results.map((r) => ({ network: r.network, count: r.transactions.length })),
  });

  // 2. 将扫链结果上报到 addUserMortgageScan
  for (const r of results) {
    if (r.transactions.length === 0) {
      logger.info(`[${r.network}] 无转账，跳过上报`);
      continue;
    }
    const report = await mortgageScanApiService.addUserMortgageScanBatch(r.transactions);
    logger.info(`[${r.network}] addUserMortgageScan 上报`, report);
  }

  logger.info('========== 测试网扫链与上报结束 ==========');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
