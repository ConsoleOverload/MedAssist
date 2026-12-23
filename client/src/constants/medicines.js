// Medicines offered while the doctor types: usual strengths and some brand names, for searching.
//
// IMPORTANT: this is a short starter list, not a drug database. A clinician must review it before
// real use. It never picks a dose: the doctor taps one, or types another. Any other medicine can
// be typed in as well. In a combination, the ingredients are joined with "+", which the safety
// check relies on to look at each of them.

const m = (name, strengths, brands = '') => Object.freeze({ name, strengths: Object.freeze(strengths), brands });

export const MEDICINES = Object.freeze([
  // Pain and fever
  m('Paracetamol', ['500 mg', '650 mg'], 'Dolo Crocin Calpol acetaminophen'),
  m('Ibuprofen', ['200 mg', '400 mg'], 'Brufen'),
  m('Ibuprofen + paracetamol', ['400 mg + 325 mg'], 'Combiflam'),
  m('Diclofenac', ['50 mg', '75 mg', '100 mg'], 'Voveran'),
  m('Aceclofenac', ['100 mg'], 'Hifenac Zerodol'),
  m('Aceclofenac + paracetamol', ['100 mg + 325 mg'], 'Zerodol-P'),
  m('Naproxen', ['250 mg', '500 mg'], 'Naprosyn'),
  m('Etoricoxib', ['60 mg', '90 mg', '120 mg'], 'Nucoxia'),
  m('Mefenamic acid', ['250 mg', '500 mg'], 'Meftal'),
  m('Mefenamic acid + dicyclomine', ['250 mg + 10 mg'], 'Meftal-Spas'),
  m('Tramadol', ['50 mg', '100 mg']),
  m('Tramadol + paracetamol', ['37.5 mg + 325 mg'], 'Ultracet'),
  m('Thiocolchicoside', ['4 mg', '8 mg']),
  m('Allopurinol', ['100 mg', '300 mg'], 'Zyloric'),
  m('Febuxostat', ['40 mg', '80 mg']),

  // Infections
  m('Amoxicillin', ['250 mg', '500 mg'], 'Mox Novamox'),
  m('Amoxicillin + clavulanic acid', ['500 mg + 125 mg', '875 mg + 125 mg'], 'Augmentin Clavam Moxikind-CV co-amoxiclav'),
  m('Azithromycin', ['250 mg', '500 mg'], 'Azithral Azee'),
  m('Clarithromycin', ['250 mg', '500 mg']),
  m('Cefixime', ['100 mg', '200 mg'], 'Taxim-O Zifi'),
  m('Cefuroxime', ['250 mg', '500 mg'], 'Ceftum'),
  m('Cefpodoxime', ['100 mg', '200 mg']),
  m('Cefalexin', ['250 mg', '500 mg'], 'Phexin cephalexin'),
  m('Ciprofloxacin', ['250 mg', '500 mg'], 'Ciplox'),
  m('Levofloxacin', ['250 mg', '500 mg', '750 mg']),
  m('Ofloxacin', ['200 mg', '400 mg'], 'Zanocin'),
  m('Ofloxacin + ornidazole', ['200 mg + 500 mg'], 'Zenflox-OZ'),
  m('Norfloxacin', ['400 mg'], 'Norflox'),
  m('Doxycycline', ['100 mg']),
  m('Metronidazole', ['200 mg', '400 mg'], 'Flagyl Metrogyl'),
  m('Nitrofurantoin', ['100 mg'], 'Niftran'),
  m('Linezolid', ['600 mg']),
  m('Sulfamethoxazole + trimethoprim', ['800 mg + 160 mg'], 'Septran Bactrim co-trimoxazole'),
  m('Fluconazole', ['50 mg', '150 mg', '200 mg'], 'Forcan'),
  m('Itraconazole', ['100 mg', '200 mg']),
  m('Terbinafine', ['250 mg']),
  m('Aciclovir', ['400 mg', '800 mg'], 'Zovirax acyclovir'),
  m('Oseltamivir', ['75 mg'], 'Tamiflu Fluvir'),
  m('Albendazole', ['400 mg'], 'Zentel deworming'),
  m('Ivermectin', ['6 mg', '12 mg']),
  m('Hydroxychloroquine', ['200 mg', '400 mg'], 'HCQS'),

  // Allergy, cough and lungs
  m('Cetirizine', ['5 mg', '10 mg'], 'Cetzine Okacet'),
  m('Levocetirizine', ['5 mg'], 'Levocet Xyzal'),
  m('Fexofenadine', ['120 mg', '180 mg'], 'Allegra'),
  m('Loratadine', ['10 mg']),
  m('Montelukast', ['5 mg', '10 mg']),
  m('Montelukast + levocetirizine', ['10 mg + 5 mg'], 'Montair-LC Montek-LC'),
  m('Chlorpheniramine', ['4 mg']),
  m('Ambroxol', ['30 mg', '75 mg'], 'cough'),
  m('Salbutamol inhaler', ['100 mcg, 1 puff', '100 mcg, 2 puffs'], 'Asthalin albuterol'),
  m('Budesonide + formoterol inhaler', ['200 mcg + 6 mcg, 1 puff', '200 mcg + 6 mcg, 2 puffs'], 'Foracort Symbicort'),
  m('Tiotropium inhaler', ['18 mcg'], 'Tiova Spiriva'),
  m('Prednisolone', ['5 mg', '10 mg', '20 mg'], 'Wysolone Omnacortil steroid'),
  m('Methylprednisolone', ['4 mg', '8 mg', '16 mg'], 'Medrol steroid'),
  m('Deflazacort', ['6 mg', '12 mg'], 'Defcort steroid'),

  // Stomach and digestion
  m('Pantoprazole', ['20 mg', '40 mg'], 'Pan Pantocid acidity'),
  m('Pantoprazole + domperidone', ['40 mg + 30 mg'], 'Pan-D acidity'),
  m('Omeprazole', ['20 mg', '40 mg'], 'Omez acidity'),
  m('Rabeprazole', ['20 mg'], 'Razo acidity'),
  m('Rabeprazole + domperidone', ['20 mg + 30 mg'], 'Razo-D acidity'),
  m('Esomeprazole', ['20 mg', '40 mg'], 'Nexpro acidity'),
  m('Famotidine', ['20 mg', '40 mg'], 'acidity'),
  m('Domperidone', ['10 mg'], 'Domstal vomiting'),
  m('Ondansetron', ['4 mg', '8 mg'], 'Emeset Vomikind vomiting'),
  m('Loperamide', ['2 mg'], 'loose motions'),
  m('Racecadotril', ['100 mg'], 'Redotil loose motions'),
  m('Oral rehydration salts', ['1 sachet in 1 litre of water'], 'ORS Electral loose motions'),
  m('Dicyclomine', ['10 mg', '20 mg'], 'stomach cramps'),
  m('Hyoscine butylbromide', ['10 mg'], 'Buscopan stomach cramps'),
  m('Drotaverine', ['40 mg', '80 mg'], 'Drotin stomach cramps'),
  m('Lactulose', ['10 ml', '15 ml'], 'Duphalac constipation'),
  m('Bisacodyl', ['5 mg'], 'Dulcolax constipation'),

  // Diabetes and thyroid
  m('Metformin', ['500 mg', '850 mg', '1000 mg'], 'Glycomet sugar'),
  m('Glimepiride', ['1 mg', '2 mg'], 'Amaryl sugar'),
  m('Glimepiride + metformin', ['1 mg + 500 mg', '2 mg + 500 mg'], 'Glycomet-GP sugar'),
  m('Gliclazide', ['40 mg', '80 mg'], 'Diamicron sugar'),
  m('Sitagliptin', ['50 mg', '100 mg'], 'Januvia sugar'),
  m('Vildagliptin', ['50 mg'], 'Galvus sugar'),
  m('Teneligliptin', ['20 mg'], 'sugar'),
  m('Dapagliflozin', ['5 mg', '10 mg'], 'Forxiga sugar'),
  m('Empagliflozin', ['10 mg', '25 mg'], 'Jardiance sugar'),
  m('Levothyroxine', ['25 mcg', '50 mcg', '75 mcg', '100 mcg'], 'Thyronorm Eltroxin thyroid'),

  // Heart, blood pressure and cholesterol
  m('Amlodipine', ['2.5 mg', '5 mg', '10 mg'], 'Amlong Stamlo bp'),
  m('Telmisartan', ['20 mg', '40 mg', '80 mg'], 'Telma bp'),
  m('Telmisartan + amlodipine', ['40 mg + 5 mg'], 'Telma-AM bp'),
  m('Telmisartan + hydrochlorothiazide', ['40 mg + 12.5 mg'], 'Telma-H bp'),
  m('Losartan', ['25 mg', '50 mg'], 'Losar bp'),
  m('Ramipril', ['2.5 mg', '5 mg'], 'Cardace bp'),
  m('Enalapril', ['2.5 mg', '5 mg', '10 mg'], 'Envas bp'),
  m('Lisinopril', ['5 mg', '10 mg', '20 mg'], 'bp'),
  m('Metoprolol', ['25 mg', '50 mg'], 'bp'),
  m('Atenolol', ['25 mg', '50 mg'], 'Aten bp'),
  m('Bisoprolol', ['2.5 mg', '5 mg'], 'Concor bp'),
  m('Propranolol', ['10 mg', '20 mg', '40 mg'], 'Ciplar'),
  m('Hydrochlorothiazide', ['12.5 mg', '25 mg'], 'bp'),
  m('Furosemide', ['20 mg', '40 mg'], 'Lasix'),
  m('Spironolactone', ['25 mg', '50 mg'], 'Aldactone'),
  m('Atorvastatin', ['10 mg', '20 mg', '40 mg'], 'Atorva Storvas cholesterol'),
  m('Rosuvastatin', ['5 mg', '10 mg', '20 mg'], 'Rosuvas cholesterol'),
  m('Aspirin', ['75 mg', '150 mg'], 'Ecosprin'),
  m('Clopidogrel', ['75 mg'], 'Clopilet'),

  // Nerves, sleep and mood
  m('Gabapentin', ['100 mg', '300 mg']),
  m('Pregabalin', ['75 mg', '150 mg']),
  m('Amitriptyline', ['10 mg', '25 mg']),
  m('Betahistine', ['8 mg', '16 mg'], 'Vertin giddiness'),
  m('Cinnarizine', ['25 mg'], 'Stugeron giddiness'),
  m('Sumatriptan', ['50 mg'], 'migraine'),
  m('Escitalopram', ['5 mg', '10 mg']),
  m('Sertraline', ['25 mg', '50 mg']),
  m('Clonazepam', ['0.25 mg', '0.5 mg']),
  m('Alprazolam', ['0.25 mg', '0.5 mg']),

  // Vitamins, skin and others
  m('Ferrous ascorbate + folic acid', ['100 mg + 1.5 mg'], 'Orofer-XT iron'),
  m('Folic acid', ['5 mg']),
  m('Calcium carbonate + vitamin D3', ['500 mg + 250 IU'], 'Shelcal'),
  m('Cholecalciferol (vitamin D3)', ['60000 IU'], 'sachet'),
  m('Methylcobalamin (vitamin B12)', ['500 mcg', '1500 mcg']),
  m('Mupirocin ointment', ['2%, thin layer'], 'skin'),
  m('Clotrimazole cream', ['1%, thin layer'], 'skin fungal'),
  m('Tranexamic acid', ['500 mg'], 'bleeding'),
  m('Norethisterone', ['5 mg'], 'Primolut-N periods'),
  m('Tamsulosin', ['0.4 mg'], 'prostate'),
]);

