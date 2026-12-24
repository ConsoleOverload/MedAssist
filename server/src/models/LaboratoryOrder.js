import mongoose from 'mongoose';
import {
  LAB_CATEGORIES,
  LAB_FLAGS,
  LAB_PRIORITIES,
  LAB_STATUS,
  LAB_STATUSES,
} from '../constants/domain.js';
import { withRequestKey } from '../services/createOnce.js';

const testResultParameterSchema = new mongoose.Schema({
  parameter: { type: String, required: true }, // e.g., "Hemoglobin", "Fasting Glucose"
  value: { type: String, required: true }, // e.g., "14.2", "95"
  unit: { type: String, default: '' }, // e.g., "g/dL", "mg/dL"
  referenceRange: { type: String, default: '' }, // e.g., "13.8 - 17.2"
  flag: {
    type: String,
    enum: LAB_FLAGS,
    default: 'normal',
  },
});

const laboratoryOrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    accessionNumber: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
    },
    encounterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Encounter',
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    testName: {
      type: String,
      required: true,
    },
    testCode: {
      type: String,
      required: true, // e.g. "CBC", "LIPID", "LFT", "HbA1c"
    },
    category: {
      type: String,
      enum: LAB_CATEGORIES,
      default: 'Biochemistry',
    },
    priority: {
      type: String,
      enum: LAB_PRIORITIES,
      default: 'routine',
    },
    sampleType: {
      type: String,
      default: 'Blood (Serum)', // Blood, Urine, Swab, etc.
    },
    clinicalNotes: {
      type: String,
      default: '',
    },
    // Workflow state machine
    status: {
      type: String,
      enum: LAB_STATUSES,
      default: LAB_STATUS.ORDERED,
    },
    sampleCollectedAt: {
      type: Date,
    },
    sampleCollectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    processingStartedAt: {
      type: Date,
    },
    technicianNotes: {
      type: String,
      default: '',
    },
    // Entered Test Results
    results: [testResultParameterSchema],
    resultsEnteredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resultsEnteredAt: {
      type: Date,
    },
    // Clinical Verification (Separate step)
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    // Authorized Patient Release (Only after verification)
    releasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    releasedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

laboratoryOrderSchema.index({ status: 1, createdAt: -1 });
laboratoryOrderSchema.index({ status: 1, releasedAt: -1 });
laboratoryOrderSchema.index({ patientId: 1, status: 1, createdAt: -1 });
laboratoryOrderSchema.index({ doctorId: 1, status: 1, resultsEnteredAt: 1 });
laboratoryOrderSchema.index({ encounterId: 1 });

laboratoryOrderSchema.plugin(withRequestKey);

export const LaboratoryOrder = mongoose.model('LaboratoryOrder', laboratoryOrderSchema);
