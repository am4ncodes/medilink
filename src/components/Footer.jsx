import React from 'react';
import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';

const COLS = [
  ['Platform', [['Features', '/features'], ['Services', '/services'], ['Pricing', '/pricing'], ['Enterprise', '/enterprises']]],
  ['Company', [['About', '/about'], ['Careers', '/careers'], ['Resources', '/resources'], ['Contact', '/contact']]],
  ['Support', [['Help Center', '/help'], ['Sign in', '/login'], ['Create account', '/register']]],
  ['Legal', [['Privacy', '/privacy'], ['Terms', '/terms'], ['HIPAA & Security', '/hipaa'], ['GDPR', '/gdpr']]],
];

export default function Footer() {
  return (
    <footer>
      <div className="footerGrid">
        <div>
          <Link className="brand" to="/"><span><Activity size={20} /></span>MediLink</Link>
          <p>Needle-free anemia screening with your phone camera, backed by a complete care platform for patients, providers and health systems.</p>
        </div>
        <div>
          <b>Screening</b>
          <Link to="/scan">Anemia Scan</Link>
          <Link to="/features">How it works</Link>
          <Link to="/providers">Find a clinician</Link>
          <Link to="/pricing">For clinics</Link>
        </div>
        {COLS.map(([heading, links]) => (
          <div key={heading}>
            <b>{heading}</b>
            {links.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
          </div>
        ))}
      </div>
      <div className="footerBottom">
        <span>© 2026 MediLink — an Omni_BioTech_2 Software product.</span>
        <span>Screening is indicative only. Not medical advice or an emergency service.</span>
      </div>
    </footer>
  );
}
