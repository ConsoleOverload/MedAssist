// Starting points for data entry. Doctors can always type something else.

export const EMPTY_MEDICATION = Object.freeze({
  name: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
});

export const MEDICATION_PRESETS = Object.freeze([
  { name: 'Amoxicillin', dosage: '500 mg', frequency: '3 times daily', duration: '5 days', instructions: 'Take after food' },
  { name: 'Paracetamol', dosage: '650 mg', frequency: 'As needed', duration: '3 days', instructions: 'For fever or body ache' },
  { name: 'Cetirizine', dosage: '10 mg', frequency: 'Once daily at night', duration: '7 days', instructions: 'May cause drowsiness' },
  { name: 'Azithromycin', dosage: '500 mg', frequency: 'Once daily', duration: '3 days', instructions: 'Take 1 hour before a meal' },
  { name: 'Ibuprofen', dosage: '400 mg', frequency: 'Twice daily', duration: '4 days', instructions: 'Take with a full glass of water' },
]);

export const COMMON_DIAGNOSES = Object.freeze([
  { code: 'J06.9', description: 'Acute upper respiratory infection' },
  { code: 'J20.9', description: 'Acute bronchitis' },
  { code: 'J30.2', description: 'Seasonal allergic rhinitis' },
  { code: 'J44.1', description: 'COPD with acute exacerbation' },
  { code: 'J44.9', description: 'Chronic obstructive pulmonary disease' },
  { code: 'J45.909', description: 'Asthma, uncomplicated' },
  { code: 'J45.901', description: 'Asthma with acute exacerbation' },
  { code: 'J18.9', description: 'Pneumonia' },
  { code: 'J96.01', description: 'Acute respiratory failure with hypoxia' },
  { code: 'G47.33', description: 'Obstructive sleep apnea' },
  { code: 'R05.9', description: 'Cough' },
  { code: 'R06.02', description: 'Shortness of breath' },
  { code: 'R09.02', description: 'Hypoxemia' },
  { code: 'I10', description: 'Essential (primary) hypertension' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications' },
  { code: 'E78.5', description: 'Hyperlipidemia' },
  { code: 'G43.909', description: 'Migraine' },
  { code: 'G44.209', description: 'Tension-type headache' },
]);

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
