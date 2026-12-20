const env = require('./config/env');
const { connectDb } = require('./config/db');
const app = require('./app');

(async () => {
  await connectDb();
  console.log('MongoDB connected');
  app.listen(env.port, () => console.log(`API listening on :${env.port} (${env.nodeEnv})`));
})().catch((e) => { console.error('Failed to start:', e.message); process.exit(1); });
