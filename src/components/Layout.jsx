import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Activity, Menu, X, Sun, Moon, LogOut, Megaphone, WifiOff, CloudUpload, ShieldCheck, Globe } from 'lucide-react';
import Footer from './Footer.jsx';
import { useAuth, ROLE_HOME } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

const NAV_LINKS = [
  ['Anemia Scan', '/scan'],
  ['Platform', '/features'],
  ['Providers', '/providers'],
  ['Patients', '/patients'],
  ['Pricing', '/pricing'],
  ['Contact', '/contact'],
];

export default function Layout({ children }) {
  // Persisted theme — fixes dark-mode text via CSS variables (see styles.css tokens).
  const [dark, setDark] = useState(() => localStorage.getItem('medilink-theme') === 'dark');
  const [open, setOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const { announcement, pendingSync, doSync } = useData();
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const { lang, setLang, languages } = useLanguage();

  useEffect(() => {
    localStorage.setItem('medilink-theme', dark ? 'dark' : 'light');
    document.body.classList.toggle('dark', dark);
  }, [dark]);

  // Close mobile menu on navigation so it never gets stuck open.
  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  return (
    <div className={dark ? 'app dark' : 'app'}>
      <a className="skipLink" href="#main-content">Skip to main content</a>

      {/* UK low-connectivity status bar */}
      {!isOnline && (
        <div className="offlineBar" role="status" aria-live="polite">
          <WifiOff size={14} aria-hidden="true" /> Offline — your scans & bookings are saved locally and will sync when back online.
        </div>
      )}
      {isOnline && pendingSync > 0 && (
        <div className="syncBar" role="status">
          <CloudUpload size={14} aria-hidden="true" /> {pendingSync} item{pendingSync!==1&&'s'} pending sync — <button className="textBtn" onClick={()=>doSync()}>sync now</button>
        </div>
      )}
      <div className="ukTrustBar" aria-label="Compliance">
        <ShieldCheck size={13} aria-hidden="true" /> UK GDPR-ready · Data residency: UK/EU · NHS-compatible FHIR R4
      </div>

      {announcement && !bannerDismissed && (
        <div className="banner" role="status">
          <Megaphone size={14} aria-hidden="true" />
          <span>{announcement}</span>
          <button onClick={() => setBannerDismissed(true)} aria-label="Dismiss announcement">×</button>
        </div>
      )}

      <header>
        <Link className="brand" to="/"><span><Activity size={22} /></span>MediLink<span className="brandSub">Anemia Screening</span></Link>
        <nav id="primary-nav" className={open ? 'open' : ''} aria-label="Primary">
          {NAV_LINKS.map(([label, path]) => (
            <NavLink key={path} to={path} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
          ))}
        </nav>
        <div className="navActions">
          <div className="langSelector" role="group" aria-label="Language">
            {Object.entries(languages).map(([code, name]) => (
              <button
                key={code}
                className={lang === code ? 'active' : ''}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                title={name}
              >
                {code === 'en' ? '🇬🇧' : '🇪🇸'}
              </button>
            ))}
          </div>

          <button
            className="icon"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-pressed={dark}
          >
            {dark ? <Sun /> : <Moon />}
          </button>

          {user ? (
            <>
              <Link className="userChip" to={ROLE_HOME[user.role] || '/'} title={`${user.name} · ${user.role}`}>
                <b>{user.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</b>
                <span>{user.role}</span>
              </Link>
              <button
                className="icon"
                onClick={() => { logout(); }}
                aria-label={`Sign out ${user.name}`}
                title="Sign out"
              >
                <LogOut />
              </button>
            </>
          ) : (
            <>
              <Link className="login" to="/login">Sign in</Link>
              <Link className="button small" to="/register">Get started</Link>
            </>
          )}

          <button
            className="icon mobile"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="primary-nav"
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main id="main-content">{children}</main>
      <Footer />
    </div>
  );
}
