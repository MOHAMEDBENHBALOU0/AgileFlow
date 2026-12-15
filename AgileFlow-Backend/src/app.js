const express = require('express');
const cors = require('cors');
const { env } = require('./config/env');
const createRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

function createApp(options = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((item) => item.trim()) }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createRoutes(options));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const app = createApp();

module.exports = app;
module.exports.createApp = createApp;
