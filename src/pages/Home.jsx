import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, HeartPulse, Stethoscope, ScanLine, Eye, Hand, Camera,
  Activity, Users, Building2, Shield, CheckCircle2, Star,
} from 'lucide-react';
import { features } from '../data/content.js';
import { Breadcrumbs, Stars, Badge } from '../components/ui.jsx';

function FeatureStrip() {
  return (
    <section className="featureStrip">
      <div>
        <span className="eyebrow">Platform capabilities</span>
        <h2>Screening comes first. Everything else supports it.</h2>
      </div>
      <div className="stripGrid">
        {features.slice(0, 6).map((f, i) => (
          <div key={f.t}>
            <b>{String(i + 1).padStart(2, '0')}</b>
            <h3>{f.t}</h3>
            <p>{f.d}</p>
          </div>
        ))}
      </div>
      <Link to="/features" className="button secondary">View complete feature architecture <ArrowRight /></Link>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="heroCopy">
          <Breadcrumbs trail={[['Home', '/']]} />
          <div className="eyebrow"><ScanLine size={15} /> Non-invasive anemia screening</div>
          <h1>Screen for anemia in <em>30 seconds</em> — with just your phone camera.</h1>
          <p>MediLink analyzes your eyes, nails or skin to estimate hemoglobin signals — no needles, no lab visit. Built for mass screening of children and pregnant women, with a full care platform behind it.</p>
          <div className="actions">
            <Link className="button big" to="/scan"><ScanLine size={17} /> Start free screening</Link>
            <Link className="button secondary" to="/providers">Find a clinician</Link>
          </div>
          <div className="metrics">
            <div><b>30s</b><span>average scan time</span></div>
            <div><b>0</b><span>needles required</span></div>
            <div><b>~30%</b><span>of the world is anemic (WHO)</span></div>
          </div>
        </div>
        <div className="heroPanel">
          <div className="panelTop">
            <div><small>Live screening preview</small><h3>Hemoglobin estimate</h3></div>
            <ScanLine size={18} aria-hidden="true" />
          </div>
          <div className="appointment hbPreview">
            <div className="hbBig">11.4<small> g/dL</small></div>
            <Badge tone="warn">Mild anemia range</Badge>
            <span className="confSmall">model confidence ≈ 87%</span>
          </div>
          <div className="miniGrid">
            <div><Eye /><b>Eyelid</b><span>pallor signal</span></div>
            <div><Hand /><b>Nail beds</b><span>pallor signal</span></div>
            <div><Activity /><b>Trends</b><span>tracked over time</span></div>
            <div><Stethoscope /><b>Clinician</b><span>confirmatory CBC</span></div>
          </div>
          <div className="chart">
            <div className="chartHead"><span>Your hemoglobin trend</span><b>Watch closely</b></div>
            <div className="bars">
              {[62, 55, 58, 49, 52, 44, 47, 40].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <Link to="/scan" className="textLink">Try the scanner now <ArrowRight size={14} /></Link>
        </div>
      </section>

      {/* Trust indicators */}
      <section className="logos">
        <span>Designed for screening at scale</span>
        <b>No needles</b><b>30-second scans</b><b>WHO-aligned ranges</b><b>Children & pregnancy-safe</b><b>FHIR R4</b>
      </section>

      {/* How it works — flagship explanation */}
      <section className="section">
        <div className="sectionIntro">
          <span className="eyebrow">How MediLink screening works</span>
          <h2>From camera to hemoglobin signal in three steps.</h2>
          <p>Anemia affects ~30% of people worldwide, yet diagnosis still requires invasive blood draws impractical for mass screening. MediLink replaces the needle with computer vision.</p>
        </div>
        <div className="personaGrid">
          {[
            [Camera, 'Point', 'Choose eyelid, nail beds or skin. The app guides framing and lighting in real time.', '/scan'],
            [ScanLine, 'Capture & analyze', 'A 30-second capture feeds pallor-detection models that estimate hemoglobin ranges.', '/scan'],
            [HeartPulse, 'Act early', 'Get severity bands with clear next steps — and book a confirmatory visit in one tap.', '/providers'],
          ].map(([Icon, title, desc, link]) => (
            <Link to={link} className="persona" key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{desc}</p>
              <span>{title === 'Point' ? 'Open scanner' : 'Learn more'} <ArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section reviewsStrip" aria-label="Customer rating">
        <Stars />
        <b>"Finally, software that connects instead of fragments."</b>
        <span>— Operations Director, Cascade Cardiology · rated 4.9/5 across 300+ reviews</span>
      </section>

      <section className="section">
        <div className="sectionIntro">
          <span className="eyebrow">Built around people and workflows</span>
          <h2>One platform. Three perspectives.</h2>
          <p>Each workspace is purpose-built, while the underlying identity, data and communication layers stay connected.</p>
        </div>
        <div className="personaGrid">
          {[
            [Users, 'Patients', 'Book visits, manage records, medications, care plans and family care.', '/patients'],
            [Stethoscope, 'Providers', 'Clinical workflows with queues, notes, prescribing, referrals and analytics.', '/providers'],
            [Building2, 'Enterprises', 'Govern locations, integrations, population health and business intelligence.', '/enterprises'],
          ].map(([Icon, title, desc, link]) => (
            <Link to={link} className="persona" key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{desc}</p>
              <span>Explore <ArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <FeatureStrip />

      <section className="section split">
        <div>
          <span className="eyebrow">Identity and access</span>
          <h2>Security starts at sign-in, not after it.</h2>
          <p>Role-based workspaces for patients, doctors and administrators with MFA-ready flows, recovery paths and audit logging throughout.</p>
          <Link className="textLink" to="/login">Explore authentication <ArrowRight size={14} /></Link>
        </div>
        <div className="securityCard">
          <div className="securityIcon"><Shield /></div>
          <div className="check"><CheckCircle2 /> Role-based access control</div>
          <div className="check"><CheckCircle2 /> MFA and recovery paths</div>
          <div className="check"><CheckCircle2 /> Immutable activity logging</div>
          <div className="check"><CheckCircle2 /> Encrypted data in transit &amp; at rest</div>
        </div>
      </section>

      <section className="cta">
        <span className="eyebrow">Ready when you are</span>
        <h2>Screen yourself in 30 seconds. No needles, no cost.</h2>
        <div className="actions">
          <Link className="button" to="/scan"><ScanLine size={16} /> Start free screening</Link>
          <Link className="button secondary" to="/pricing">Screening at scale for clinics</Link>
        </div>
      </section>
    </>
  );
}
