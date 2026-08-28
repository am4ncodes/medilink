// Static marketing + informational content.

export const features = [
  { t: 'AI Anemia Screening', cat: 'Patients', d: 'Flagship: smartphone-camera analysis of eyelid, nail beds or skin estimates hemoglobin signals in 30 seconds — needle-free mass screening for children and pregnant women.', icon: 'ScanLine' },
  { t: 'Smart Appointments', cat: 'Patients', d: 'Book, reschedule, or cancel appointments instantly with real-time availability. Get WhatsApp reminders, video visit links, and calendar sync.', icon: 'Calendar' },
  { t: 'Telehealth Visits', cat: 'Patients', d: 'HD video consultations with screen sharing, prescription delivery, and automatic visit summaries. Works on low bandwidth connections.', icon: 'Video' },
  { t: 'Digital Health Records', cat: 'Patients', d: 'ABDM-linked health records accessible anywhere. Lab reports, prescriptions, imaging, and visit summaries — all in one secure portal.', icon: 'FileText' },
  { t: 'E-Prescriptions', cat: 'Providers', d: 'Generate digital prescriptions with drug interaction checks, dosage guidance, and direct pharmacy integration for home delivery.', icon: 'Pill' },
  { t: 'Provider Dashboard', cat: 'Providers', d: 'Clinical workflows with patient queues, real-time scheduling, consultation notes, revenue tracking, and performance analytics.', icon: 'LayoutDashboard' },
  { t: 'Lab Integration', cat: 'Providers', d: 'Direct integration with diagnostic labs for test ordering, report retrieval, and critical value alerts. Supports major chains across India.', icon: 'TestTube' },
  { t: 'UPI & Insurance Billing', cat: 'Providers', d: 'Accept payments via UPI, cards, and wallets. Process insurance claims with real-time eligibility checks and pre-authorization.', icon: 'CreditCard' },
  { t: 'Multi-Location Management', cat: 'Enterprise', d: 'Manage multiple clinics, hospitals, and outreach centers from a single admin console with centralized reporting.', icon: 'Building2' },
  { t: 'ABDM Integration', cat: 'Platform', d: 'Full ABDM (Ayushman Bharat Digital Mission) compliance with Health ID creation, consent management, and health record sharing.', icon: 'Shield' },
  { t: 'AI Clinical Assistance', cat: 'Platform', d: 'Symptom analysis, differential diagnosis suggestions, treatment protocol recommendations, and clinical decision support — all with human oversight.', icon: 'Sparkles' },
  { t: 'Population Health Analytics', cat: 'Enterprise', d: 'Disease surveillance, screening program analytics, immunization tracking, and public health reporting dashboards.', icon: 'BarChart3' },
];

export const FEATURE_CATS = ['All', 'Patients', 'Providers', 'Enterprise', 'Platform'];

