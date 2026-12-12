import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async (uriOverride) => {
  const targetUri = uriOverride || env.mongoUri;
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (env.nodeEnv !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  }
  return conn.connection;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
