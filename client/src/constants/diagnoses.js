// Common clinic diagnoses with everyday words for them, so nobody has to know the ICD-10 code.
// `words` are only for searching. Have a clinician review the list, and add what your clinic sees.

const d = (code, description, words = '') => Object.freeze({ code, description, words });

export const DIAGNOSES = Object.freeze([
  // Fever and infections
  d('R50.9', 'Fever', 'temperature pyrexia'),
  d('B34.9', 'Viral infection', 'viral fever flu'),
  d('A90', 'Dengue fever', 'mosquito'),
  d('A01.0', 'Typhoid fever', 'enteric'),
  d('B54', 'Malaria', 'mosquito fever'),
  d('U07.1', 'COVID-19', 'corona covid'),
  d('A15.0', 'Tuberculosis of lung', 'tb pulmonary'),
  d('B01.9', 'Chickenpox', 'varicella'),
  d('B02.9', 'Shingles', 'herpes zoster'),

  // Nose, throat, ear and eye
  d('J00', 'Common cold', 'running nose sneezing nasopharyngitis'),
  d('J06.9', 'Acute upper respiratory infection', 'urti cold cough throat'),
  d('J02.9', 'Sore throat (acute pharyngitis)', 'throat pain infection'),
  d('J03.9', 'Acute tonsillitis', 'tonsils throat'),
  d('J01.9', 'Acute sinusitis', 'sinus'),
  d('J11.1', 'Influenza', 'flu'),
  d('J30.2', 'Seasonal allergic rhinitis', 'allergy sneezing hay fever'),
  d('J30.4', 'Allergic rhinitis', 'allergy sneezing running nose'),
  d('H66.9', 'Ear infection (otitis media)', 'ear pain'),
  d('H10.9', 'Conjunctivitis', 'red eye pink eye infection'),

  // Chest and lungs
  d('R05.9', 'Cough'),
  d('R06.02', 'Shortness of breath', 'breathless breathing difficulty dyspnoea'),
  d('J20.9', 'Acute bronchitis', 'chest infection cough'),
  d('J18.9', 'Pneumonia', 'chest lung infection'),
  d('J45.909', 'Asthma, uncomplicated', 'wheeze'),
  d('J45.901', 'Asthma with acute exacerbation', 'asthma attack wheeze'),
  d('J44.9', 'Chronic obstructive pulmonary disease', 'copd'),
  d('J44.1', 'COPD with acute exacerbation', 'copd flare attack'),
  d('J96.01', 'Acute respiratory failure with hypoxia', 'low oxygen'),
  d('R09.02', 'Hypoxemia', 'low oxygen'),
  d('G47.33', 'Obstructive sleep apnea', 'snoring osa'),

  // Stomach and digestion
  d('A09', 'Infectious gastroenteritis', 'loose motions diarrhoea diarrhea stomach infection vomiting food poisoning'),
  d('K29.7', 'Gastritis', 'acidity stomach pain burning'),
  d('K21.9', 'Acid reflux (GERD)', 'acidity heartburn gas'),
  d('K30', 'Indigestion (dyspepsia)', 'gas bloating acidity'),
  d('R10.4', 'Abdominal pain', 'stomach pain ache belly'),
  d('R11', 'Nausea and vomiting', 'vomit'),
  d('K59.0', 'Constipation', 'hard stools motion'),
  d('K58.9', 'Irritable bowel syndrome', 'ibs'),
  d('K64.9', 'Haemorrhoids', 'piles hemorrhoids bleeding'),
  d('K80.2', 'Gallstones', 'gall bladder stone'),

  // Heart, blood pressure, sugar and thyroid
  d('I10', 'High blood pressure (hypertension)', 'essential primary bp'),
  d('E11.9', 'Type 2 diabetes', 'mellitus without complications sugar dm'),
  d('E11.4', 'Type 2 diabetes with nerve damage', 'sugar neuropathy tingling'),
  d('E78.5', 'Hyperlipidemia', 'high cholesterol lipids'),
  d('R07.4', 'Chest pain'),
  d('I20.9', 'Angina', 'chest pain heart'),
  d('I25.9', 'Chronic ischaemic heart disease', 'coronary artery cad ihd'),
  d('I50.9', 'Heart failure', 'ccf'),
  d('E03.9', 'Hypothyroidism', 'low thyroid'),
  d('E05.9', 'Overactive thyroid', 'hyperthyroidism thyrotoxicosis'),
  d('E66.9', 'Obesity', 'overweight'),

  // Bones, joints and pain
  d('M54.5', 'Low back pain', 'backache lumbar'),
  d('M54.2', 'Neck pain', 'cervical'),
  d('M25.5', 'Joint pain', 'knee shoulder arthralgia'),
  d('M17.9', 'Osteoarthritis of the knee', 'knee pain arthritis'),
  d('M06.9', 'Rheumatoid arthritis', 'ra joints'),
  d('M10.9', 'Gout', 'uric acid'),
  d('M79.1', 'Muscle pain', 'body ache pains myalgia'),

  // Head, nerves and mind
  d('R51', 'Headache', 'head pain'),
  d('G43.909', 'Migraine', 'headache'),
  d('G44.209', 'Tension-type headache', 'stress'),
  d('R42', 'Dizziness', 'giddiness vertigo'),
  d('H81.1', 'Positional vertigo (BPPV)', 'giddiness dizziness'),
  d('G40.9', 'Epilepsy', 'fits seizures'),
  d('I63.9', 'Stroke (cerebral infarction)', 'paralysis'),
  d('F41.9', 'Anxiety', 'tension worry panic'),
  d('F32.9', 'Depression', 'low mood sad'),
  d('G47.0', 'Insomnia', 'sleep problem sleeplessness'),

  // Urine and kidney
  d('N39.0', 'Urinary tract infection', 'uti urine burning'),
  d('N20.0', 'Kidney stone', 'renal calculus'),
  d('N18.9', 'Chronic kidney disease', 'ckd renal'),
  d('N40', 'Enlarged prostate', 'bph urine'),

  // Skin
  d('L30.9', 'Dermatitis (eczema)', 'skin rash itching'),
  d('L50.9', 'Urticaria (hives)', 'allergy rash itching'),
  d('B35.4', 'Ringworm of the body', 'fungal infection tinea itching skin'),
  d('B86', 'Scabies', 'itching skin'),
  d('L70.0', 'Acne', 'pimples'),

  // Women's health
  d('N94.6', 'Painful periods', 'dysmenorrhoea menstrual cramps'),
  d('N92.0', 'Heavy periods', 'menstrual bleeding menorrhagia'),
  d('E28.2', 'Polycystic ovary syndrome', 'pcos pcod irregular periods'),
  d('Z34.9', 'Normal pregnancy check-up', 'antenatal anc'),

  // Blood, vitamins and general
  d('D50.9', 'Iron deficiency anaemia', 'low haemoglobin hemoglobin anemia'),
  d('D64.9', 'Anaemia', 'low haemoglobin hemoglobin anemia'),
  d('E55.9', 'Vitamin D deficiency'),
  d('E53.8', 'Vitamin B12 deficiency'),
  d('R53', 'Weakness and tiredness', 'fatigue tired malaise'),
  d('T78.4', 'Allergy', 'allergic reaction'),
  d('Z00.0', 'General health check-up', 'routine annual medical examination'),
]);
