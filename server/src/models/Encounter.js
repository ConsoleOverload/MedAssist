import mongoose from 'mongoose';
import {
  AI_SUMMARY_STATUS,
  AI_SUMMARY_STATUSES,
  ENCOUNTER_STATUS,
  ENCOUNTER_STATUSES,
} from '../constants/domain.js';

const encounterSchema = new mongoose.Schema(
  {
    encounterNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      unique: true, // One encounter per appointment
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
    status: {
      type: String,
      enum: ENCOUNTER_STATUSES,
      default: ENCOUNTER_STATUS.DRAFT,
    },
    encounterDate: {
      type: Date,
      default: Date.now,
    },
    // Vitals
    vitals: {
      bloodPressureSys: { type: Number },
      bloodPressureDia: { type: Number },
      heartRate: { type: Number },
      temperature: { type: Number },
      respiratoryRate: { type: Number },
      oxygenSaturation: { type: Number }, // SpO2 %, on room air
      peakFlow: { type: Number }, // PEFR, L/min
      weightKg: { type: Number },
      heightCm: { type: Number },
      bmi: { type: Number },
    },
    // Chief Complaint & Symptoms
    chiefComplaint: {
      type: String,
      default: '',
    },
    symptoms: [
      {
        type: String,
        trim: true,
      },
    ],
    // Structured SOAP Clinical Notes
    soapNotes: {
      subjective: { type: String, default: '' },
      objective: { type: String, default: '' },
      assessment: { type: String, default: '' },
      plan: { type: String, default: '' },
    },
    // Diagnoses. The ICD-10 code is empty when the doctor used their own words.
    diagnoses: [
      {
        code: { type: String, default: '' },
        description: { type: String, required: true },
        type: { type: String, enum: ['primary', 'secondary'], default: 'primary' },
        status: { type: String, enum: ['active', 'resolved', 'chronic'], default: 'active' },
      },
    ],
    // Follow-up recommendation
    followUpPlan: {
      recommendedDate: { type: Date },
      instructions: { type: String, default: '' },
      intervalWeeks: { type: Number },
    },
    // AI Clinician-Reviewed Summary
    aiSummary: {
      generatedText: { type: String, default: '' },
      status: {
        type: String,
        enum: AI_SUMMARY_STATUSES,
        default: AI_SUMMARY_STATUS.NONE,
      },
      approvedAt: { type: Date },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    // Immutability / Signing
    finalizedAt: {
      type: Date,
    },
    finalizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    // Goes up with every saved change, so a stale browser tab cannot overwrite newer notes.
    revision: { type: Number, default: 0 },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    amendmentReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

encounterSchema.index({ patientId: 1, encounterDate: -1 });
encounterSchema.index({ doctorId: 1, encounterDate: -1 });
encounterSchema.index({ status: 1, encounterDate: 1 });
encounterSchema.index({ 'followUpPlan.recommendedDate': 1 }, { sparse: true });

export const Encounter = mongoose.model('Encounter', encounterSchema);
