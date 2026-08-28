// Pricing catalog. Prices in INR/month; annual = 2 months free. Wire checkout to Razorpay/API later.
export const ANNUAL_DISCOUNT = 0.17;
export const CURRENCY = '₹';

export const plans = [
  {
    id: 'starter', name: 'Starter', tagline: 'For solo practitioners getting started.',
    monthly: 0,
    features: ['1 provider seat', '50 screening scans/mo', 'Online booking & reminders', 'Basic patient records', 'WhatsApp notifications', 'Community support'],
    cta: 'Start free',
  },
  {
    id: 'practice', name: 'Practice', tagline: 'For growing clinics and care teams.',
    monthly: 4999, popular: true,
    features: ['Up to 15 provider seats', '5,000 screening scans/mo', 'Telehealth visits included', 'E-prescriptions & lab orders', 'UPI & card payments', 'Billing & insurance claims', 'ABDM health ID integration', 'Priority support'],
    cta: 'Start 14-day trial',
  },
  {
    id: 'enterprise', name: 'Enterprise', tagline: 'For hospital chains & mass-screening programs.',
    monthly: 14999,
    features: ['Unlimited seats, locations & scans', 'Bulk campaign mode (schools, PHCs)', 'ABDM FHIR R4 interoperability', 'Custom workflows & APIs', 'SSO, SCIM & audit exports', 'Aadhaar-based patient verification', 'Dedicated success manager'],
    cta: 'Talk to sales',
  },
];

export const compareRows = [
  ['Provider seats', '1', 'Up to 15', 'Unlimited'],
  ['Telehealth visits', '—', 'Included', 'Included'],
  ['E-prescriptions & labs', '—', '✓', '✓'],
  ['Billing & insurance', '—', 'Basics', 'Full RCM'],
  ['ABDM / FHIR R4 APIs', '—', 'Read-only', 'Full read/write'],
  ['SSO / SCIM', '—', '—', '✓'],
  ['Aadhaar verification', '—', '—', '✓'],
  ['UPI payment gateway', '—', '✓', '✓'],
  ['Support', 'Community', 'Priority', 'Dedicated CSM'],
];
