import mongoose from 'mongoose';
import { appendOnly } from './appendOnly.js';

// Each seal fingerprints a run of audit entries and is linked to the seal before it, so changing
// any entry or seal later breaks the chain. See services/auditSealService.js.
const auditSealSchema = new mongoose.Schema({
  _id: { type: Number }, // 1, 2, 3...
  firstEntry: { type: mongoose.Schema.Types.ObjectId, required: true },
  lastEntry: { type: mongoose.Schema.Types.ObjectId, required: true },
  firstAt: { type: Date, required: true },
  lastAt: { type: Date, required: true },
  count: { type: Number, required: true },
  entriesHash: { type: String, required: true },
  previousSignature: { type: String, default: '' },
  signature: { type: String, required: true },
});
auditSealSchema.plugin(appendOnly);

export const AuditSeal = mongoose.model('AuditSeal', auditSealSchema);
