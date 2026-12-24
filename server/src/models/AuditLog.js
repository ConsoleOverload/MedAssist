import mongoose from 'mongoose';
import { AUDIT_OUTCOMES } from '../constants/domain.js';
import { appendOnly } from './appendOnly.js';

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

auditLogSchema.plugin(appendOnly);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
