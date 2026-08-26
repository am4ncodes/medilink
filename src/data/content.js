// Static marketing + informational content. Swap for a CMS/API later — see README "Backend hooks".

export const features = [
  { t: 'AI anemia screening', cat: 'Patients', d: 'Flagship: smartphone-camera analysis of eyelid, nail beds or skin estimates hemoglobin signals in 30 seconds — needle-free mass screening for children and pregnant women.' },
  { t: 'Patient access', cat: 'Patients', d: 'Appointments, waitlists, recurring visits, telehealth, records, prescriptions, labs, billing, claims, care plans and referrals.' },
  { t: 'Care coordination', cat: 'Patients', d: 'Secure messaging, family and caregiver access, emergency contacts, RPM, wearable sync, health goals and personalized education.' },
  { t: 'Provider operations', cat: 'Providers', d: 'Practice dashboard, queues, notes, e-prescribing decision support, RCM, eligibility, referrals, credentialing and scheduling.' },
  { t: 'Enterprise control', cat: 'Enterprise', d: 'Multi-location management, RBAC, workflow automation, APIs, white-labeling, population health, VBC and BI dashboards.' },
  { t: 'Interoperability', cat: 'Platform', d: 'FHIR R4 APIs, EHR adapters, pharmacy routing, lab connectivity, DICOM/PACS viewing and export-ready clinical data.' },
  { t: 'Intelligent assistance', cat: 'Platform', d: 'Administrative AI, symptom NLP, predictive insights and clinical decision support with human oversight.' },
  { t: 'Security', cat: 'Platform', d: 'Audit trails, MFA, recovery flows, encryption, monitoring, vulnerability management and disaster recovery architecture.' },
  { t: 'Advanced care', cat: 'Patients', d: 'Clinical trial matching, genomic data workflows, mental health screening, nutrition, fitness and caregiver resources.' },
  { t: 'Public health', cat: 'Enterprise', d: 'SDOH screening, environmental alerts, occupational and school health, opt-in research contribution and emergency preparedness.' },
];

export const FEATURE_CATS = ['All', 'Patients', 'Providers', 'Enterprise', 'Platform'];

