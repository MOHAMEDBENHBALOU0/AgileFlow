require('dotenv').config();

const app = require('./src/app');
const { env } = require('./src/config/env');

const server = app.listen(env.port, () => {
  console.log(`AgileFlow backend listening on port ${env.port}`);
});

function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
