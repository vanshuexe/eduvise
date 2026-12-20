'use strict';

const app = require('./src/app');
const config = require('./src/config');
const { close } = require('./src/db');

const server = app.listen(config.port, () => {
  console.log(`Eduvise Global is running at http://localhost:${config.port}`);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received, shutting down...`);

  server.close(() => {
    try {
      close();
    } catch (error) {
      console.error('[shutdown] Database close failed:', error.message);
    }
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = server;
