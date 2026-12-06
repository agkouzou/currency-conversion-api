import { describe, it, expect, afterEach, jest } from '@jest/globals';
import type { Request, Response } from 'express';
import { convertCurrency } from '../src/controllers/conversion.controller.js';
import { ConversionService, InvalidCurrencyError, ConversionRangeError } from '../src/services/conversion.service.js';
import { UpstreamApiError } from '../src/services/exchange.rate.service.js';

function mockResponse() {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
}

describe('convertCurrency controller', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns 400 when a required parameter is missing', async () => {
    const req = { query: { base: 'USD', target: 'EUR' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing required parameters' });
  });

  it('returns 400 when the amount is not a positive number', async () => {
    const req = { query: { base: 'USD', target: 'EUR', amount: '-5' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Amount must be a positive number' });
  });

  it('returns 400 without invoking the conversion service when a parameter is a non-scalar value (e.g. a repeated query key)', async () => {
    const executeConversionSpy = jest.spyOn(ConversionService.prototype, 'executeConversion');
    const req = { query: { base: ['USD', 'EUR'], target: 'EUR', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing required parameters' });
    expect(executeConversionSpy).not.toHaveBeenCalled();
  });

  it('returns 400 without invoking the conversion service for a whitespace-only parameter', async () => {
    const executeConversionSpy = jest.spyOn(ConversionService.prototype, 'executeConversion');
    const req = { query: { base: '   ', target: 'EUR', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Missing required parameters' });
    expect(executeConversionSpy).not.toHaveBeenCalled();
  });

  it.each([['Infinity'], ['1e309'], ['NaN']])(
    'returns 400 without invoking the conversion service for a non-finite amount (%s)',
    async (amount) => {
      const executeConversionSpy = jest.spyOn(ConversionService.prototype, 'executeConversion');
      const req = { query: { base: 'USD', target: 'EUR', amount } } as unknown as Request;
      const res = mockResponse();

      await convertCurrency(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Amount must be a positive number' });
      expect(executeConversionSpy).not.toHaveBeenCalled();
    }
  );

  it('returns 400 with the specific message for an invalid target currency', async () => {
    jest.spyOn(ConversionService.prototype, 'executeConversion').mockRejectedValue(
      new InvalidCurrencyError('Invalid target currency: XYZ')
    );
    const req = { query: { base: 'USD', target: 'XYZ', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid target currency: XYZ' });
  });

  it('returns 400 with the safe range-exceeded message when the conversion service reports a ConversionRangeError', async () => {
    jest.spyOn(ConversionService.prototype, 'executeConversion').mockRejectedValue(
      new ConversionRangeError('The requested conversion exceeds the supported numeric range.')
    );
    const req = { query: { base: 'USD', target: 'EUR', amount: '1e308' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'The requested conversion exceeds the supported numeric range.'
    });
  });

  it('returns a generic 502 message, without internal detail, on an upstream API failure', async () => {
    jest.spyOn(ConversionService.prototype, 'executeConversion').mockRejectedValue(
      new UpstreamApiError('External API responded with status: 503')
    );
    const req = { query: { base: 'USD', target: 'EUR', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Currency conversion service is currently unavailable. Please try again later.'
    });
  });

  it('returns a generic 500 message, without internal detail, on an unexpected internal failure', async () => {
    jest.spyOn(ConversionService.prototype, 'executeConversion').mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'EUR')")
    );
    const req = { query: { base: 'USD', target: 'EUR', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: 'An unexpected error occurred. Please try again later.'
    });
  });

  it('returns the converted amount and 200 on a successful conversion', async () => {
    const conversionResult = {
      base: 'USD',
      target: 'EUR',
      originalAmount: 100,
      convertedAmount: 85,
      rate: 0.85
    };
    jest.spyOn(ConversionService.prototype, 'executeConversion').mockResolvedValue(conversionResult);
    const req = { query: { base: 'USD', target: 'EUR', amount: '100' } } as unknown as Request;
    const res = mockResponse();

    await convertCurrency(req, res);

    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(conversionResult);
  });
});
