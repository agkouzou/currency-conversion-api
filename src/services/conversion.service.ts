import { ExchangeRateService } from './exchange.rate.service.js';
import { ConversionResult } from '../types/exchange.rate.types.js';
import { logger } from '../utils/logger.js';

export class InvalidCurrencyError extends Error {}
export class ConversionRangeError extends Error {}

export class ConversionService {
  private exchangeRateService = new ExchangeRateService();

  async executeConversion(
    base: string,
    target: string,
    amount: number
  ): Promise<ConversionResult> {

    // Fixed diagnostic message only - base/target are client-supplied strings and are not
    // logged raw here (see conversion.controller.ts and exchange.rate.service.ts for the
    // same policy on their own logging paths).
    logger.info('Processing conversion request', { amount });

    const rateData = await this.exchangeRateService.getLatestRates(base.toUpperCase());

    const targetKey = target.toUpperCase();

    // Explicit own-property check: accept only a currency actually present in the returned
    // mapping, rather than anything resolvable via the prototype chain (e.g. an inherited
    // property name). The upstream response validator already guarantees that every own
    // entry in conversion_rates is a finite, positive number, so no further value
    // validation is needed here.
    if (!Object.hasOwn(rateData.conversion_rates, targetKey)) {
      logger.error('Conversion failed: target currency not found in upstream response');
      throw new InvalidCurrencyError(`Invalid target currency: ${targetKey}`);
    }

    const rate = rateData.conversion_rates[targetKey];
    const convertedAmount = amount * rate;

    if (!Number.isFinite(convertedAmount)) {
      logger.error('Conversion failed: result outside the supported numeric range');
      throw new ConversionRangeError('The requested conversion exceeds the supported numeric range.');
    }

    return {
      base: base.toUpperCase(),
      target: targetKey,
      originalAmount: amount,
      convertedAmount: Number(convertedAmount.toFixed(2)),
      rate: rate
    };
  }
}
