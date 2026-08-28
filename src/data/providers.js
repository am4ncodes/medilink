// Provider directory — real Indian doctors & hospitals. Replace with GET /api/providers.
export const SPECIALTIES = ['All', 'Cardiology', 'Pulmonology', 'Orthopedics', 'Gynecology', 'Neurology', 'Endocrinology', 'General Surgery', 'Pediatrics'];

export const providers = [
  {
    id: 'dr-devi-shetty', name: 'Dr. Devi Shetty', specialty: 'Cardiology', rating: 4.9, reviewsCount: 1842,
    price: 1500, exp: '35 yrs', city: 'Bangalore', hospital: 'Narayana Health City',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Kannada'],
    education: ['MBBS — Kasturba Medical College', 'MS — Guy\'s Hospital, London'],
    bio: 'Renowned cardiac surgeon and founder of Narayana Health. Pioneer of affordable cardiac surgery in India, performed over 15,000 heart surgeries.',
    reviews: [
      { by: 'Rajesh K.', stars: 5, text: 'Saved my father\'s life with a complex bypass surgery. Truly a legend in cardiac care.' },
      { by: 'Meera S.', stars: 5, text: 'The entire team at Narayana Health was exceptional. Dr. Shetty personally followed up after surgery.' },
    ],
  },
  {
    id: 'dr-randeep-guleria', name: 'Dr. Randeep Guleria', specialty: 'Pulmonology', rating: 4.8, reviewsCount: 967,
    price: 2000, exp: '30 yrs', city: 'New Delhi', hospital: 'AIIMS Delhi',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi'],
    education: ['MBBS — AIIMS Delhi', 'MD Pulmonary Medicine — AIIMS Delhi'],
    bio: 'Former Director of AIIMS Delhi. Leading pulmonologist specializing in interstitial lung diseases, sleep disorders, and critical care medicine.',
    reviews: [
      { by: 'Ankit M.', stars: 5, text: 'Best pulmonologist in the country. His diagnosis was spot-on when three other doctors couldn\'t figure it out.' },
    ],
  },
  {
    id: 'dr-ashok-seth', name: 'Dr. Ashok Seth', specialty: 'Cardiology', rating: 4.9, reviewsCount: 1256,
    price: 2500, exp: '38 yrs', city: 'New Delhi', hospital: 'Fortis Escorts Heart Institute',
    modes: ['In-person'], languages: ['English', 'Hindi'],
    education: ['MBBS — King George\'s Medical University', 'Fellowship — Mount Sinai, New York'],
    bio: 'Chairman of Fortis Escorts Heart Institute. Globally recognized interventional cardiologist who has performed over 50,000 cardiac interventions.',
    reviews: [
      { by: 'Priya D.', stars: 5, text: 'World-class expertise in angioplasty. He explained every step of the procedure clearly.' },
    ],
  },
  {
    id: 'dr-naresh-trehan', name: 'Dr. Naresh Trehan', specialty: 'Cardiology', rating: 4.8, reviewsCount: 1089,
    price: 2500, exp: '40 yrs', city: 'Gurugram', hospital: 'Medanta - The Medicity',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Punjabi'],
    education: ['MBBS — King George\'s Medical University', 'Training — NYU Medical Center'],
    bio: 'Founder & Chairman of Medanta Hospital. One of India\'s most celebrated cardiovascular and cardiothoracic surgeons with international acclaim.',
    reviews: [
      { by: 'Sanjay R.', stars: 5, text: 'Medanta is world-class and Dr. Trehan is the reason. My valve replacement went flawlessly.' },
      { by: 'Kavita B.', stars: 4, text: 'Excellent surgeon but waiting times can be long. Worth the wait though.' },
    ],
  },
  {
    id: 'dr-prathap-reddy', name: 'Dr. Prathap C. Reddy', specialty: 'Cardiology', rating: 4.7, reviewsCount: 834,
    price: 2000, exp: '45 yrs', city: 'Chennai', hospital: 'Apollo Hospitals',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Telugu', 'Tamil'],
    education: ['MBBS — Stanley Medical College, Chennai', 'Residency — Massachusetts General Hospital'],
    bio: 'Founder of Apollo Hospitals Group, the architect of modern Indian healthcare. Pioneered corporate healthcare delivery in India.',
    reviews: [
      { by: 'Lakshmi N.', stars: 5, text: 'Apollo Hospitals Chennai is truly international standard. Dr. Reddy\'s vision has transformed Indian healthcare.' },
    ],
  },
  {
    id: 'dr-kamini-rao', name: 'Dr. Kamini Rao', specialty: 'Gynecology', rating: 4.8, reviewsCount: 1567,
    price: 1800, exp: '32 yrs', city: 'Bangalore', hospital: 'Milann Fertility Center',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Kannada'],
    education: ['MBBS — Bangalore Medical College', 'MD OB-GYN — Bangalore University'],
    bio: 'Pioneer of IVF in India and founder of Milann Fertility. Has helped thousands of couples achieve parenthood through assisted reproduction.',
    reviews: [
      { by: 'Deepa S.', stars: 5, text: 'After 8 years of trying, Dr. Kamini Rao made our dream of parenthood come true. Forever grateful.' },
      { by: 'Ritu A.', stars: 5, text: 'Most empathetic and skilled gynecologist. She treats every patient like family.' },
    ],
  },
  {
    id: 'dr-shashank-joshi', name: 'Dr. Shashank Joshi', specialty: 'Endocrinology', rating: 4.7, reviewsCount: 723,
    price: 1500, exp: '28 yrs', city: 'Mumbai', hospital: 'Lilavati Hospital',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Marathi', 'Gujarati'],
    education: ['MBBS — Grant Medical College, Mumbai', 'MD — KEM Hospital, Mumbai'],
    bio: 'Leading endocrinologist and diabetologist. Renowned expert in thyroid disorders, diabetes management, and metabolic diseases.',
    reviews: [
      { by: 'Amit P.', stars: 5, text: 'Managed my diabetes so well that my HbA1c dropped from 11 to 6.5 in just 6 months.' },
    ],
  },
  {
    id: 'dr-firuza-parikh', name: 'Dr. Firuza Parikh', specialty: 'Gynecology', rating: 4.9, reviewsCount: 1245,
    price: 2000, exp: '35 yrs', city: 'Mumbai', hospital: 'Jaslok Hospital',
    modes: ['In-person'], languages: ['English', 'Hindi', 'Gujarati'],
    education: ['MBBS — Grant Medical College', 'MD OB-GYN — University of Mumbai', 'Fellowship — Yale University'],
    bio: 'Head of IVF & Genetics at Jaslok Hospital. Delivered India\'s first ICSI baby and is a global authority on reproductive medicine.',
    reviews: [
      { by: 'Sneha T.', stars: 5, text: 'Dr. Parikh is the best in reproductive medicine. Her expertise and compassion are unmatched.' },
    ],
  },
  {
    id: 'dr-amit-agarwal', name: 'Dr. Amit Agarwal', specialty: 'Orthopedics', rating: 4.6, reviewsCount: 534,
    price: 1200, exp: '20 yrs', city: 'New Delhi', hospital: 'BLK-Max Super Speciality Hospital',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi'],
    education: ['MBBS — Maulana Azad Medical College', 'MS Orthopedics — AIIMS Delhi'],
    bio: 'Senior orthopedic surgeon specializing in joint replacement, sports medicine, and minimally invasive spine surgery.',
    reviews: [
      { by: 'Vikram S.', stars: 5, text: 'My knee replacement surgery was seamless. Walking pain-free after years of suffering.' },
      { by: 'Arun G.', stars: 4, text: 'Good surgeon with excellent post-op care plan. Recovery was faster than expected.' },
    ],
  },
  {
    id: 'dr-mamta-swaroop', name: 'Dr. Mamta Swaroop', specialty: 'Pediatrics', rating: 4.8, reviewsCount: 892,
    price: 800, exp: '22 yrs', city: 'Hyderabad', hospital: 'Rainbow Children\'s Hospital',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Telugu'],
    education: ['MBBS — Osmania Medical College', 'MD Pediatrics — AIIMS Delhi'],
    bio: 'Leading pediatrician specializing in neonatal care, childhood development, and pediatric immunology. Known for her gentle approach with children.',
    reviews: [
      { by: 'Pooja R.', stars: 5, text: 'My kids love visiting Dr. Mamta. She makes every visit fun while being thorough.' },
      { by: 'Harish D.', stars: 5, text: 'Diagnosed my son\'s rare condition when others missed it. Truly exceptional pediatrician.' },
    ],
  },
  {
    id: 'dr-k-srinath-reddy', name: 'Dr. K. Srinath Reddy', specialty: 'Cardiology', rating: 4.7, reviewsCount: 678,
    price: 1800, exp: '38 yrs', city: 'New Delhi', hospital: 'All India Institute of Medical Sciences',
    modes: ['Video', 'In-person'], languages: ['English', 'Hindi', 'Telugu'],
    education: ['MBBS — Osmania Medical College', 'MD Cardiology — AIIMS Delhi', 'DM — AIIMS Delhi'],
    bio: 'Former President of Public Health Foundation of India. Globally respected cardiologist and public health advocate.',
    reviews: [
      { by: 'Sunil K.', stars: 5, text: 'A true visionary in preventive cardiology. His holistic approach to heart health is remarkable.' },
    ],
  },
  {
    id: 'dr-subhash-gupta', name: 'Dr. Subhash Gupta', specialty: 'General Surgery', rating: 4.8, reviewsCount: 456,
    price: 2000, exp: '30 yrs', city: 'New Delhi', hospital: 'Max Super Speciality Hospital, Saket',
    modes: ['In-person'], languages: ['English', 'Hindi'],
    education: ['MBBS — AIIMS Delhi', 'MS Surgery — AIIMS Delhi', 'Fellowship — King\'s College, London'],
    bio: 'Pioneer of liver transplant surgery in India. Has performed over 2,500 liver transplants with world-class success rates.',
    reviews: [
      { by: 'Anand M.', stars: 5, text: 'Performed my father\'s liver transplant. The surgery was complex but Dr. Gupta handled it masterfully.' },
    ],
  },
];

export function initialsOf(name) {
  return name.replace(/^Dr\.?\s*/i, '').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}
