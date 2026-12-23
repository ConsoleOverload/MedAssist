// Rules for the prescribing safety check.
//
// IMPORTANT: this is a short starter list, not a complete drug database. A clinician must review
// and extend it before it is relied on. Medicines that are not listed are reported to the doctor
// as "Not checked", never as safe.

/** Ingredient -> { families, names }. `names` are other spellings and common brands. */
export const INGREDIENTS = Object.freeze({
  // Antibiotics
  amoxicillin: { families: ['penicillin'], names: ['amoxil', 'augmentin', 'co-amoxiclav', 'amoxycillin'] },
  ampicillin: { families: ['penicillin'], names: [] },
  penicillin: { families: ['penicillin'], names: ['phenoxymethylpenicillin', 'benzylpenicillin'] },
  flucloxacillin: { families: ['penicillin'], names: [] },
  dicloxacillin: { families: ['penicillin'], names: [] },
  piperacillin: { families: ['penicillin'], names: ['tazocin', 'zosyn'] },
  cefalexin: { families: ['cephalosporin'], names: ['cephalexin', 'keflex'] },
  cefuroxime: { families: ['cephalosporin'], names: ['ceftin', 'zinnat'] },
  ceftriaxone: { families: ['cephalosporin'], names: ['rocephin'] },
  cefixime: { families: ['cephalosporin'], names: ['suprax'] },
  cefpodoxime: { families: ['cephalosporin'], names: [] },
  cefdinir: { families: ['cephalosporin'], names: ['omnicef'] },
  sulfamethoxazole: { families: ['sulfonamide'], names: ['co-trimoxazole', 'cotrimoxazole', 'bactrim', 'septra', 'septrin'] },
  sulfadiazine: { families: ['sulfonamide'], names: [] },
  trimethoprim: { families: [], names: ['co-trimoxazole', 'cotrimoxazole', 'bactrim', 'septra', 'septrin'] },
  azithromycin: { families: ['macrolide'], names: ['zithromax', 'azithral'] },
  clarithromycin: { families: ['macrolide'], names: ['biaxin', 'klacid'] },
  erythromycin: { families: ['macrolide'], names: [] },
  ciprofloxacin: { families: ['fluoroquinolone'], names: ['cipro'] },
  levofloxacin: { families: ['fluoroquinolone'], names: ['levaquin'] },
  moxifloxacin: { families: ['fluoroquinolone'], names: ['avelox'] },
  doxycycline: { families: ['tetracycline'], names: ['vibramycin'] },
  minocycline: { families: ['tetracycline'], names: [] },

  // Pain and inflammation
  paracetamol: { families: [], names: ['acetaminophen', 'tylenol', 'panadol', 'crocin'] },
  ibuprofen: { families: ['nsaid'], names: ['advil', 'motrin', 'brufen', 'nurofen'] },
  naproxen: { families: ['nsaid'], names: ['aleve', 'naprosyn'] },
  diclofenac: { families: ['nsaid'], names: ['voltaren', 'voltarol'] },
  aspirin: { families: ['nsaid', 'antiplatelet'], names: ['acetylsalicylic acid', 'ecosprin', 'disprin'] },
  indomethacin: { families: ['nsaid'], names: ['indometacin'] },
  ketorolac: { families: ['nsaid'], names: ['toradol'] },
  meloxicam: { families: ['nsaid'], names: ['mobic'] },
  codeine: { families: ['opioid'], names: ['co-codamol'] },
  tramadol: { families: ['opioid'], names: ['ultram'] },
  morphine: { families: ['opioid'], names: [] },
  oxycodone: { families: ['opioid'], names: ['oxycontin', 'percocet'] },
  hydrocodone: { families: ['opioid'], names: ['vicodin'] },
  methotrexate: { families: [], names: [] },

  // Lungs and allergy
  salbutamol: { families: [], names: ['albuterol', 'ventolin', 'asthalin', 'proair'] },
  formoterol: { families: [], names: ['symbicort'] },
  salmeterol: { families: [], names: ['advair', 'seretide', 'serevent'] },
  tiotropium: { families: [], names: ['spiriva'] },
  ipratropium: { families: [], names: ['atrovent'] },
  budesonide: { families: [], names: ['pulmicort', 'symbicort'] },
  fluticasone: { families: [], names: ['flovent', 'flixotide', 'advair', 'seretide'] },
  beclometasone: { families: [], names: ['beclomethasone', 'qvar'] },
  montelukast: { families: [], names: ['singulair'] },
  theophylline: { families: [], names: ['aminophylline'] },
  prednisolone: { families: ['oral steroid'], names: ['prednisone'] },
  dexamethasone: { families: ['oral steroid'], names: [] },
  methylprednisolone: { families: ['oral steroid'], names: ['medrol'] },
  cetirizine: { families: ['antihistamine'], names: ['zyrtec'] },
  loratadine: { families: ['antihistamine'], names: ['claritin'] },
  fexofenadine: { families: ['antihistamine'], names: ['allegra'] },

  // Heart, blood pressure and clotting
  lisinopril: { families: ['ace inhibitor'], names: ['zestril', 'prinivil'] },
  enalapril: { families: ['ace inhibitor'], names: ['vasotec'] },
  ramipril: { families: ['ace inhibitor'], names: ['altace', 'tritace'] },
  perindopril: { families: ['ace inhibitor'], names: ['coversyl'] },
  losartan: { families: ['arb'], names: ['cozaar'] },
  valsartan: { families: ['arb'], names: ['diovan'] },
  telmisartan: { families: ['arb'], names: ['micardis'] },
  amlodipine: { families: [], names: ['norvasc'] },
  spironolactone: { families: [], names: ['aldactone'] },
  'potassium chloride': { families: [], names: ['klor-con', 'slow-k'] },
  furosemide: { families: [], names: ['lasix'] },
  hydrochlorothiazide: { families: [], names: ['hctz'] },
  metoprolol: { families: ['beta blocker'], names: ['lopressor', 'toprol'] },
  atenolol: { families: ['beta blocker'], names: ['tenormin'] },
  bisoprolol: { families: ['beta blocker'], names: [] },
  propranolol: { families: ['beta blocker'], names: ['inderal'] },
  digoxin: { families: [], names: ['lanoxin'] },
  warfarin: { families: ['anticoagulant'], names: ['coumadin'] },
  apixaban: { families: ['anticoagulant'], names: ['eliquis'] },
  rivaroxaban: { families: ['anticoagulant'], names: ['xarelto'] },
  dabigatran: { families: ['anticoagulant'], names: ['pradaxa'] },
  clopidogrel: { families: ['antiplatelet'], names: ['plavix'] },
  atorvastatin: { families: ['statin'], names: ['lipitor'] },
  simvastatin: { families: ['statin'], names: ['zocor'] },
  rosuvastatin: { families: ['statin'], names: ['crestor'] },
  'glyceryl trinitrate': { families: ['nitrate'], names: ['nitroglycerin', 'gtn'] },
  'isosorbide mononitrate': { families: ['nitrate'], names: ['isosorbide dinitrate', 'isosorbide'] },
  sildenafil: { families: ['pde5 inhibitor'], names: ['viagra', 'revatio'] },
  tadalafil: { families: ['pde5 inhibitor'], names: ['cialis'] },

  // Diabetes, stomach, mental health
  metformin: { families: [], names: ['glucophage'] },
  gliclazide: { families: ['sulfonylurea'], names: ['diamicron'] },
  glimepiride: { families: ['sulfonylurea'], names: ['amaryl'] },
  omeprazole: { families: ['ppi'], names: ['prilosec', 'losec'] },
  pantoprazole: { families: ['ppi'], names: ['protonix'] },
  levothyroxine: { families: [], names: ['synthroid', 'eltroxin'] },
  sertraline: { families: ['ssri'], names: ['zoloft'] },
  fluoxetine: { families: ['ssri'], names: ['prozac'] },
  citalopram: { families: ['ssri'], names: ['celexa'] },
  escitalopram: { families: ['ssri'], names: ['lexapro'] },
  diazepam: { families: ['benzodiazepine'], names: ['valium'] },
  lorazepam: { families: ['benzodiazepine'], names: ['ativan'] },
  alprazolam: { families: ['benzodiazepine'], names: ['xanax'] },
  clonazepam: { families: ['benzodiazepine'], names: ['klonopin'] },
});

