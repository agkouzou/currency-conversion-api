import {
  ExchangeRateResponse,
  isExchangeRateErrorResponse,
  isExchangeRateSuccessResponse
} from '../types/exchange.rate.types.js';
import { logger } from '../utils/logger.js';

export class UpstreamApiError extends Error {}

export class ExchangeRateService {
  private readonly apiKey = process.env.EXCHANGE_API_KEY;
  private readonly baseUrl = process.env.EXCHANGE_API_URL;

  async getLatestRates(baseCurrency: string): Promise<ExchangeRateResponse> {

    const normalizedBase = baseCurrency.toUpperCase();
    const url = `${this.baseUrl}${this.apiKey}/latest/${normalizedBase}`;

    // Fixed diagnostic message only - the requested base currency is client-supplied and is
    // not logged raw (see conversion.controller.ts/conversion.service.ts for the same policy).
    logger.info('Fetching live rates from external API');

    // Exception-handling boundaries are deliberately narrow and scoped to each step below,
    // rather than one catch-all around the whole method - that would risk normalizing an
    // unrelated internal bug into UpstreamApiError. Each catch here covers exactly one kind
    // of genuine upstream failure (network/connectivity, invalid JSON); non-ok status and
    // malformed/error payloads are detected explicitly and thrown directly. Anything else
    // propagates unchanged and is classified by the caller as an unexpected internal error.

    let response: Response;
    try {
      response = await fetch(url);
    } catch {
      // The raw error is never logged or rethrown here: the request URL embeds `apiKey`,
      // and a network-layer error can echo the failing URL back in its own message, so the
      // simplest reliable protection is to never surface that message at all - rather than
      // attempt to redact it.
      logger.error('Failed to reach the external exchange-rate API (network/connectivity failure)');
      throw new UpstreamApiError('Failed to reach the external exchange-rate API.');
    }

    if (!response.ok) {
      throw new UpstreamApiError(`External API responded with status: ${response.status}`);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      logger.error('External API returned a response body that could not be parsed as JSON');
      throw new UpstreamApiError('External API returned an invalid response.');
    }

    if (isExchangeRateErrorResponse(data)) {
      throw new UpstreamApiError('External API returned an error. Check your API key or Currency Code.');
    }

    if (!isExchangeRateSuccessResponse(data)) {
      logger.error('External API returned a malformed response payload');
      throw new UpstreamApiError('External API returned a malformed response.');
    }

    if (data.base_code.toUpperCase() !== normalizedBase) {
      // Fixed diagnostic message only - both the requested and returned base currency are
      // client/upstream-supplied strings and are not logged raw.
      logger.error('External API returned exchange rates for an unexpected base currency');
      throw new UpstreamApiError('External API returned exchange rates for an unexpected base currency.');
    }

    return data;
  }
}
