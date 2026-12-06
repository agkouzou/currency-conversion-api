/**
 * The upstream exchange-rate API's successful-response shape. `getLatestRates()` only ever
 * resolves with this shape - an error-result response (see `ExchangeRateErrorResponse` below)
 * causes it to throw instead, so this is also the type `ConversionService` can rely on.
 */
export interface ExchangeRateSuccessResponse {
    result: 'success';
    base_code: string;
    conversion_rates: {
        [key: string]: number;
    };
}

/** The upstream API's error-result envelope - no rate data, by design. */
export interface ExchangeRateErrorResponse {
    result: 'error';
}

/** The full set of result shapes the upstream API can actually return. */
export type ExchangeRateApiResult = ExchangeRateSuccessResponse | ExchangeRateErrorResponse;

/** `getLatestRates()`'s resolved value - always the success shape; kept as the existing name consumers import. */
export type ExchangeRateResponse = ExchangeRateSuccessResponse;

export interface ConversionResult {
    base: string;
    target: string;
    originalAmount: number;
    convertedAmount: number;
    rate: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Runtime type guard for the upstream API's error-result envelope. */
export function isExchangeRateErrorResponse(data: unknown): data is ExchangeRateErrorResponse {
    return isPlainObject(data) && data.result === 'error';
}

/**
 * Runtime type guard for the upstream API's successful-response shape.
 *
 * Rejects non-objects and arrays (both as the envelope and as `conversion_rates`), any
 * `result` other than exactly `'success'`, a missing/non-string `base_code`, a missing
 * `conversion_rates` map, and any rate value that could not be used safely in a calculation
 * (non-numeric, non-finite, or non-positive). Absence of a *specific* target currency in
 * `conversion_rates` is intentionally not checked here - that is a valid upstream response
 * (handled downstream as an invalid-target-currency case), not a malformed one.
 */
export function isExchangeRateSuccessResponse(data: unknown): data is ExchangeRateSuccessResponse {
    if (!isPlainObject(data)) {
        return false;
    }

    if (data.result !== 'success') {
        return false;
    }

    if (typeof data.base_code !== 'string') {
        return false;
    }

    if (!isPlainObject(data.conversion_rates)) {
        return false;
    }

    return Object.values(data.conversion_rates).every(
        (value) => typeof value === 'number' && Number.isFinite(value) && value > 0
    );
}
