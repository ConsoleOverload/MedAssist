import mongoose from 'mongoose';

// Backs services/sequenceService.js: one document per number series, incremented atomically.
const counterSchema = new mongoose.Schema({
  _id: { type: String },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);