/** How allergies are usually written down -> the family they refer to. */
export const ALLERGY_FAMILIES = Object.freeze({
  penicillin: 'penicillin',
  penicillins: 'penicillin',
  cephalosporin: 'cephalosporin',
  cephalosporins: 'cephalosporin',
  sulfa: 'sulfonamide',
  sulpha: 'sulfonamide',
  sulfonamide: 'sulfonamide',
  sulfonamides: 'sulfonamide',
  macrolide: 'macrolide',
  macrolides: 'macrolide',
  quinolone: 'fluoroquinolone',
  fluoroquinolone: 'fluoroquinolone',
  tetracycline: 'tetracycline',
  tetracyclines: 'tetracycline',
  nsaid: 'nsaid',
  nsaids: 'nsaid',
  opioid: 'opioid',
  opioids: 'opioid',
  opiates: 'opioid',
  statins: 'statin',
});

/** Allergies that have nothing to do with choosing a medicine by name. */
export const NON_DRUG_ALLERGIES = Object.freeze([
  'latex', 'peanut', 'peanuts', 'nuts', 'tree nuts', 'egg', 'eggs', 'milk', 'dairy', 'soy', 'wheat', 'gluten',
  'shellfish', 'fish', 'pollen', 'dust', 'dust mites', 'mold', 'pet dander', 'cats', 'dogs', 'bee stings', 'nickel',
]);

