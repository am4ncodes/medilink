import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageCircle, Send, X, ChevronDown, BookOpen, LifeBuoy, Phone,
} from 'lucide-react';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHero, Field, Spinner, Breadcrumbs, cx } from '../components/ui.jsx';
import { api, isEmail, uid } from '../utils.js';

const TOPICS = ['General question', 'Billing & plans', 'Technical support', 'Partnership', 'Privacy request'];

const FAQS = [
  ['Is MediLink a replacement for my doctor?', 'No — MediLink connects you with licensed providers and organizes your records. It never replaces professional medical judgment or emergency services.'],
  ['How does telehealth work?', 'After booking a video visit, a secure room link arrives by email and SMS 15 minutes before your appointment. Join from any modern browser.'],
  ['Can I export my medical records?', 'Yes. Every document in your patient portal has an export action, and full-record portability follows FHIR R4 standards.'],
  ['What happens if I cancel an appointment?', 'Cancellations made 24+ hours ahead are free and refunded automatically. Both parties receive email + SMS confirmation instantly.'],
  ['Is my data secure?', 'All traffic uses TLS 1.3, data is encrypted at rest with AES-256, and every access is written to an immutable audit log. See our HIPAA page for details.'],
];

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', topic: TOPICS[0], message: '' });
  const [errors, setErrors] = useState({});
  const [stage, setStage] = useState('form'); // form | sending | sent
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Please tell us your name.';
    if (!isEmail(form.email)) errs.email = 'Enter a valid email so we can reply.';
    if (form.message.trim().length < 10) errs.message = 'Give us at least 10 characters of detail.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setStage('sending');
    await api(null, 900); // POST /api/support/tickets
    setStage('sent');
  };

  return (
    <>
      <PageHero
        eyebrow="Contact & support"
        title="Talk to the MediLink team."
        lead="Product questions, implementation help or support tickets — we typically reply within one business day."
        crumbs={[['Home', '/'], ['Contact', '/contact']]}
      />

      <section className="section contactGrid">
        {/* Contact form */}
        <div className="contactForm card">
          {stage === 'sent' ? (
            <div className="successBox">
              <LifeBuoy size={40} aria-hidden="true" />
              <h2>Ticket received!</h2>
              <p>Your reference is <b>#ML-{uid().slice(0, 6).toUpperCase()}</b>. A confirmation was emailed to {form.email}.</p>
              <button className="button secondary" onClick={() => { setForm({ name: '', email: '', topic: TOPICS[0], message: '' }); setStage('form'); }}>
                Submit another request
              </button>
            </div>
          ) : (
            <>
              <h2>Send us a message</h2>
              <form onSubmit={submit} noValidate>
                <Field id="ct-name" label="Your name" value={form.name} onChange={set('name')} error={errors.name} placeholder="Jordan Smith" />
                <Field id="ct-email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" />
                <Field id="ct-topic" label="Topic" as="select" value={form.topic} onChange={set('topic')} options={TOPICS} />
                <Field id="ct-msg" label="Message" as="textarea" rows={5} value={form.message} onChange={set('message')}
                  error={errors.message} placeholder="How can we help?" />
                {stage === 'sending'
                  ? <Spinner label="Sending…" />
                  : <button className="button full" type="submit"><Send size={15} /> Send message</button>}
              </form>
            </>
          )}
        </div>

        {/* Help center quick paths */}
        <div className="helpCards">
          <h2>Help center</h2>
          {[
            [BookOpen, 'Browse guides', 'Setup, telehealth and records walkthroughs.', '/resources'],
            [LifeBuoy, 'Help Center', 'Popular topics and troubleshooting.', '/help'],
            [Phone, 'Enterprise line', 'Priority phone support for health systems.', '/pricing'],
          ].map(([Icon, title, desc, to]) => (
            <Link className="card helpCard" to={to} key={title}>
              <Icon aria-hidden="true" />
              <div><b>{title}</b><span>{desc}</span></div>
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ accordion */}
      <section className="section">
        <h2 className="compareTitle">Frequently asked questions</h2>
        <FaqAccordion />
      </section>

      <ChatWidget />
    </>
  );
}

function FaqAccordion() {
  const { flags } = useData();
  const [openIdx, setOpenIdx] = useState(null);
  return (
    <div className="accordion">
      {FAQS.map(([q, a], i) => (
        <div className={cx('accItem', openIdx === i && 'open')} key={q}>
          <button
            className="accHead"
            onClick={() => setOpenIdx(openIdx === i ? null : i)}
            aria-expanded={openIdx === i}
            aria-controls={`faq-panel-${i}`}
          >
            {q}
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          <div id={`faq-panel-${i}`} className="accBody" role="region" hidden={openIdx !== i}>
            <p>{a}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Live chat widget (rule-based bot; wire to Intercom/Zendesk later) ──
function ChatWidget() {
  const { flags } = useData();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ from: 'bot', text: "Hi! I'm Link, the MediLink assistant. Ask me about pricing, booking or records." }]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const bodyRef = useRef(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, typing]);

  if (!flags.chatAssistant) return null;

  const reply = (text) => {
    const t = text.toLowerCase();
    if (/price|cost|plan|billing/.test(t)) return 'Plans start free for solo providers; Practice is $79/mo per provider (17% off annually). Details on our Pricing page!';
    if (/book|appointment|visit|schedule/.test(t)) return 'You can book in under a minute: Providers → pick a clinician → choose a date and time slot → confirm. Want the link? Visit /providers.';
    if (/record|export|data/.test(t)) return 'All documents in your portal support one-click export, and full record portability follows FHIR R4.';
    if (/human|agent|person/.test(t)) return 'I\'ll flag this for a human teammate — they reply via email within one business day. You can also submit a ticket above!';
    if (/cancel|refund/.test(t)) return 'Free cancellation up to 24 hours before any visit, refunded automatically with instant confirmations.';
    return 'Got it — I\'ve noted that. For anything detailed, the contact form above routes straight to our team, or ask me about pricing, booking, records or cancellations.';
  };

  const send = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMsgs((m) => [...m, { from: 'me', text }]);
    setDraft('');
    setTyping(true);
    await api(null, 700); // Replace with real chat/websocket integration.
    setTyping(false);
    setMsgs((m) => [...m, { from: 'bot', text: reply(text) }]);
  };

  return (
    <>
      {!open && (
        <button className="chatFab" onClick={() => setOpen(true)} aria-label="Open live chat">
          <MessageCircle size={22} />
        </button>
      )}
      {open && (
        <div className="chatPanel" role="dialog" aria-label="Live chat">
          <div className="chatHead">
            <b><MessageCircle size={16} /> MediLink assistant</b>
            <button className="icon" onClick={() => setOpen(false)} aria-label="Close chat"><X size={16} /></button>
          </div>
          <div className="chatBody" ref={bodyRef}>
            {msgs.map((m, i) => (
              <div key={i} className={cx('chatBubble', m.from)}>{m.text}</div>
            ))}
            {typing && <div className="chatBubble bot typing"><i /><i /><i /></div>}
          </div>
          <form className="chatInput" onSubmit={send}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about pricing, booking…" aria-label="Chat message" />
            <button className="icon" type="submit" aria-label="Send message"><Send size={16} /></button>
          </form>
        </div>
      )}
    </>
  );
}
