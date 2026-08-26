// Provider directory seed data. Replace with GET /api/providers — shape matches a realistic response.
export const SPECIALTIES = ['All', 'Cardiology', 'Dermatology', 'Neurology', 'Pediatrics', 'Orthopedics', 'Psychiatry'];

export const providers = [
  {
    id: 'dr-maya-chen', name: 'Dr. Maya Chen', specialty: 'Cardiology', rating: 4.9, reviewsCount: 214,
    price: 120, exp: '14 yrs', city: 'Austin, TX', modes: ['Video', 'In-person'], languages: ['English', 'Mandarin'],
    education: ['MD — UT Southwestern', 'Fellowship — Cleveland Clinic'],
    bio: 'Interventional cardiologist focused on preventive care, hypertension management and post-procedure recovery planning.',
    reviews: [
      { by: 'Priya S.', stars: 5, text: 'Explained my echo results clearly and built a plan I could actually follow.' },
      { by: 'Marcus T.', stars: 5, text: 'Zero waiting. Telehealth follow-up was seamless.' },
    ],
  },
  {
    id: 'dr-james-okafor', name: 'Dr. James Okafor', specialty: 'Internal Medicine', rating: 4.8, reviewsCount: 187,
    price: 95, exp: '11 yrs', city: 'Austin, TX', modes: ['Video', 'In-person'], languages: ['English', 'Igbo'],
    education: ['MD — Johns Hopkins', 'Residency — Mass General'],
    bio: 'Primary care physician with a focus on chronic disease management and preventive screening programs.',
    reviews: [
      { by: 'Lena K.', stars: 4, text: 'Thorough and unhurried. Labs were explained same-day.' },
    ],
  },
  {
    id: 'dr-sara-haddad', name: 'Dr. Sara Haddad', specialty: 'Dermatology', rating: 4.7, reviewsCount: 156,
    price: 110, exp: '9 yrs', city: 'Round Rock, TX', modes: ['Video', 'In-person'], languages: ['English', 'Arabic'],
    education: ['MD — Baylor College of Medicine'],
    bio: 'Medical and surgical dermatology, with special interest in teledermatology and skin cancer screening.',
    reviews: [{ by: 'Tom R.', stars: 5, text: 'Photo-based triage saved me a trip. Prescription arrived same afternoon.' }],
  },
  {
    id: 'dr-emily-novak', name: 'Dr. Emily Novak', specialty: 'Pediatrics', rating: 4.9, reviewsCount: 301,
    price: 85, exp: '12 yrs', city: 'Cedar Park, TX', modes: ['Video', 'In-person'], languages: ['English', 'Spanish'],
    education: ['MD — Baylor College of Medicine', 'Residency — Texas Children\'s'],
    bio: 'Pediatrician supporting newborn care, developmental milestones and family-centered asthma plans.',
    reviews: [{ by: 'Ana G.', stars: 5, text: 'Wonderful with anxious kids. We never feel rushed.' }],
  },
  {
    id: 'dr-robert-iyengar', name: 'Dr. Robert Iyengar', specialty: 'Neurology', rating: 4.6, reviewsCount: 98,
    price: 150, exp: '17 yrs', city: 'Austin, TX', modes: ['Video', 'In-person'], languages: ['English', 'Tamil'],
    education: ['MD — Stanford School of Medicine'],
    bio: 'Neurologist specializing in headache medicine, epilepsy and neurophysiology diagnostics.',
    reviews: [{ by: 'Dana W.', stars: 4, text: 'Migraine protocol finally reduced my episodes.' }],
  },
  {
    id: 'dr-alana-reyes', name: 'Dr. Alana Reyes', specialty: 'Orthopedics', rating: 4.7, reviewsCount: 132,
    price: 135, exp: '10 yrs', city: 'Austin, TX', modes: ['In-person'], languages: ['English', 'Spanish'],
    education: ['DO — Kirksville College of Osteopathic Medicine'],
    bio: 'Sports medicine and joint preservation, with structured pre- and post-op rehabilitation pathways.',
    reviews: [{ by: 'Chris B.', stars: 5, text: 'Knee arthroscopy went perfectly; PT plan was excellent.' }],
  },
  {
    id: 'dr-noah-feldman', name: 'Dr. Noah Feldman', specialty: 'Psychiatry', rating: 4.8, reviewsCount: 176,
    price: 160, exp: '13 yrs', city: 'Remote', modes: ['Video'], languages: ['English', 'Hebrew'],
    education: ['MD — Yale School of Medicine'],
    bio: 'Adult psychiatry with integrated therapy referrals and careful, evidence-based medication management.',
    reviews: [{ by: 'Jules P.', stars: 5, text: 'Listens deeply. Medication changes were gradual and well-explained.' }],
  },
  {
    id: 'dr-grace-lee', name: 'Dr. Grace Lee', specialty: 'Cardiology', rating: 4.8, reviewsCount: 143,
    price: 125, exp: '8 yrs', city: 'San Antonio, TX', modes: ['Video', 'In-person'], languages: ['English', 'Korean'],
    education: ['MD — Perelman School of Medicine'],
    bio: 'Non-invasive cardiologist focused on women\'s cardiovascular health and cardiac imaging.',
    reviews: [{ by: 'Rosa M.', stars: 5, text: 'Detailed, kind and organized follow-up.' }],
  },
];

export function initialsOf(name) {
  return name.replace(/^Dr\.?\s*/i, '').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}
