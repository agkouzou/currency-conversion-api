import { describe, it, expect, afterEach, jest } from '@jest/globals';
import { ExchangeRateService, UpstreamApiError } from '../src/services/exchange.rate.service.js';
import { logger } from '../src/utils/logger.js';

describe('ExchangeRateService.getLatestRates', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns parsed rate data on a successful response', async () => {
    const mockData = { result: 'success', base_code: 'USD', conversion_rates: { EUR: 0.85 } };
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => mockData
    } as unknown as Response);

    const service = new ExchangeRateService();
    const result = await service.getLatestRates('USD');

    expect(result).toEqual(mockData);
  });

  it('returns successfully when the response omits a specific currency (absence of one currency is not malformed)', async () => {
    const mockData = { result: 'success', base_code: 'USD', conversion_rates: { EUR: 0.85 } };
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => mockData
    } as unknown as Response);

    const service = new ExchangeRateService();
    const result = await service.getLatestRates('USD');

    expect(result).toEqual(mockData);
    expect(result.conversion_rates.JPY).toBeUndefined();
  });

  it('throws UpstreamApiError when the external API responds with a non-ok HTTP status', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({})
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow('External API responded with status: 503');
  });

  it('throws UpstreamApiError when the external API itself reports an error result', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'error' })
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow(
      'External API returned an error. Check your API key or Currency Code.'
    );
  });

  it('throws UpstreamApiError when the external API reports an unrecognized result value', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'unexpected', base_code: 'USD', conversion_rates: { EUR: 0.85 } })
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow('External API returned a malformed response.');
  });

  it('throws UpstreamApiError when conversion_rates is an array rather than a map, even with valid numeric values', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'success', base_code: 'USD', conversion_rates: [0.85, 1.1] })
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow('External API returned a malformed response.');
  });

  it('throws UpstreamApiError when the response reports rates for a different base currency than requested', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'success', base_code: 'GBP', conversion_rates: { EUR: 1.15 } })
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow(
      'External API returned exchange rates for an unexpected base currency.'
    );
  });

  it('throws UpstreamApiError when the fetch request itself fails (network/connectivity failure)', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow('Failed to reach the external exchange-rate API.');
  });

  it('throws UpstreamApiError when the upstream response body is not valid JSON', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      }
    } as unknown as Response);

    const service = new ExchangeRateService();
    const rejection = service.getLatestRates('USD');

    await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
    await expect(rejection).rejects.toThrow('External API returned an invalid response.');
  });

  it('does not expose the configured API key through logging or the thrown error message on a network failure', async () => {
    // Deliberately fictitious credential used to verify API key non-disclosure.
    const fictitiousApiKey = 'FICTITIOUS-TEST-API-KEY-12345'; // gitleaks:allow
    const expectedSafeMessage = 'Failed to reach the external exchange-rate API.';
    const originalApiKey = process.env.EXCHANGE_API_KEY;
    process.env.EXCHANGE_API_KEY = fictitiousApiKey;

    const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError(
        `fetch failed: unable to reach https://v6.exchangerate-api.com/v6/${fictitiousApiKey}/latest/USD`
      )
    );

    try {
      const service = new ExchangeRateService();
      const rejection = service.getLatestRates('USD');

      let caughtError: unknown;
      try {
        await rejection;
      } catch (err) {
        caughtError = err;
      }

      expect(caughtError).toBeInstanceOf(UpstreamApiError);
      const message = (caughtError as Error).message;
      expect(message).toBe(expectedSafeMessage);
      expect(message).not.toContain(fictitiousApiKey);

      const loggedOutput = errorSpy.mock.calls.map((call) => JSON.stringify(call)).join('\n');
      expect(loggedOutput).not.toContain(fictitiousApiKey);
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to reach the external exchange-rate API (network/connectivity failure)'
      );
    } finally {
      if (originalApiKey === undefined) {
        delete process.env.EXCHANGE_API_KEY;
      } else {
        process.env.EXCHANGE_API_KEY = originalApiKey;
      }
    }
  });

  describe('malformed successful-response payloads', () => {
    const malformedPayloads: Array<[string, unknown]> = [
      ['a null response body', null],
      ['a non-object response body', 'not an object'],
      ['an array response body', ['success']],
      ['a response missing conversion_rates', { result: 'success', base_code: 'USD' }],
      ['a non-numeric rate value', { result: 'success', base_code: 'USD', conversion_rates: { EUR: '0.85' } }],
      ['a non-finite rate value', { result: 'success', base_code: 'USD', conversion_rates: { EUR: Infinity } }],
      ['a negative rate value', { result: 'success', base_code: 'USD', conversion_rates: { EUR: -0.85 } }]
    ];

    it.each(malformedPayloads)('classifies %s as an upstream failure', async (_label, payload) => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => payload
      } as unknown as Response);

      const service = new ExchangeRateService();
      const rejection = service.getLatestRates('USD');

      await expect(rejection).rejects.toBeInstanceOf(UpstreamApiError);
      await expect(rejection).rejects.toThrow('External API returned a malformed response.');
    });
  });
});
