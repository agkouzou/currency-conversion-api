import express, { Application } from 'express';
import { requestLogger } from './middleware/request.logger';
import conversionRoutes from './routes/conversion.routes';

const app: Application = express();

app.use(express.json());
app.use(requestLogger);
app.use('/', conversionRoutes);

export default app;
