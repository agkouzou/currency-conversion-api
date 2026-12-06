import { describe, it, expect, afterEach, jest } from '@jest/globals';
import { ConversionService, InvalidCurrencyError, ConversionRangeError } from '../src/services/conversion.service.js';
import { ExchangeRateService } from '../src/services/exchange.rate.service.js';

describe('ConversionService.executeConversion', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns a converted amount for a supported target currency', async () => {
    jest.spyOn(ExchangeRateService.prototype, 'getLatestRates').mockResolvedValue({
      result: 'success',
      base_code: 'USD',
      conversion_rates: { EUR: 0.85 }
    });

    const service = new ConversionService();
    const result = await service.executeConversion('usd', 'eur', 100);

    expect(result).toEqual({
      base: 'USD',
      target: 'EUR',
      originalAmount: 100,
      convertedAmount: 85,
      rate: 0.85
    });
  });

  it('throws InvalidCurrencyError for an unsupported target currency', async () => {
    jest.spyOn(ExchangeRateService.prototype, 'getLatestRates').mockResolvedValue({
      result: 'success',
      base_code: 'USD',
      conversion_rates: { EUR: 0.85 }
    });

    const service = new ConversionService();

    await expect(service.executeConversion('usd', 'xyz', 100)).rejects.toThrow(InvalidCurrencyError);
  });

  it('propagates an external API failure without swallowing it', async () => {
    jest.spyOn(ExchangeRateService.prototype, 'getLatestRates').mockRejectedValue(
      new Error('External API responded with status: 503')
    );

    const service = new ConversionService();

    await expect(service.executeConversion('usd', 'eur', 100)).rejects.toThrow(
      'External API responded with status: 503'
    );
  });

  it('only accepts a target currency actually present as an own property of conversion_rates (not one merely inherited via the prototype chain)', async () => {
    const ratesWithOnlyAnInheritedProperty = Object.create({ INHERITED: 2 });
    jest.spyOn(ExchangeRateService.prototype, 'getLatestRates').mockResolvedValue({
      result: 'success',
      base_code: 'USD',
      conversion_rates: ratesWithOnlyAnInheritedProperty
    });

    const service = new ConversionService();

    await expect(service.executeConversion('usd', 'inherited', 100)).rejects.toThrow(InvalidCurrencyError);
  });

  it('rejects a conversion whose result is not finite, with a dedicated ConversionRangeError, distinct from InvalidCurrencyError', async () => {
    jest.spyOn(ExchangeRateService.prototype, 'getLatestRates').mockResolvedValue({
      result: 'success',
      base_code: 'USD',
      conversion_rates: { EUR: 2 }
    });

    const service = new ConversionService();
    const rejection = service.executeConversion('usd', 'eur', 1e308);

    await expect(rejection).rejects.toBeInstanceOf(ConversionRangeError);
    await expect(rejection).rejects.toThrow('The requested conversion exceeds the supported numeric range.');
    // Ordinary successful conversions remain unchanged - already covered by the first test
    // in this file ("returns a converted amount for a supported target currency"), not
    // duplicated here.
  });
});
