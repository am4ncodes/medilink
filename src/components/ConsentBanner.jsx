import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

const KEY = 'medilink-consent-v1';

export default function ConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [choice, setChoice] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) setVisible(true);
      else setChoice(JSON.parse(raw));
    } catch { setVisible(true); }
  }, []);

  const save = (granted) => {
    const val = { analytics: granted, image_analysis: granted, marketing: false, ts: new Date().toISOString(), version: '1.0' };
    localStorage.setItem(KEY, JSON.stringify(val));
    setVisible(false);
    // Sync to backend if online
    try {
      const token = JSON.parse(localStorage.getItem('medilink-tokens')||'null')?.accessToken;
      if (token) {
        fetch('/api/gdpr/consent', { method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`}, body: JSON.stringify({ kind:'analytics', granted, version:'1.0' }) }).catch(()=>{});
        fetch('/api/gdpr/consent', { method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${token}`}, body: JSON.stringify({ kind:'image_analysis', granted, version:'1.0' }) }).catch(()=>{});
      }
    } catch {}
  };

  if (!visible) return null;
  return (
    <div className="consentBanner" role="dialog" aria-label="Privacy consent">
      <div className="consentInner">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <b>Your privacy — UK GDPR</b>
          <p>We use only essential data to run screening offline. Optional analytics helps improve accuracy. Images stay on-device unless you give explicit consent for cloud analysis. Data residency: UK/EU.</p>
        </div>
        <div className="consentActions">
          <button className="button small" onClick={()=>save(true)}>Accept</button>
          <button className="button small secondary" onClick={()=>save(false)}>Essential only</button>
          <button className="icon" aria-label="Dismiss" onClick={()=>setVisible(false)}><X size={16}/></button>
        </div>
      </div>
    </div>
  );
}
