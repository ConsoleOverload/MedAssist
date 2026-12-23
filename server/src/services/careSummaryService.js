import { AI_SUMMARY_STATUS, LAB_STATUS, SIGNED_ENCOUNTER_STATUSES } from '../constants/index.js';
import { Encounter } from '../models/Encounter.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';

const VITAL_FIELDS = ['oxygenSaturation', 'respiratoryRate', 'heartRate', 'peakFlow', 'bloodPressureSys'];

/** Compiles recorded facts only. Nothing here is generated or inferred. */
export const getCareSummary = async (patientId) => {
  const [patient, lastVitals, lastVisit, prescriptions, labs] = await Promise.all([
    Patient.findById(patientId).select('firstName lastName mrn allergies medicalHistory').lean(),
    Encounter.findOne({ patientId, $or: VITAL_FIELDS.map((f) => ({ [`vitals.${f}`]: { $ne: null } })) })
      .sort({ encounterDate: -1 })
      .select('vitals encounterDate')
      .lean(),
    Encounter.findOne({ patientId, status: { $in: SIGNED_ENCOUNTER_STATUSES } })
      .sort({ encounterDate: -1 })
      .select('encounterDate chiefComplaint diagnoses aiSummary followUpPlan')
      .lean(),
    Prescription.find({ patientId, status: 'active' })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('medications issuedDate')
      .lean(),
    LaboratoryOrder.find({ patientId, status: { $in: [LAB_STATUS.VERIFIED, LAB_STATUS.RELEASED] } })
      .sort({ verifiedAt: -1 })
      .limit(3)
      .select('testName results verifiedAt')
      .lean(),
  ]);
  if (!patient) return null;

  return {
    patient,
    latestVitals: lastVitals && { recordedAt: lastVitals.encounterDate, values: lastVitals.vitals },
    lastVisit: lastVisit && {
      date: lastVisit.encounterDate,
      chiefComplaint: lastVisit.chiefComplaint,
      diagnoses: lastVisit.diagnoses,
      followUp: lastVisit.followUpPlan?.instructions || '',
      approvedSummary:
        lastVisit.aiSummary?.status === AI_SUMMARY_STATUS.APPROVED ? lastVisit.aiSummary.generatedText : '',
    },
    activeMedications: prescriptions.flatMap((rx) =>
      rx.medications.map(({ name, dosage, frequency }) => ({ name, dosage, frequency, issuedDate: rx.issuedDate }))
    ),
    recentLabs: labs.map((lab) => ({
      _id: lab._id,
      testName: lab.testName,
      verifiedAt: lab.verifiedAt,
      flagged: lab.results.filter((result) => result.flag !== 'normal'),
    })),
  };
};
