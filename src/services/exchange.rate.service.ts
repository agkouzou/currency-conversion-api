import { ExchangeRateResponse } from '../types/exchange.rate.types.js';
import { logger } from '../utils/logger.js';

export class ExchangeRateService {
  private readonly apiKey = process.env.EXCHANGE_API_KEY;
  private readonly baseUrl = process.env.EXCHANGE_API_URL;

  async getLatestRates(baseCurrency: string): Promise<ExchangeRateResponse> {
  
    const url = `${this.baseUrl}${this.apiKey}/latest/${baseCurrency}`;

    logger.info(`Fetching live rates from external API for: ${baseCurrency}`);

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`External API responded with status: ${response.status}`);
      }

      const data = (await response.json()) as ExchangeRateResponse;

      if (data.result === 'error') {
        throw new Error('External API returned an error. Check your API key or Currency Code.');
      }

      return data;
    } catch (error: any) {
      logger.error('Failed to fetch from External API', error.message);
      throw error;
    }
  }
}
