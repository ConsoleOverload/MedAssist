import { ENV } from '../config/env.js';
import { logger } from '../utils/logger.js';

const GEMINI_TIMEOUT_MS = 15000;

/**
 * Sends a prompt to Gemini and returns its text, or null when it is not configured or fails.
 * Prompts contain clinical notes: only set GEMINI_API_KEY under an agreement that covers PHI.
 */
const askGemini = async (prompt) => {
  if (!ENV.GEMINI_API_KEY) return null;
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${ENV.GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ENV.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      }
    );
    if (!response.ok) {
      logger.warn(`Gemini returned ${response.status}; using the built-in summary instead`);
      return null;
    }
    const data = await response.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch (error) {
    logger.warn(`Gemini request failed (${error.name}); using the built-in summary instead`);
    return null;
  }
};

const describeVitals = (vitals) => {
  const readings = [
    vitals.bloodPressureSys && `BP ${vitals.bloodPressureSys}/${vitals.bloodPressureDia ?? '--'} mmHg`,
    vitals.heartRate && `HR ${vitals.heartRate} bpm`,
    vitals.respiratoryRate && `RR ${vitals.respiratoryRate}/min`,
    vitals.oxygenSaturation && `SpO2 ${vitals.oxygenSaturation}%`,
    vitals.peakFlow && `PEFR ${vitals.peakFlow} L/min`,
    vitals.temperature && `Temp ${vitals.temperature} °C`,
    vitals.weightKg && `Weight ${vitals.weightKg} kg`,
    vitals.heightCm && `Height ${vitals.heightCm} cm`,
    vitals.bmi && `BMI ${vitals.bmi}`,
  ].filter(Boolean);
  return readings.length > 0 ? `${readings.join(', ')}.` : 'Not recorded.';
};

/** Drafts a visit summary from the recorded notes. A clinician must always approve it. */
export const generateEncounterSummary = async (encounter) => {
  const { chiefComplaint, symptoms = [], soapNotes = {}, diagnoses = [], vitals = {}, followUpPlan = {} } =
    encounter;
  const diagnosisList = diagnoses.map((d) => (d.code ? `${d.description} (${d.code})` : d.description)).join('; ');

  const generated = await askGemini(`You are a medical assistant helping summarize a clinical visit for a physician's review.
RULES:
1. ONLY use the provided information. NEVER invent symptoms, findings, or diagnoses.
2. Format as a clear, concise structured clinical visit summary.
3. State clearly that this is an AI-generated draft requiring physician approval.

Chief complaint: ${chiefComplaint || 'Not recorded'}
Symptoms: ${symptoms.join(', ') || 'Not recorded'}
Vitals: ${describeVitals(vitals)}
Subjective: ${soapNotes.subjective || 'Not recorded'}
Objective: ${soapNotes.objective || 'Not recorded'}
Assessment: ${soapNotes.assessment || 'Not recorded'}
Plan: ${soapNotes.plan || 'Not recorded'}
Diagnoses: ${diagnosisList || 'Not recorded'}
Follow-up: ${followUpPlan.instructions || 'Not recorded'}`);
  if (generated) return generated;

  return [
    `Presenting concern: ${chiefComplaint || 'Not recorded'}`,
    symptoms.length > 0 && `Reported symptoms: ${symptoms.join(', ')}`,
    soapNotes.subjective && `History: ${soapNotes.subjective}`,
    `Vitals: ${describeVitals(vitals)}`,
    `Examination: ${soapNotes.objective || 'Not recorded.'}`,
    `Assessment: ${soapNotes.assessment || 'Not recorded.'}`,
    `Diagnoses: ${diagnosisList || 'None recorded.'}`,
    `Plan: ${soapNotes.plan || 'Not recorded.'}`,
    followUpPlan.instructions && `Follow-up: ${followUpPlan.instructions}`,
    'Compiled only from the notes recorded in this visit.',
  ]
    .filter(Boolean)
    .join('\n');
};

/** Rewrites a prescription in plain language without changing any drug, dose or timing. */
export const explainPrescription = async ({ medications = [], generalInstructions, dietaryAdvice }) => {
  const generated = await askGemini(`You are a patient health educator. Explain these doctor-prescribed medications in simple, reassuring, plain language for the patient.
RULES:
1. Preserve every medication name, dosage, frequency, and duration EXACTLY.
2. Do not change or invent dosages.
3. Include instructions on when to take each one.
4. Direct the patient to emergency services if a severe allergic reaction occurs.

Medications:
${medications.map((m) => `- ${m.name}: ${m.dosage}, ${m.frequency}, for ${m.duration} (${m.instructions || ''})`).join('\n')}

General advice: ${generalInstructions || 'None'}
Dietary advice: ${dietaryAdvice || 'None'}`);
  if (generated) return generated;

  const guide = medications
    .map((m, index) =>
      [
        `${index + 1}. **${m.name}** (${m.dosage})`,
        `   - **How to take**: ${m.frequency}`,
        `   - **How long**: ${m.duration}`,
        `   - **Special advice**: ${m.instructions || 'Take as directed by your doctor.'}`,
      ].join('\n')
    )
    .join('\n\n');

  return [
    '### Your medicines in plain language',
    guide,
    generalInstructions && `**Your doctor's advice:** ${generalInstructions}`,
    dietaryAdvice && `**Diet and lifestyle:** ${dietaryAdvice}`,
    `### Staying safe
- Do not stop a medicine early without asking your doctor, even if you feel better.
- Never share your prescribed medicines with anyone else.
- If you get a rash, swelling, or trouble breathing, get emergency care immediately.
- Ask your pharmacist or doctor what to do if you miss a dose.`,
  ]
    .filter(Boolean)
    .join('\n\n');
};
