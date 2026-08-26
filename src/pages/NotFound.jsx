import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Fixes the previous behavior where unknown routes silently rendered a blank page.
export default function NotFound() {
  return (
    <section className="pageHero notFound">
      <span className="eyebrow">404</span>
      <h1>This page doesn't exist.</h1>
      <p>The link you followed may be broken, or the page may have moved.</p>
      <div className="actions" style={{ justifyContent: 'center' }}>
        <Link className="button" to="/">Back to home <ArrowRight /></Link>
        <Link className="button secondary" to="/contact">Contact support</Link>
      </div>
    </section>
  );
}