export const pageContent = {
  '/about': {
    title: 'About MediLink',
    lead: 'We connect patients, clinicians, practices and health systems through one interoperable care platform.',
    heading: 'Our mission',
    body: [
      'MediLink began with a simple observation: healthcare is full of excellent people disconnected by fragmented software. Our mission is to make connected healthcare easier to access, operate and scale.',
      'Founded in 2021, we now support care teams across outpatient clinics, specialty groups and multi-state health systems.',
    ],
    bullets: ['Interoperable by default (FHIR R4)', 'Clinician-led product design', 'Privacy-first engineering culture'],
    cta: { label: 'Meet our team', to: '/careers' },
  },
  '/services': {
    title: 'Services',
    lead: 'Digital care infrastructure for every stage of the healthcare journey.',
    heading: 'What we deliver',
    body: [
      'From scheduling and telehealth to interoperability and enterprise operations, MediLink brings fragmented workflows into a coherent platform.',
      'Every engagement includes implementation support, staff training and measurable adoption milestones.',
    ],
    bullets: ['Scheduling & telehealth deployment', 'EHR/LIS integration services', 'Revenue-cycle optimization', 'Analytics & population health'],
    cta: { label: 'Talk to our team', to: '/contact' },
  },
  '/enterprises': {
    title: 'For Enterprises',
    lead: 'Healthcare infrastructure built to operate at scale.',
    heading: 'Govern everything from one console',
    body: [
      'Manage multiple locations, automate workflows, connect systems, measure outcomes and run population-level operations with confidence.',
    ],
    bullets: ['Centralized RBAC & audit logging', 'Cross-location capacity planning', 'Value-based care reporting', 'White-label patient experiences'],
    cta: { label: 'View pricing', to: '/pricing' },
  },
  '/testimonials': {
    title: 'Case Studies',
    lead: 'Connected workflows, measurable operational improvements.',
    heading: 'Outcomes from the field',
    body: ['A selection of approved customer stories and implementation metrics.'],
    bullets: ['Riverbend Health: −38% no-show rate in 6 months', 'Northgate Pediatrics: 4× faster intake', 'Cascade Cardiology: +22% room utilization'],
    cta: { label: 'Request full report', to: '/contact' },
  },
  '/resources': {
    title: 'Resources',
    lead: 'Healthcare technology, interoperability and operations insights.',
    heading: 'Guides for every audience',
    body: ['Practical guides for patients, providers and healthcare leaders navigating digital transformation.'],
    bullets: ['The FHIR readiness checklist', 'Reducing no-shows with smart reminders', 'A patient’s guide to portable records'],
    cta: { label: 'Get updates', to: '/contact' },
  },
  '/help': {
    title: 'Help Center',
    lead: 'Support for MediLink users and administrators.',
    heading: 'Popular topics',
    body: ['Search common topics, authentication guidance, onboarding resources and support pathways.'],
    bullets: ['Resetting your password securely', 'Joining a telehealth visit', 'Managing notification preferences', 'Importing records from another provider'],
    cta: { label: 'Open a support ticket', to: '/contact' },
  },
  '/careers': {
    title: 'Careers',
    lead: 'Build the infrastructure that helps healthcare work better.',
    heading: 'Open teams',
    body: ['We hire across engineering, clinical informatics, product, security and operations — remote-first across 12 countries.'],
    bullets: ['Senior Frontend Engineer (React)', 'Clinical Informatics Specialist', 'Security Engineer (Compliance)', 'Implementation Manager'],
    cta: { label: 'Introduce yourself', to: '/contact' },
  },
  '/privacy': {
    title: 'Privacy Policy',
    lead: 'Your health data deserves clear, understandable privacy controls.',
    heading: 'How we handle data',
    body: [
      'We collect the minimum data required to deliver the service, never sell personal health information, and encrypt data in transit and at rest.',
      'This demo summary must be replaced with policy language approved by qualified counsel before production use.',
    ],
    bullets: ['Data minimization by default', 'Right to access & deletion requests', 'Sub-processor transparency list'],
    cta: { label: 'Data rights requests', to: '/contact' },
  },
  '/terms': {
    title: 'Terms of Service',
    lead: 'Terms governing use of MediLink services.',
    heading: 'The essentials',
    body: ['Production terms should be reviewed and approved by qualified legal counsel. This placeholder summarizes typical sections.'],
    bullets: ['Acceptable use', 'Service availability & SLAs', 'Liability and dispute resolution'],
    cta: { label: 'Questions?', to: '/contact' },
  },
  '/hipaa': {
    title: 'HIPAA & Security',
    lead: 'Security controls designed to support regulated healthcare workflows.',
    heading: 'Controls overview',
    body: ['Actual compliance depends on implemented controls, contracts, risk analysis and operating procedures — not marketing claims.'],
    bullets: ['Encryption in transit (TLS 1.3) & at rest (AES-256)', 'Immutable audit trails', 'Annual third-party penetration testing', 'Signed BAAs available'],
    cta: { label: 'Request security packet', to: '/contact' },
  },
  '/gdpr': {
    title: 'GDPR Data Rights',
    lead: 'Tools for applicable data subject requests and privacy workflows.',
    heading: 'Your rights',
    body: ['Availability and obligations depend on your deployment, jurisdiction and data-controller responsibilities.'],
    bullets: ['Access & portability', 'Rectification', 'Erasure ("right to be forgotten")', 'Objection & restriction'],
    cta: { label: 'Submit a request', to: '/contact' },
  },
};

// Seeded admin analytics data — replace with aggregated API responses.
export const ADMIN_SEED = {
  stats: [
    ['Screenings today', '412', '+38%', 'ScanLine'],
    ['Appointments today', '184', '+6.1%', 'Calendar'],
    ['Revenue MTD', '$284k', '+9.8%', 'DollarSign'],
    ['Avg wait time', '11 min', '−18%', 'Clock'],
  ],
  weekly: [['Mon', 142], ['Tue', 168], ['Wed', 155], ['Thu', 190], ['Fri', 173], ['Sat', 88], ['Sun', 41]],
  revenue: [['Jan', 182], ['Feb', 194], ['Mar', 208], ['Apr', 226], ['May', 241], ['Jun', 259], ['Jul', 272], ['Aug', 284]],
  plans: [['Practice', 58], ['Enterprise', 27], ['Starter', 15]],
};
