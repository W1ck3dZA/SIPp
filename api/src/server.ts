import { buildApp } from './app.js';
import { loadConfig } from './config/index.js';

const config = loadConfig();
const app = await buildApp(config);

const stop = async () => {
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);

app.listen({ host: config.host, port: config.port }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
