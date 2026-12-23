import mongoose from 'mongoose';

// Remembers that something was already said or settled. The _id describes what, for example
// "critical:<order>:1", so creating the same reminder twice fails and nobody is told twice.
const reminderSchema = new mongoose.Schema(
  {
    _id: { type: String },
    settledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reason: { type: String },
    expiresAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

reminderSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Reminder = mongoose.model('Reminder', reminderSchema);
