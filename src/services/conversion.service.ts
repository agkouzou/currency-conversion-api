import { ExchangeRateService } from './exchange.rate.service.js';
import { ConversionResult } from '../types/exchange.rate.types.js';
import { logger } from '../utils/logger.js';

export class ConversionService {
  private exchangeRateService = new ExchangeRateService();

  async executeConversion(
    base: string,
    target: string,
    amount: number
  ): Promise<ConversionResult> {
    
    logger.info(`Processing conversion: ${amount} ${base} -> ${target}`);

    const rateData = await this.exchangeRateService.getLatestRates(base.toUpperCase());

    const targetKey = target.toUpperCase();
    const rate = rateData.conversion_rates[targetKey];

    if (!rate) {
      logger.error(`Conversion failed: Target currency ${targetKey} not found.`);
      throw new Error(`Invalid target currency: ${targetKey}`);
    }

    const convertedAmount = amount * rate;

    return {
      base: base.toUpperCase(),
      target: targetKey,
      originalAmount: amount,
      convertedAmount: Number(convertedAmount.toFixed(2)),
      rate: rate
    };
  }
}
