// Pricing catalog. Prices in USD/month; annual = 2 months free. Wire checkout to Stripe/Billing API later.
export const ANNUAL_DISCOUNT = 0.17;

export const plans = [
  {
    id: 'starter', name: 'Starter', tagline: 'For solo practitioners getting online.',
    monthly: 0,
    features: ['1 provider seat', '50 screening scans/mo', 'Online booking & reminders', 'Basic patient records', 'Community support'],
    cta: 'Start free',
  },
  {
    id: 'practice', name: 'Practice', tagline: 'For growing clinics and care teams.',
    monthly: 79, popular: true,
    features: ['Up to 15 provider seats', '5,000 screening scans/mo', 'Telehealth visits included', 'E-prescribing & labs', 'Billing & claims basics', 'Priority support'],
    cta: 'Start 14-day trial',
  },
  {
    id: 'enterprise', name: 'Enterprise', tagline: 'Mass-screening programs at any scale.',
    monthly: 249,
    features: ['Unlimited seats, locations & scans', 'Bulk campaign mode (schools, clinics)', 'FHIR R4 interoperability', 'Custom workflows & APIs', 'SSO, SCIM & audit exports', 'Dedicated success manager'],
    cta: 'Talk to sales',
  },
];

export const compareRows = [
  ['Provider seats', '1', 'Up to 15', 'Unlimited'],
  ['Telehealth visits', '—', 'Included', 'Included'],
  ['E-prescribing & labs', '—', '✓', '✓'],
  ['Billing & claims', '—', 'Basics', 'Full RCM'],
  ['FHIR R4 APIs', '—', 'Read-only', 'Full read/write'],
  ['SSO / SCIM', '—', '—', '✓'],
  ['Support', 'Community', 'Priority', 'Dedicated CSM'],
];