/** People allergic to the first family sometimes react to the second. */
export const CROSS_REACTIONS = Object.freeze([
  { allergy: 'penicillin', family: 'cephalosporin' },
  { allergy: 'cephalosporin', family: 'penicillin' },
]);

/** Families where taking two members together is usually a mistake. */
export const NO_DOUBLE_FAMILIES = Object.freeze([
  'nsaid', 'ace inhibitor', 'arb', 'statin', 'ppi', 'ssri', 'anticoagulant', 'opioid', 'benzodiazepine',
  'beta blocker', 'oral steroid', 'sulfonylurea', 'antihistamine',
]);

/** Serious interactions. `a` and `b` are each an ingredient or a family. */
export const INTERACTIONS = Object.freeze([
  { a: 'anticoagulant', b: 'nsaid', effect: 'higher risk of serious bleeding' },
  { a: 'anticoagulant', b: 'antiplatelet', effect: 'higher risk of serious bleeding' },
  { a: 'warfarin', b: 'macrolide', effect: 'stronger warfarin effect and bleeding' },
  { a: 'warfarin', b: 'fluoroquinolone', effect: 'stronger warfarin effect and bleeding' },
  { a: 'warfarin', b: 'sulfamethoxazole', effect: 'stronger warfarin effect and bleeding' },
  { a: 'ace inhibitor', b: 'arb', effect: 'kidney injury and high potassium' },
  { a: 'ace inhibitor', b: 'spironolactone', effect: 'high potassium' },
  { a: 'arb', b: 'spironolactone', effect: 'high potassium' },
  { a: 'ace inhibitor', b: 'potassium chloride', effect: 'high potassium' },
  { a: 'arb', b: 'potassium chloride', effect: 'high potassium' },
  { a: 'ace inhibitor', b: 'trimethoprim', effect: 'high potassium' },
  { a: 'arb', b: 'trimethoprim', effect: 'high potassium' },
  { a: 'simvastatin', b: 'clarithromycin', effect: 'muscle damage' },
  { a: 'simvastatin', b: 'erythromycin', effect: 'muscle damage' },
  { a: 'atorvastatin', b: 'clarithromycin', effect: 'muscle damage' },
  { a: 'nitrate', b: 'pde5 inhibitor', effect: 'a dangerous drop in blood pressure' },
  { a: 'ssri', b: 'tramadol', effect: 'serotonin syndrome and seizures' },
  { a: 'opioid', b: 'benzodiazepine', effect: 'dangerous drowsiness and slowed breathing' },
  { a: 'theophylline', b: 'ciprofloxacin', effect: 'theophylline toxicity' },
  { a: 'theophylline', b: 'clarithromycin', effect: 'theophylline toxicity' },
  { a: 'theophylline', b: 'erythromycin', effect: 'theophylline toxicity' },
  { a: 'methotrexate', b: 'nsaid', effect: 'methotrexate toxicity' },
  { a: 'methotrexate', b: 'trimethoprim', effect: 'methotrexate toxicity' },
  { a: 'digoxin', b: 'clarithromycin', effect: 'digoxin toxicity' },
]);
