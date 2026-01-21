import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { WhitelistItem, WhitelistResponse } from '../types';
import { logger } from '../utils/logger';

/**
 * 白名单服务
 * 负责从 API 获取用户白名单信息
 */
export class WhitelistService {
  private apiClient: AxiosInstance;
  private cache: Map<string, { data: WhitelistItem[]; timestamp: number }> = new Map();
  private cacheTTL = 5 * 60 * 1000; // 5 分钟缓存

  constructor() {
    this.apiClient = axios.create({
      baseURL: config.api.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        apiToken: config.api.token,
      },
    });
  }

  /**
   * 获取白名单数据
   * @param network 网络类型：BSC 或 SOL
   * @param useCache 是否使用缓存
   */
  async getWhitelist(network?: 'BSC' | 'SOL', useCache: boolean = true): Promise<WhitelistItem[]> {
    const cacheKey = network || 'ALL';

    // 检查缓存
    if (useCache) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
        logger.debug(`使用缓存的白名单数据: ${cacheKey}`, {
          count: cached.data.length,
        });
        return cached.data;
      }
    }

    try {
      logger.info(`获取白名单数据: network=${network || 'ALL'}`);

      const params: any = {};
      if (network) {
        params.network = network;
      }

      const response = await this.apiClient.get<WhitelistResponse>('/api/wallet/v1/getWhitelist', {
        params,
      });

      const cd = response.data?.code;
      const msg = (response.data as any)?.message ?? (response.data as any)?.msg ?? '';

      if (cd !== 0 && cd !== 200) {
        logger.warn('getWhitelist 接口返回非成功', {
          code: cd,
          message: msg || '(无)',
          data: response.data,
        });
        throw new Error(`API 返回错误: ${msg || '未知'} (code: ${cd})`);
      }

      const whitelist = response.data.data || [];

      // 更新缓存
      this.cache.set(cacheKey, {
        data: whitelist,
        timestamp: Date.now(),
      });

      logger.info(`成功获取白名单数据: ${whitelist.length} 条记录`, {
        network: network || 'ALL',
      });

      console.log(whitelist);
      console.log(response.data);

      return whitelist;
    } catch (error: any) {
      const res = error?.response?.data;
      logger.error('获取白名单数据失败', {
        network,
        error: error.message,
        apiCode: res?.code,
        apiMessage: res?.message ?? res?.msg,
        apiBody: res ? JSON.stringify(res).slice(0, 500) : undefined,
        stack: error.stack,
      });

      // 如果缓存存在，返回缓存数据
      const cached = this.cache.get(cacheKey);
      if (cached) {
        logger.warn('使用过期的缓存数据', { network: cacheKey });
        return cached.data;
      }

      throw error;
    }
  }

  /**
   * 根据地址查找白名单项
   * @param address 地址
   * @param network 网络类型
   */
  async findWhitelistItem(
    address: string,
    network?: 'BSC' | 'SOL'
  ): Promise<WhitelistItem | null> {
    const whitelist = await this.getWhitelist(network);
    const normalizedAddress = address.toLowerCase();

    return (
      whitelist.find(
        (item) =>
          item.userAddress.toLowerCase() === normalizedAddress ||
          item.userWhitelistAddress1.toLowerCase() === normalizedAddress ||
          item.userWhitelistAddress2.toLowerCase() === normalizedAddress
      ) || null
    );
  }

  /**
   * 判断地址是否为白名单地址
   * @param address 地址
   * @param network 网络类型
   */
  async isWhitelistedAddress(address: string, network?: 'BSC' | 'SOL'): Promise<boolean> {
    const item = await this.findWhitelistItem(address, network);
    return item !== null;
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cache.clear();
    logger.info('白名单缓存已清除');
  }
}

export const whitelistService = new WhitelistService();
