import { Request, Response } from 'express';
import { ConversionService, InvalidCurrencyError, ConversionRangeError } from '../services/conversion.service.js';
import { UpstreamApiError } from '../services/exchange.rate.service.js';
import { logger } from '../utils/logger.js';

const conversionService = new ConversionService();

function isNonEmptyScalarString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

export const convertCurrency = async (req: Request, res: Response) => {
    try {
        const { base, target, amount } = req.query;

        // Each parameter must be a single, non-whitespace-only string before any further
        // processing - express/qs can also hand back an array (repeated query keys) or a
        // nested object, neither of which is a valid scalar input here.
        if (!isNonEmptyScalarString(base) || !isNonEmptyScalarString(target) || !isNonEmptyScalarString(amount)) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        const numericAmount = Number(amount);

        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ error: 'Amount must be a positive number' });
        }

        // Logged only after validation, and only the validated numeric amount - not the raw
        // client-supplied currency strings (see exchange.rate.service.ts/conversion.service.ts
        // for the same policy on their own logging paths).
        logger.info('Conversion request received', { amount: numericAmount });

        const result = await conversionService.executeConversion(base, target, numericAmount);

        res.json(result);
    } catch (error: any) {
        if (error instanceof InvalidCurrencyError) {
            logger.error('Conversion failed: invalid target currency');
            return res.status(400).json({ error: error.message });
        }

        if (error instanceof ConversionRangeError) {
            logger.error('Conversion failed: result outside the supported numeric range');
            return res.status(400).json({ error: error.message });
        }

        if (error instanceof UpstreamApiError) {
            logger.error('Conversion failed: upstream exchange-rate API error');
            return res.status(502).json({ error: 'Currency conversion service is currently unavailable. Please try again later.' });
        }

        logger.error('Conversion failed: unexpected internal error', error.message);
        res.status(500).json({ error: 'An unexpected error occurred. Please try again later.' });
    }
};
