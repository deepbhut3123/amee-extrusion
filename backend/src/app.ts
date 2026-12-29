import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { accessRouter } from './routes/access.js';
import { rolesRouter } from './routes/roles.js';
import { usersRouter } from './routes/users.js';
import { inventoryRouter } from './routes/inventory.js';
import { productsRouter } from './routes/products.js';
import { customersRouter } from './routes/customers.js';
import { workOrdersRouter } from './routes/workOrders.js';

export const app = express();
app.use(cors({ origin: env.webOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use((request, response, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.origin && request.headers.origin !== env.webOrigin) {
    response.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  next();
});

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});
app.use('/api/auth', authRouter);
app.use('/api/access', accessRouter);
app.use('/api/users', usersRouter);
app.use('/api/roles', rolesRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/products', productsRouter);
app.use('/api/customers', customersRouter);
app.use('/api/work-orders', workOrdersRouter);

app.use((_request, response) => {
  response.status(404).json({ error: 'Route not found' });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: 'Internal server error' });
};
app.use(errorHandler);
