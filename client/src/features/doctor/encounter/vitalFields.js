/** Inputs on the vitals form. BMI is calculated from weight and height. */
export const VITAL_FIELDS = [
  { name: 'oxygenSaturation', label: 'SpO2, room air (%)', step: '1' },
  { name: 'respiratoryRate', label: 'Resp. rate (/min)', step: '1' },
  { name: 'heartRate', label: 'Heart rate (bpm)', step: '1' },
  { name: 'peakFlow', label: 'PEFR (L/min)', step: '1' },
  { name: 'bloodPressureSys', label: 'BP systolic', step: '1' },
  { name: 'bloodPressureDia', label: 'BP diastolic', step: '1' },
  { name: 'temperature', label: 'Temp. (°C)', step: '0.1' },
  { name: 'weightKg', label: 'Weight (kg)', step: '0.1' },
  { name: 'heightCm', label: 'Height (cm)', step: '1' },
  { name: 'bmi', label: 'BMI', readOnly: true },
];
