// General adult reference ranges, used only to draw attention to a reading.
export const HYPOXIA_SPO2 = 90;
const LOW_SPO2 = 95;
const ADULT_AGE = 18;

const byRange = (value, { criticalLow, low, high, criticalHigh }, words) => {
  if (value < criticalLow) return { tone: 'danger', note: words.veryLow };
  if (value > criticalHigh) return { tone: 'danger', note: words.veryHigh };
  if (value < low) return { tone: 'attention', note: words.low };
  if (value > high) return { tone: 'attention', note: words.high };
  return { tone: 'success', note: 'Normal' };
};

const assessSpo2 = (value) => {
  if (value < HYPOXIA_SPO2) return { tone: 'danger', note: 'Hypoxia' };
  if (value < LOW_SPO2) return { tone: 'attention', note: 'Below normal' };
  return { tone: 'success', note: 'Normal' };
};

const assessPressure = (systolic, diastolic) => {
  if (systolic >= 180 || diastolic >= 120) return { tone: 'danger', note: 'Very high' };
  if (systolic < 90) return { tone: 'danger', note: 'Low' };
  if (systolic >= 130 || diastolic >= 80) return { tone: 'attention', note: 'High' };
  return { tone: 'success', note: 'Normal' };
};

const NOT_ASSESSED = { tone: 'neutral', note: '' };

/**
 * Describes the five readings on the vitals ribbon. Rate and pressure ranges are for adults, so
 * for children they are shown without a judgement; SpO2 is assessed at every age.
 */
export const describeVitals = (vitals = {}, age) => {
  const isAdult = age === null || age === undefined || age >= ADULT_AGE;
  const reading = (key, label, value, unit, assess) => ({
    key,
    label,
    unit,
    value: value ?? null,
    ...(value === undefined || value === null ? { tone: 'neutral', note: 'Not recorded' } : assess()),
  });
  const adultOnly = (assess) => () => (isAdult ? assess() : NOT_ASSESSED);
  const { oxygenSaturation, respiratoryRate, heartRate, peakFlow, bloodPressureSys, bloodPressureDia } =
    vitals ?? {};

  return [
    reading('spo2', 'SpO2 (room air)', oxygenSaturation, '%', () => assessSpo2(oxygenSaturation)),
    reading(
      'rr',
      'Respiratory rate',
      respiratoryRate,
      '/min',
      adultOnly(() =>
        byRange(
          respiratoryRate,
          { criticalLow: 8, low: 12, high: 20, criticalHigh: 30 },
          { veryLow: 'Very slow', low: 'Slow', high: 'Fast', veryHigh: 'Very fast' }
        )
      )
    ),
    reading(
      'hr',
      'Heart rate',
      heartRate,
      'bpm',
      adultOnly(() =>
        byRange(
          heartRate,
          { criticalLow: 40, low: 60, high: 100, criticalHigh: 130 },
          { veryLow: 'Very slow', low: 'Slow', high: 'Fast', veryHigh: 'Very fast' }
        )
      )
    ),
    // Peak flow only means something against the patient's own best, which is not recorded.
    reading('pefr', 'PEFR', peakFlow, 'L/min', () => ({ tone: 'neutral', note: 'Compare with best' })),
    reading(
      'bp',
      'Blood pressure',
      bloodPressureSys && `${bloodPressureSys}/${bloodPressureDia ?? '--'}`,
      'mmHg',
      adultOnly(() => assessPressure(bloodPressureSys, bloodPressureDia ?? 0))
    ),
  ];
};