/** Taps that write out how often to take a medicine: morning-afternoon-night. */
export const TIMINGS = Object.freeze([
  { label: '1-0-0', hint: 'Morning', value: '1-0-0 (morning)' },
  { label: '0-0-1', hint: 'Night', value: '0-0-1 (night)' },
  { label: '1-0-1', hint: 'Morning, night', value: '1-0-1 (morning and night)' },
  { label: '1-1-1', hint: 'Three times', value: '1-1-1 (morning, afternoon and night)' },
  { label: 'When needed', value: 'As needed' },
  { label: 'Once a week', value: 'Once a week' },
]);

export const DURATIONS = Object.freeze(
  [3, 5, 7, 10, 15, 30].map((days) => ({ label: `${days} days`, value: `${days} days` }))
);

export const FOOD_TIMINGS = Object.freeze(
  ['Before food', 'After food'].map((value) => ({ label: value, value }))
);

/** Offered until the doctor has prescribed enough for MedAssist to know their usual medicines. */
export const STARTER_MEDICINES = Object.freeze([
  { name: 'Paracetamol', dosage: '650 mg', frequency: 'As needed', duration: '3 days', instructions: 'For fever or body ache' },
  { name: 'Cetirizine', dosage: '10 mg', frequency: '0-0-1 (night)', duration: '7 days', instructions: 'May cause drowsiness' },
  { name: 'Azithromycin', dosage: '500 mg', frequency: '1-0-0 (morning)', duration: '3 days', instructions: 'Before food' },
  { name: 'Amoxicillin', dosage: '500 mg', frequency: '1-1-1 (morning, afternoon and night)', duration: '5 days', instructions: 'After food' },
  { name: 'Ibuprofen', dosage: '400 mg', frequency: '1-0-1 (morning and night)', duration: '4 days', instructions: 'After food' },
]);
