// Starting points for data entry. Doctors can always type something else.

export const LAB_TESTS = Object.freeze([
  { testCode: 'CBC-DIFF', testName: 'Complete Blood Count (CBC)', category: 'Hematology', sampleType: 'Whole Blood (EDTA)' },
  { testCode: 'LAB-CMP', testName: 'Comprehensive Metabolic Panel (CMP)', category: 'Biochemistry', sampleType: 'Serum' },
  { testCode: 'HBA1C', testName: 'Glycated Hemoglobin (HbA1c)', category: 'Biochemistry', sampleType: 'Whole Blood' },
  { testCode: 'LAB-LIPID', testName: 'Lipid Panel', category: 'Biochemistry', sampleType: 'Serum' },
  { testCode: 'ABG', testName: 'Arterial Blood Gas (ABG) Panel', category: 'Respiratory', sampleType: 'Arterial Blood (Heparinized)' },
  { testCode: 'PSG', testName: 'Overnight Polysomnography', category: 'Respiratory', sampleType: 'Sleep Study Recording' },
  { testCode: 'URINALYSIS', testName: 'Urinalysis', category: 'Urinalysis', sampleType: 'Urine' },
]);

const row = (parameter, unit, referenceRange) => ({ parameter, value: '', unit, referenceRange, flag: 'normal' });

/** Pre-filled rows for the result entry form. */
export const RESULT_TEMPLATES = Object.freeze({
  HBA1C: [row('Hemoglobin A1c', '%', '4.0 - 5.6'), row('Estimated Average Glucose', 'mg/dL', '70 - 126')],
  'LAB-CMP': [
    row('Fasting Glucose', 'mg/dL', '70 - 99'),
    row('BUN', 'mg/dL', '7 - 20'),
    row('Serum Creatinine', 'mg/dL', '0.7 - 1.3'),
    row('eGFR', 'mL/min/1.73m²', '> 60'),
    row('Sodium', 'mmol/L', '136 - 145'),
    row('Potassium', 'mmol/L', '3.5 - 5.1'),
  ],
  ABG: [
    row('pH', '', '7.35 - 7.45'),
    row('PaCO2', 'mmHg', '35 - 45'),
    row('PaO2', 'mmHg', '80 - 100'),
    row('HCO3', 'mmol/L', '22 - 26'),
  ],
  PSG: [
    row('Apnea-Hypopnea Index', 'events/h', '< 5'),
    row('Lowest SpO2', '%', '> 90'),
    row('Sleep Efficiency', '%', '> 85'),
  ],
});
export const EMPTY_RESULT = Object.freeze(row('', '', ''));
