import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { features, pageContent } from '../data/content.js';
import { PageHero } from '../components/ui.jsx';

// Rich informational template used by legal/company/resource pages — no more bare text dumps.
export default function GenericPage() {
  const location = useLocation();
  const copy = pageContent[location.pathname] || pageContent['/about'];
  const related = features.slice(0, 3);

  return (
    <>
      <PageHero
        eyebrow="MediLink platform"
        title={copy.title}
        lead={copy.lead}
        crumbs={[['Home', '/'], [copy.title]]}
      >
        <div className="actions">
          {copy.cta && <Link className="button" to={copy.cta.to}>{copy.cta.label}</Link>}
          <Link className="button secondary" to="/contact">Contact us</Link>
        </div>
      </PageHero>

      <section className="section content narrow">
        <h2>{copy.heading}</h2>
        {copy.body.map((p, i) => <p key={i} className="prose">{p}</p>)}
        <ul className="bulletList">
          {copy.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>

        <aside className="relatedCard">
          <b>Related capabilities</b>
          <div className="miniLinks">
            {related.map((f) => (
              <Link key={f.t} to="/features">{f.t}</Link>
            ))}
          </div>
        </aside>
      </section>
    </>
  );
}
