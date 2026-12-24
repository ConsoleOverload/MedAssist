import { z } from 'zod';
import { LAB_CATEGORIES, LAB_FLAGS, LAB_PRIORITIES, LAB_STATUSES } from '../constants/domain.js';
import {
  calendarDate,
  listQuery,
  notes,
  objectId,
  oneOf,
  optional,
  optionalNumber,
  optionalText,
  requestId,
  text,
} from './common.js';

export const appointmentParams = z.object({ appointmentId: objectId('Appointment') });

// Limits only catch typing mistakes; they are wider than any survivable reading.
const vitals = z.object({
  bloodPressureSys: optionalNumber('Systolic pressure', 30, 300),
  bloodPressureDia: optionalNumber('Diastolic pressure', 10, 200),
  heartRate: optionalNumber('Heart rate', 10, 300),
  temperature: optionalNumber('Temperature (°C)', 20, 45),
  respiratoryRate: optionalNumber('Respiratory rate', 2, 100),
  oxygenSaturation: optionalNumber('SpO2', 30, 100),
  peakFlow: optionalNumber('Peak flow', 20, 900),
  weightKg: optionalNumber('Weight', 0.2, 500),
  heightCm: optionalNumber('Height', 20, 260),
  bmi: optionalNumber('BMI', 1, 200),
});

export const encounterDraftBody = z.object({
  vitals: vitals.optional(),
  chiefComplaint: notes('Chief complaint', 1000),
  symptoms: z.array(text('Symptom', 200)).max(50).optional(),
  soapNotes: z
    .object({
      subjective: notes('Subjective'),
      objective: notes('Objective'),
      assessment: notes('Assessment'),
      plan: notes('Plan'),
    })
    .optional(),
  diagnoses: z
    .array(
      z.object({
        code: notes('ICD code', 20),
        description: text('Diagnosis', 300),
        type: optional(oneOf('Diagnosis type', ['primary', 'secondary'])),
        status: optional(oneOf('Diagnosis status', ['active', 'resolved', 'chronic'])),
      })
    )
    .max(50)
    .optional(),
  followUpPlan: z
    .object({
      recommendedDate: optional(calendarDate('Follow-up date')),
      instructions: notes('Follow-up instructions', 2000),
      intervalWeeks: optionalNumber('Follow-up interval', 0, 520),
    })
    .optional(),
  amendmentReason: optionalText('Amendment reason', 1000),
  revision: z.number().int().min(0).optional(),
  isAutosave: z.boolean().optional(),
});

export const settleFollowUpBody = z.object({ reason: optionalText('Reason', 300) });

export const finalizeBody = z.object({ revision: z.number().int().min(0).optional() });

export const approveSummaryBody = z.object({ approvedText: optionalText('Summary', 20000) });

export const prescriptionListQuery = listQuery({
  patientId: optional(objectId('Patient')),
  doctorId: optional(objectId('Doctor')),
  encounterId: optional(objectId('Encounter')),
});

export const checkPrescriptionBody = z.object({
  patientId: objectId('Patient'),
  medicines: z.array(text('Medicine', 200)).min(1).max(30),
});

export const createPrescriptionBody = z.object({
  requestId,
  encounterId: objectId('Encounter'),
  patientId: objectId('Patient'),
  doctorId: optional(objectId('Doctor')),
  medications: z
    .array(
      z.object({
        name: text('Medication name', 200),
        dosage: text('Dosage', 100),
        frequency: text('Frequency', 200),
        duration: text('Duration', 100),
        route: optionalText('Route', 60),
        quantity: optionalText('Quantity', 60),
        instructions: notes('Instructions', 1000),
      })
    )
    .min(1, 'Add at least one medication')
    .max(30),
  generalInstructions: notes('General instructions', 4000),
  dietaryAdvice: notes('Dietary advice', 4000),
});

export const labListQuery = listQuery({
  status: optional(oneOf('Status', LAB_STATUSES)),
  priority: optional(oneOf('Priority', LAB_PRIORITIES)),
  doctorId: optional(objectId('Doctor')),
  patientId: optional(objectId('Patient')),
  encounterId: optional(objectId('Encounter')),
  testCode: optionalText('Test code', 40),
});

export const createLabOrderBody = z.object({
  requestId,
  encounterId: optional(objectId('Encounter')),
  patientId: objectId('Patient'),
  doctorId: optional(objectId('Doctor')),
  testName: text('Test name', 200),
  testCode: text('Test code', 40),
  category: optional(oneOf('Category', LAB_CATEGORIES)),
  priority: optional(oneOf('Priority', LAB_PRIORITIES)),
  sampleType: optionalText('Sample type', 100),
  clinicalNotes: notes('Clinical notes', 2000),
});

export const collectSampleBody = z.object({
  accessionNumber: optionalText('Accession number', 40),
});

export const enterResultsBody = z.object({
  results: z
    .array(
      z.object({
        parameter: text('Parameter', 200),
        value: text('Result value', 200),
        unit: notes('Unit', 40),
        referenceRange: notes('Reference range', 100),
        flag: optional(oneOf('Flag', LAB_FLAGS)),
      })
    )
    .min(1, 'Enter at least one result')
    .max(100),
  technicianNotes: notes('Technician notes', 4000),
});
