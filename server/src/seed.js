// Seed: demo providers + one admin + one patient. Idempotent — safe to re-run.
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const db = new PrismaClient();

const PROVIDERS = [
  ['Dr. Maya Chen', 'Cardiology', 4.9, 214, 12000, 14, 'Austin, TX'],
  ['Dr. James Okafor', 'Internal Medicine', 4.8, 187, 9500, 11, 'Austin, TX'],
  ['Dr. Sara Haddad', 'Dermatology', 4.7, 156, 11000, 9, 'Round Rock, TX'],
  ['Dr. Emily Novak', 'Pediatrics', 4.9, 301, 8500, 12, 'Cedar Park, TX'],
  ['Dr. Noah Feldman', 'Psychiatry', 4.8, 176, 16000, 13, 'Remote'],
];

await Promise.all(PROVIDERS.map(([name, specialty, rating, rc, priceCents, expYears, city]) =>
  db.provider.upsert({
    where: { id: `seed-${slug(name)}` },
    update: {},
    create: { id: `seed-${slug(name)}`, name, specialty, rating, reviewsCount: rc, priceCents, expYears, city },
  })
));

const admin = await db.user.upsert({
  where: { email: 'admin@medilink.demo' },
  update: {},
  create: {
    email: 'admin@medilink.demo', name: 'Sam Rivera', role: 'admin',
    passwordHash: await bcrypt.hash('admin123', 12),
  },
});

await db.user.upsert({
  where: { email: 'alex@example.com' },
  update: {},
  create: { email: 'alex@example.com', name: 'Alex Morgan', role: 'patient', passwordHash: await bcrypt.hash('secret123', 12) },
});

console.log(`Seeded ${PROVIDERS.length} providers, admin (${admin.email} / admin123), patient (alex@example.com / secret123).`);
process.exit(0);

function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
