import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { features, FEATURE_CATS } from '../data/content.js';
import { PageHero, Tabs, EmptyState } from '../components/ui.jsx';

const TAGS = ['High impact', 'Phased delivery', 'Role aware', 'Integration ready'];

export default function Features() {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return features.filter(
      (f) =>
        (cat === 'All' || f.cat === cat) &&
        (!needle || f.t.toLowerCase().includes(needle) || f.d.toLowerCase().includes(needle))
    );
  }, [cat, q]);

  return (
    <>
      <PageHero
        eyebrow="Capability map"
        title="150+ healthcare platform capabilities"
        lead="Organized across patient care, provider operations, enterprise governance and platform services. Filter by audience or search directly."
        crumbs={[['Home', '/'], ['Platform', '/features']]}
      >
        <label className="searchInline wide" htmlFor="feature-search">
          <Search size={16} aria-hidden="true" />
          <input
            id="feature-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search capabilities…"
            aria-label="Search capabilities"
          />
        </label>
      </PageHero>

      <section className="section featurePage">
        <Tabs tabs={FEATURE_CATS} active={cat} onChange={setCat} />
        <p className="tabSummary" role="status">
          Showing {list.length} of {features.length} capability areas{q && <> for "{q}"</>}
        </p>

        {list.length === 0 ? (
          <EmptyState
            title={`No capabilities match "${q}"`}
            hint="Try a different keyword or clear the category filter."
          >
            <button
              className="button small secondary"
              onClick={() => { setQ(''); setCat('All'); }}
            >
              Clear filters
            </button>
          </EmptyState>
        ) : (
          <div className="featureGrid">
            {list.map((f, i) => (
              <article className="featureCard" key={f.t}>
                <div>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <h2>{f.t}</h2>
                  <small className="catTag">{f.cat}</small>
                </div>
                <p>{f.d}</p>
                <div className="tags">
                  {TAGS.map((x) => <small key={x}>{x}</small>)}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="actions" style={{ justifyContent: 'center', marginTop: '2rem' }}>
          <Link className="button" to="/pricing">Compare plans</Link>
          <Link className="button secondary" to="/contact">Request a capability demo</Link>
        </div>
      </section>
    </>
  );
}
