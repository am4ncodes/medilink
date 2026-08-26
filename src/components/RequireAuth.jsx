import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldX, ArrowRight } from 'lucide-react';
import { useAuth, ROLE_HOME } from '../context/AuthContext.jsx';

// Route guard: unauthenticated → /login (remembering origin); wrong role → friendly denial.
export default function RequireAuth({ roles, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="pageHero notFound">
        <span className="eyebrow"><ShieldX size={14} /> Access restricted</span>
        <h1>You don't have access to this workspace.</h1>
        <p>You're signed in as <b>{user.name}</b> ({user.role}). This area requires the {roles.join(' or ')} role.</p>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <Link className="button" to={ROLE_HOME[user.role] || '/'}>
            Go to your workspace <ArrowRight size={16} />
          </Link>
          <Link className="button secondary" to="/login">Switch account</Link>
        </div>
      </section>
    );
  }
  return children;
}