export const pageContent = {
  '/about': {
    title: 'About MediLink',
    lead: 'We connect patients, clinicians, and health systems through one interoperable care platform — built for India.',
    heading: 'Our mission',
    body: [
      'MediLink began with a simple observation: India\'s healthcare brilliance is disconnected by fragmented software. Our mission is to make quality healthcare accessible, affordable, and connected for every Indian.',
      'Founded in 2023, we now support care teams across private clinics, multi-speciality hospitals, and public health programs in 28 states.',
    ],
    bullets: ['ABDM-compliant by default', 'Clinician-led product design', 'Privacy-first, built for India\'s Digital Health Ecosystem'],
    cta: { label: 'Meet our team', to: '/careers' },
  },
  '/services': {
    title: 'Services',
    lead: 'Digital health infrastructure for every stage of the care journey.',
    heading: 'What we deliver',
    body: [
      'From OPD scheduling and teleconsultation to lab integration and insurance billing, MediLink brings fragmented workflows into a coherent platform.',
      'Every engagement includes implementation support, staff training, and measurable adoption milestones.',
    ],
    bullets: ['OPD & telehealth deployment', 'Lab & pharmacy integration', 'Revenue-cycle optimization', 'Population health analytics'],
    cta: { label: 'Talk to our team', to: '/contact' },
  },
  '/enterprises': {
    title: 'For Enterprises',
    lead: 'Healthcare infrastructure built to operate at scale across India.',
    heading: 'Govern everything from one console',
    body: [
      'Manage multiple locations, automate workflows, connect systems, measure outcomes and run population-level operations with confidence.',
    ],
    bullets: ['Centralized RBAC & audit logging', 'Cross-location capacity planning', 'Insurance & government scheme billing', 'White-label patient portals'],
    cta: { label: 'View pricing', to: '/pricing' },
  },
  '/testimonials': {
    title: 'Case Studies',
    lead: 'Connected workflows, measurable operational improvements.',
    heading: 'Outcomes from the field',
    body: ['A selection of customer stories and implementation metrics from across India.'],
    bullets: ['Apollo Clinic Network: −42% no-show rate in 6 months', 'Narayana Health: 3× faster OPD intake', 'Rainbow Children\'s: +28% bed utilization'],
    cta: { label: 'Request full report', to: '/contact' },
  },
  '/resources': {
    title: 'Resources',
    lead: 'Healthcare technology, interoperability and operations insights.',
    heading: 'Guides for every audience',
    body: ['Practical guides for patients, providers and healthcare leaders navigating digital transformation in India.'],
    bullets: ['The ABDM readiness checklist', 'Reducing OPD no-shows with smart reminders', 'A patient\'s guide to digital health records'],
    cta: { label: 'Get updates', to: '/contact' },
  },
  '/help': {
    title: 'Help Center',
    lead: 'Support for MediLink users and administrators.',
    heading: 'Popular topics',
    body: ['Search common topics, authentication guidance, onboarding resources and support pathways.'],
    bullets: ['Resetting your password securely', 'Joining a video consultation', 'Managing notification preferences', 'Linking your ABHA Health ID'],
    cta: { label: 'Open a support ticket', to: '/contact' },
  },
  '/careers': {
    title: 'Careers',
    lead: 'Build the infrastructure that makes Indian healthcare work better.',
    heading: 'Open teams',
    body: ['We hire across engineering, clinical informatics, product, security and operations — hybrid offices in Bangalore, Mumbai & Delhi.'],
    bullets: ['Senior Frontend Engineer (React)', 'Clinical Informatics Specialist', 'Security Engineer (Compliance)', 'Implementation Manager'],
    cta: { label: 'Introduce yourself', to: '/contact' },
  },
  '/privacy': {
    title: 'Privacy Policy',
    lead: 'Your health data deserves clear, understandable privacy controls.',
    heading: 'How we handle data',
    body: [
      'We collect the minimum data required to deliver the service, never sell personal health information, and encrypt data in transit and at rest.',
      'Compliant with India\'s Digital Personal Data Protection Act (DPDPA) and ABDM consent framework.',
    ],
    bullets: ['Data minimization by default', 'Right to access & deletion requests', 'Consent-based data sharing per ABDM framework'],
    cta: { label: 'Data rights requests', to: '/contact' },
  },
  '/terms': {
    title: 'Terms of Service',
    lead: 'Terms governing use of MediLink services.',
    heading: 'The essentials',
    body: ['These terms govern your use of MediLink platform and services, subject to applicable Indian law.'],
    bullets: ['Acceptable use', 'Service availability & SLAs', 'Liability and dispute resolution'],
    cta: { label: 'Questions?', to: '/contact' },
  },
  '/hipaa': {
    title: 'Compliance & Security',
    lead: 'Security controls designed to support regulated healthcare workflows in India.',
    heading: 'Controls overview',
    body: ['MediLink implements comprehensive security controls aligned with ABDM guidelines, DPDPA requirements, and international standards.'],
    bullets: ['Encryption in transit (TLS 1.3) & at rest (AES-256)', 'Immutable audit trails', 'Annual third-party penetration testing', 'ABDM-certified data handling'],
    cta: { label: 'Request security packet', to: '/contact' },
  },
  '/gdpr': {
    title: 'Data Rights',
    lead: 'Tools for data subject requests and privacy workflows under Indian law.',
    heading: 'Your rights',
    body: ['Under the Digital Personal Data Protection Act (DPDPA), you have comprehensive rights over your personal health data.'],
    bullets: ['Access & portability', 'Rectification', 'Erasure', 'Consent withdrawal'],
    cta: { label: 'Submit a request', to: '/contact' },
  },
};

// Admin analytics seed data
export const ADMIN_SEED = {
  stats: [
    ['Screenings today', '1,247', '+52%', 'ScanLine'],
    ['Appointments today', '856', '+18%', 'Calendar'],
    ['Revenue MTD', '₹48.2L', '+23%', 'IndianRupee'],
    ['Avg wait time', '8 min', '−24%', 'Clock'],
  ],
  weekly: [['Mon', 342], ['Tue', 468], ['Wed', 395], ['Thu', 510], ['Fri', 473], ['Sat', 288], ['Sun', 141]],
  revenue: [['Jan', 28], ['Feb', 31], ['Mar', 35], ['Apr', 38], ['May', 41], ['Jun', 44], ['Jul', 47], ['Aug', 48]],
  plans: [['Practice', 58], ['Enterprise', 27], ['Starter', 15]],
};
