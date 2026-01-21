/**
 * 扫链并上报：按当前 ENV_FILE 配置扫 BSC，将结果上报 addUserMortgageScan
 * - mainnet: npm run scan:mainnet（ENV_FILE=.env.mainnet）
 * - testnet: npm run scan:testnet（ENV_FILE=.env.testnet）
 */

async function main() {
  const { config } = await import('../config');
  const { logger } = await import('../utils/logger');
  const { scannerService } = await import('../services/scanner.service');
  const { mortgageScanApiService } = await import('../services/mortgage-scan-api.service');

  logger.info('========== 扫链并上报（当前配置）==========');
  logger.info('API_BASE_URL=' + config.api.baseUrl);
  logger.info('BSC_RPC_URL=' + config.networks.bsc.rpcUrl);
  logger.info('BYBIT_FINANCE_ADDRESS=' + config.bybit.financeAddress);
  logger.info('OC_SERVICE_ADDRESS=' + config.oc.serviceAddress);
  logger.info('扫描网络=' + config.scan.networks.join(', '));

  const results = await scannerService.scanAll();
  const total = results.reduce((s, r) => s + r.transactions.length, 0);
  logger.info('扫链完成', {
    networks: results.length,
    totalTransfers: total,
    detail: results.map((r) => ({ network: r.network, count: r.transactions.length })),
  });

  for (const r of results) {
    if (r.transactions.length === 0) {
      logger.info(`[${r.network}] 无转账，跳过上报`);
      continue;
    }
    const report = await mortgageScanApiService.addUserMortgageScanBatch(r.transactions);
    logger.info(`[${r.network}] addUserMortgageScan 上报`, report);
  }

  logger.info('========== 扫链与上报结束 ==========');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
