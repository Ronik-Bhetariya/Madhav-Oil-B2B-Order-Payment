import { Counter } from '../models/Counter.js';

export const getNextSequence = async (prefix, session = null) => {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;

  const options = {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  };
  if (session) {
    options.session = session;
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    options
  );

  const padded = String(counter.seq).padStart(4, '0');
  return `${prefix}-${year}-${padded}`;
};
