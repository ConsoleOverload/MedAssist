import mongoose from 'mongoose';
import { ENV } from './env.js';
import { logger } from '../utils/logger.js';

// An index that fails to build (usually because of old duplicate rows) silently disables a
// safety guarantee such as double-booking prevention, so say so loudly.
const reportIndexFailures = () =>
  Promise.all(
    Object.values(mongoose.models).map((model) =>
      model.init().catch((error) =>
        logger.error(
          `Index build failed for ${model.modelName} (code ${error.code}). Run "npm run db:check" to find the conflicting records.`
        )
      )
    )
  );

export const connectDB = async (uri = ENV.MONGO_URI) => {
  const conn = await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 20, // the default of 100 costs memory that one clinic never needs
    minPoolSize: 2,
  });
  logger.info(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  await reportIndexFailures();
  return conn;
};

export const closeDB = () => mongoose.connection.close();
