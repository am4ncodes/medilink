// Flagship product content: non-invasive anemia screening.
export const SCAN_REGIONS = [
  {
    id: 'eyelid', name: 'Lower eyelid', tip: 'Pull your lower eyelid down gently and let the camera focus on the inner pink area — pallor here strongly reflects hemoglobin.',
    icon: 'Eye',
  },
  {
    id: 'nail', name: 'Fingernail beds', tip: 'Rest your fingertips against a white surface in even light. Pale nail beds can indicate reduced hemoglobin.',
    icon: 'Hand',
  },
  {
    id: 'skin', name: 'Skin crease', tip: 'Show the palm-side crease of your hand. Less sun exposure makes this area a reliable pallor signal.',
    icon: 'ScanLine',
  },
];

// WHO anemia severity bands (hemoglobin g/dL, general adult reference)
export const HB_BANDS = [
  { min: 12, level: 'No anemia', tone: 'good', advice: 'Your reading is within the normal range. Keep up routine check-ups and an iron-rich diet.' },
  { min: 10, level: 'Mild anemia', tone: 'warn', advice: 'Might indicate mild anemia. Consider iron-rich foods (leafy greens, legumes, red meat) and share this result with a clinician.' },
  { min: 8, level: 'Moderate anemia', tone: 'bad', advice: 'This range suggests moderate anemia. Please book a confirmatory blood test with a provider soon.' },
  { min: 0, level: 'Severe anemia', tone: 'bad', advice: 'This reading suggests significant anemia. Seek medical care promptly for confirmatory testing and treatment.' },
];

export const bandFor = (hb) => HB_BANDS.find((b) => hb >= b.min);

export const SCAN_STEPS = [
  ['Point', 'Open the scanner and choose eyelid, nail beds, or skin — no equipment needed beyond your phone camera.'],
  ['Capture', 'The app guides framing and lighting, then captures the image in about 30 seconds.'],
  ['Understand', 'Computer-vision models estimate pallor signals and return a hemoglobin-range screen with next-step guidance.'],
];

export const ANEMIA_STATS = [
  ['~30%', 'of the global population lives with anemia (WHO)'],
  ['40%', 'of children under 5 and 37% of pregnant women affected worldwide'],
  ['0', 'needles required for a MediLink screening'],
];

export const SCAN_FAQS = [
  ['How accurate is camera-based screening?', 'Published research on photoplethysmography and conjunctiva-pallor models reports useful screening sensitivity, but results are indicative only. A confirmatory CBC blood test remains the clinical standard.'],
  ['Who benefits most?', 'Mass screening groups: children, pregnant women, schools, rural clinics and workplace programs — anywhere blood-draw logistics are impractical.'],
  ['What affects my reading?', 'Low light, heavy eye makeup, colored contacts, cold hands (poor circulation) and some filters can skew pallor signals. Scan in daylight, without filters.'],
  ['Is my photo stored?', 'In this demo, images stay on your device and only the numeric result is saved locally. In production, images would be encrypted in transit and at rest, processed per your consent settings.'],
  ['Is this a diagnosis?', 'No. MediLink screening is a triage and awareness tool. Only laboratory testing ordered by a clinician can diagnose anemia.'],
];
