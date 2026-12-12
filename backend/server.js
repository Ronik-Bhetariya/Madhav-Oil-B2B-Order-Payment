import app from './app.js';
import { env, validateProductionEnv } from './config/env.js';
import { connectDB } from './config/db.js';

const startServer = async () => {
  try {
    validateProductionEnv();
    await connectDB();
    app.listen(env.port, () => {
      console.log(`Madhav Oil Business Portal API running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
