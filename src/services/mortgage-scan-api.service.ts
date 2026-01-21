import axios from 'axios';
import { config } from '../config';
import { TransferDirection, TransferRecord, WhitelistItem } from '../types';
import { logger } from '../utils/logger';

/**
 * 抵押扫链 API 的 type 与 TransferDirection 映射
 * 12: 1→2  OC 钱包 -> Bybit 钱包 (OC_TO_BYBIT)
 * 21: 2→1  Bybit 钱包 -> OC 钱包 (BYBIT_TO_OC)
 * 23: 2→3  Bybit 钱包 -> Bybit 抵押钱包 (BYBIT_TO_STAKE)
 * 32: 3→2  Bybit 抵押钱包 -> Bybit 钱包 (STAKE_TO_BYBIT)
 * 34: 3→4  Bybit 抵押钱包 -> Bybit 财务钱包 (STAKE_TO_FINANCE)
 * 35: 2→OC  Bybit 财务钱包 -> OC 服务钱包 (FINANCE_TO_OC_SERVICE)，公共地址间
 * 40: 赎回请求（向合约赎回、生成 Bybit 结算单，当前未在 TransferDirection 中）
 */
const DIRECTION_TO_TYPE: Partial<Record<TransferDirection, number>> = {
  OC_TO_BYBIT: 12,
  BYBIT_TO_OC: 21,
  BYBIT_TO_STAKE: 23,
  STAKE_TO_BYBIT: 32,
  STAKE_TO_FINANCE: 34,
  FINANCE_TO_OC_SERVICE: 40,
};

export interface AddUserMortgageScanBody {
  from: string;
  to: string;
  type: number;
  amount: number;
  tokenName: string;
  txHash: string;
  txTime: number;
  tokenAddress: string;
  network: 'BSC' | 'SOL';
  whitelistItem?: WhitelistItem;
  direction: TransferDirection;
}

/**
 * 抵押扫链上报服务
 * 负责将扫链结果上报至 POST /api/wallet/v1/addUserMortgageScan
 */
export class MortgageScanApiService {
  private apiToken: string;

  constructor() {
    this.apiToken = config.api.token;
  }

  /**
   * 将 TransferDirection 转为接口 type，UNKNOWN 返回 null（不上报）
   */
  directionToType(direction: TransferDirection): number | null {
    return DIRECTION_TO_TYPE[direction] ?? null;
  }

  /**
   * 将 TransferRecord 转为 addUserMortgageScan 的 body
   * 若 direction 为 UNKNOWN 或无法映射，返回 null
   */
  buildBody(record: TransferRecord): AddUserMortgageScanBody | null {
    const type = this.directionToType(record.direction);
    if (type === null) {
      return null;
    }

    // amount 为链上 formatUnits 后的人类可读数值；若接口要求 wei/最小单位，需改为传链上原始值
    const amount = parseFloat(record.amount);
    if (Number.isNaN(amount)) {
      logger.warn('扫链记录 amount 无法解析为数字，跳过上报', {
        txHash: record.txHash,
        amount: record.amount,
      });
      return null;
    }

    return {
      from: record.from,
      to: record.to,
      type,
      amount,
      tokenName: record.whitelistItem?.tokenName || 'UNKNOWN',
      txHash: record.txHash,
      txTime: record.blockTime,
      tokenAddress: record.tokenAddress || '',
      network: record.network,
      whitelistItem: record.whitelistItem,
      direction: record.direction,
    };
  }

  /**
   * 单条扫链记录上报
   */
  async addUserMortgageScan(record: TransferRecord): Promise<boolean> {
    const body = this.buildBody(record);
    if (!body) {
      return false;
    }

    const url = `${config.api.baseUrl.replace(/\/$/, '')}/api/wallet/v1/addUserMortgageScan`;

    try {
      const res = await axios.post(url, body, {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          apiToken: this.apiToken,
        },
      });

      if (res.status >= 200 && res.status < 300) {
        logger.debug('addUserMortgageScan 成功', {
          txHash: record.txHash,
          type: body.type,
        });
        return true;
      }

      logger.warn('addUserMortgageScan 非 2xx', {
        txHash: record.txHash,
        status: res.status,
        data: res.data,
      });
      return false;
    } catch (e: any) {
      logger.error('addUserMortgageScan 请求失败', {
        txHash: record.txHash,
        error: e?.message || String(e),
      });
      return false;
    }
  }

  /**
   * 批量上报扫链记录（顺序请求，失败不影响后续）
   */
  async addUserMortgageScanBatch(records: TransferRecord[]): Promise<{ ok: number; skip: number; fail: number }> {
    let ok = 0;
    let skip = 0;
    let fail = 0;

    for (const r of records) {
      const body = this.buildBody(r);
      if (!body) {
        skip += 1;
        continue;
      }

      const success = await this.addUserMortgageScan(r);
      if (success) {
        ok += 1;
      } else {
        fail += 1;
      }
    }

    return { ok, skip, fail };
  }
}

export const mortgageScanApiService = new MortgageScanApiService();
