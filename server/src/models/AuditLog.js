import mongoose from 'mongoose';
import { AUDIT_OUTCOMES } from '../constants/index.js';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    action: { type: String, required: true }, // e.g. "AUTH_LOGIN_SUCCESS", "LAB_RESULTS_VERIFIED"
    resourceType: { type: String, required: true }, // e.g. "Patient", "LaboratoryOrder"
    resourceId: { type: String },
    outcome: { type: String, enum: AUDIT_OUTCOMES, default: 'success' },
    details: { type: mongoose.Schema.Types.Mixed, default: {} }, // identifiers only, no PHI
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ outcome: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

// Append-only: entries can be created and read, never changed or removed.
const refuse = () => {
  throw new Error('Audit log entries are append-only and cannot be changed or deleted.');
};

auditLogSchema.pre(
  [
    'updateOne',
    'updateMany',
    'replaceOne',
    'findOneAndUpdate',
    'findOneAndReplace',
    'findOneAndDelete',
    'deleteOne',
    'deleteMany',
  ],
  { query: true, document: true },
  refuse
);
auditLogSchema.pre('save', function guardExisting() {
  if (!this.isNew) refuse();
});
auditLogSchema.statics.bulkWrite = async () => refuse();
auditLogSchema.statics.bulkSave = async () => refuse();

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
