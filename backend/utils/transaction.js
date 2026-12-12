import mongoose from 'mongoose';

/**
 * Executes a callback inside a MongoDB ACID transaction when the connected
 * server supports transactions (replica set / MongoDB Atlas / mongos).
 * Falls back gracefully to non-transactional execution on standalone dev instances.
 */
export const runWithTransactionIfSupported = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const isUnsupportedStandalone =
      error?.code === 20 ||
      error?.codeName === 'IllegalOperation' ||
      /Transaction numbers are only allowed on a replica set/i.test(error?.message || '') ||
      /does not support retryable writes/i.test(error?.message || '');

    if (isUnsupportedStandalone) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};
