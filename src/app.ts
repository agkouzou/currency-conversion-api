import express, { Application } from 'express';
import { requestLogger } from './middleware/request.logger.js';
import conversionRoutes from './routes/conversion.routes.js';

const app: Application = express();

app.use(express.json());
app.use(requestLogger);
app.use('/', conversionRoutes);

export default app;
