import { Request, Response } from 'express';
import { ConversionService } from '../services/conversion.service.js';
import { logger } from '../utils/logger.js';

const conversionService = new ConversionService();

export const convertCurrency = async (req: Request, res: Response) => {
    try {
        const { base, target, amount } = req.query;
        const numericAmount = Number(amount);
        
        logger.info(`Conversion request received: ${amount} ${base} to ${target}`);

        if (!base || !target || !amount) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        if (isNaN(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ error: 'Amount must be a positive number' });
        }
        
        const result = await conversionService.executeConversion(
            base as string,
            target as string,
            numericAmount
        );

        res.json(result);
    } catch (error: any) {
        logger.error('Conversion failed', error.message);
        res.status(500).json({ error: error.message });
    }
};
