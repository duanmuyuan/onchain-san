import dotenv from 'dotenv';

// 两套环境：ENV_FILE=.env.mainnet | .env.testnet，不设则用 .env
dotenv.config({ path: process.env.ENV_FILE || '.env' });

export interface Config {
  api: {
    baseUrl: string;
    token: string;
  };
  bybit: {
    financeAddress: string;
  };
  /** OC 服务钱包地址（公共，与 Bybit 财务同级）；财务→该地址 判为 FINANCE_TO_OC_SERVICE */
  oc: {
    serviceAddress: string;
  };
  networks: {
    bsc: {
      rpcUrl: string;
      rpcUrlBackup: string;
      blockConfirmations: number;
    };
    sol: {
      rpcUrl: string;
      rpcUrlBackup: string;
      blockConfirmations: number;
    };
  };
  scan: {
    networks: string[];
    priority: string[];
    intervalMinutes: number;
    blockRange: number;
    mode: 'all' | 'transfers'; // 扫描模式：all=扫描所有区块，transfers=只扫描转账事件（更快）
  };
  cron: {
    schedule: string;
  };
  log: {
    level: string;
    dir: string;
    retentionDays: number; // 日志保留天数
  };
  data: {
    dir: string;
    retentionDays: number; // 数据保留天数
  };
}

export const config: Config = {
  api: {
    baseUrl: process.env.API_BASE_URL || 'https://onchaindao.finance',
    token: process.env.API_TOKEN || 'b_9C%^dijD@w9X0fsRK@MGGLgjE^rkuv',
  },
  bybit: {
    financeAddress: process.env.BYBIT_FINANCE_ADDRESS || '0x0000000000000000000000000000000000000000',
  },
  oc: {
    serviceAddress: process.env.OC_SERVICE_ADDRESS || '0x0000000000000000000000000000000000000000',
  },
  networks: {
    bsc: {
      rpcUrl: process.env.BSC_RPC_URL || 'https://bsc-dataseed1.binance.org',
      rpcUrlBackup: process.env.BSC_RPC_URL_BACKUP || 'https://bsc-dataseed.bnbchain.org',
      blockConfirmations: parseInt(process.env.BSC_BLOCK_CONFIRMATIONS || '12', 10),
    },
    sol: {
      rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
      rpcUrlBackup: process.env.SOLANA_RPC_URL_BACKUP || 'https://solana-api.projectserum.com',
      blockConfirmations: parseInt(process.env.SOL_BLOCK_CONFIRMATIONS || '32', 10),
    },
  },
  scan: {
    // 默认只扫描 BSC，如需开启 Solana，请在 .env 中修改 SCAN_NETWORKS/SCAN_PRIORITY
    networks: (process.env.SCAN_NETWORKS || 'BSC').split(',').map(n => n.trim()),
    priority: (process.env.SCAN_PRIORITY || 'BSC').split(',').map(n => n.trim()),
    intervalMinutes: parseInt(process.env.SCAN_INTERVAL_MINUTES || '60', 10),
    blockRange: parseInt(process.env.SCAN_BLOCK_RANGE || '1000', 10),
    mode: (process.env.SCAN_MODE || 'transfers') as 'all' | 'transfers',
  },
  cron: {
    schedule: process.env.CRON_SCHEDULE || '0 0 * * *',
  },
  log: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || './logs',
    retentionDays: parseInt(process.env.LOG_RETENTION_DAYS || '7', 10),
  },
  data: {
    dir: process.env.DATA_DIR || './data',
    retentionDays: parseInt(process.env.DATA_RETENTION_DAYS || '7', 10),
  },
};
