import { Router } from 'express';
import { convertCurrency } from '../controllers/conversion.controller';

const router = Router();

router.get('/convert', convertCurrency);

export default router;
