import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera, Upload, RefreshCcw, ScanLine, Hand, Eye, Sparkles, Download,
  Save, ShieldAlert, Sun, CheckCircle2, History, Info,
} from 'lucide-react';
import { SCAN_REGIONS, bandFor, SCAN_FAQS } from '../data/anemia.js';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHero, Field, Badge, Spinner, Breadcrumbs, cx } from '../components/ui.jsx';
import { api, fmtDate, triggerDownload } from '../utils.js';

const REGION_ICONS = { Eye, Hand, ScanLine };

export default function Scan() {
  return (
    <>
      <PageHero
        eyebrow="Flagship · AI screening"
        title="Screen for anemia in 30 seconds — no needles."
        lead="MediLink analyzes your eyes, nails or skin with your phone camera to estimate hemoglobin signals. Built for mass screening of children and pregnant women where blood draws are impractical."
        crumbs={[['Home', '/'], ['Anemia Scan', '/scan']]}
      >
        <div className="actions">
          <a className="button" href="#scanner"><Camera size={16} /> Start free scan</a>
          <a className="button secondary" href="#faq">How accurate is it?</a>
        </div>
      </PageHero>

      <section className="section" id="scanner">
        <Scanner />
      </section>

      <section className="section" id="faq">
        <h2 className="compareTitle">Good to know</h2>
        <div className="accordion">
          {SCAN_FAQS.map(([q, a], i) => (
            <div className={cx('accItem')} key={q}>
              <details>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            </div>
          ))}
        </div>
        <div className="disclaimerBox">
          <ShieldAlert size={18} aria-hidden="true" />
          MediLink screening is an awareness and triage tool — not a diagnosis. Confirmatory CBC
          blood testing ordered by a clinician remains the clinical standard.
        </div>
      </section>
    </>
  );
}

// ── Scanner pipeline: capture → analyze → result ───────────────────
function Scanner() {
  const { screenings, addScreening } = useData();
  const { showToast } = useToast();
  const [regionId, setRegionId] = useState(SCAN_REGIONS[0].id);
  const [stage, setStage] = useState('idle'); // idle | camera | preview | analyzing | result
  const [error, setError] = useState('');
  const [shot, setShot] = useState(null);     // dataURL preview
  const [signal, setSignal] = useState(null); // avg color extracted from image
  const [result, setResult] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const region = SCAN_REGIONS.find((r) => r.id === regionId);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };
  useEffect(() => () => stopCamera(), []);
  // Attach stream when stage becomes camera and video element exists
  useEffect(() => {
    if (stage === 'camera' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [stage]);

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera not supported on this browser. Upload a photo or try the sample image.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 1280, height: 720 } });
      streamRef.current = stream;
      setStage('camera');
    } catch (e) {
      setError(
        e.name === 'NotAllowedError'
          ? 'Camera permission was denied. You can allow it in your browser settings — or upload a photo instead.'
          : e.name === 'NotFoundError'
            ? 'No camera found. Upload a photo or try the sample image.'
            : 'Camera unavailable. Upload a photo or try the sample image instead.'
      );
    }
  };

  // Extract average color signal from a frame — the real product would run CV models here.
  const grabFrame = (source, sw, sh) => {
    const c = canvasRef.current;
    c.width = 160; c.height = 120;
    const ctx = c.getContext('2d');
    ctx.drawImage(source, 0, 0, sw, sh, 0, 0, 160, 120);
    const { data } = ctx.getImageData(0, 0, 160, 120);
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
    const n = data.length / 4;
    return { r: r / n / 255, g: g / n / 255, b: b / n / 255 };
  };

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setShot(frameToDataURL(v, v.videoWidth, v.videoHeight));
    setSignal(grabFrame(v, v.videoWidth, v.videoHeight));
    stopCamera();
    setStage('preview');
  };

  const frameToDataURL = (source, sw, sh) => {
    const c = document.createElement('canvas');
    const scale = Math.min(1, 480 / Math.max(sw, sh));
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    c.getContext('2d').drawImage(source, 0, 0, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Please choose an image file.', 'error'); return; }
    const img = new Image();
    img.onload = () => {
      setShot(frameToDataURL(img, img.naturalWidth, img.naturalHeight));
      setSignal(grabFrame(img, img.naturalWidth, img.naturalHeight));
      setStage('preview');
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => showToast('Could not read that image. Try another photo.', 'error');
    img.src = URL.createObjectURL(file);
    e.target.value = '';
  };

  // Synthetic skin-tone image so anyone can try instantly (also used by the e2e test).
  const useDemoImage = () => {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 240;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 320, 240);
    grad.addColorStop(0, '#c98d6b'); grad.addColorStop(0.5, '#e8b295'); grad.addColorStop(1, '#b57a5a');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 320, 240);
    ctx.fillStyle = 'rgba(255,235,225,.55)';
    for (let i = 0; i < 5; i++) ctx.fillRect(40 + i * 52, 96, 34, 60);
    const url = c.toDataURL('image/jpeg', 0.8);
    const img = new Image();
    img.onload = () => {
      setShot(url);
      setSignal(grabFrame(img, img.naturalWidth, img.naturalHeight));
      setStage('preview');
    };
    img.src = url;
  };

  const analyze = async () => {
    if (!signal) { showToast('No image signal — please retake or upload again.', 'error'); setStage('preview'); return; }
    setStage('analyzing');
    await api(null, 1400);
    const pallor = 1 - (signal.r * 0.6 + signal.g * 0.3 + signal.b * 0.1);
    const hb = Math.round(Math.max(6.2, Math.min(15.2, 15.4 - pallor * 9)) * 10) / 10;
    const confidence = Math.round(76 + ((pallor * 997) % 19));
    setResult({ hb, confidence, region: region.name });
    setStage('result');
  };

  const saveResult = async () => {
    try {
      const rec = await addScreening({
        hb: result.hb, level: bandFor(result.hb).level, tone: bandFor(result.hb).tone,
        confidence: result.confidence, region: result.region,
      });
      showToast(`Result saved to your health record (${fmtDate(rec.date)}). ${navigator.onLine ? '' : '(queued for sync)'} `, 'success');
    } catch (e) {
      showToast(e.message || 'Failed to save. Try again.', 'error');
    }
  };

  const downloadReport = () => {
    const b = bandFor(result.hb);
    const content = [
      'MEDILINK ANEMIA SCREENING REPORT',
      '=================================',
      `Date: ${new Date().toLocaleString()}`,
      `Region analyzed: ${result.region}`,
      `Estimated hemoglobin: ${result.hb} g/dL`,
      `Screening band: ${b.level} (confidence ~${result.confidence}%)`,
      `Guidance: ${b.advice}`,
      '',
      'DISCLAIMER: Indicative screening only. Not a diagnosis.',
      'Confirm with laboratory CBC testing.',
      'Data stored locally; queued for UK/EU sync when online.',
    ].join('\n');
    triggerDownload(new Blob([content], { type: 'text/plain' }), `medilink-anemia-${new Date().toISOString().slice(0,10)}.txt`);
    showToast('Report downloaded.', 'success');
  };

  const reset = () => { setResult(null); setShot(null); setSignal(null); setError(''); setStage('idle'); };
  const band = result ? bandFor(result.hb) : null;

  return (
    <div className="scanWrap card">
      {/* Region picker */}
      {['idle', 'camera'].includes(stage) && (
        <div className="regionChips" role="radiogroup" aria-label="Scan region">
          {SCAN_REGIONS.map((r) => {
            const Icon = REGION_ICONS[r.icon];
            return (
              <button key={r.id} role="radio" aria-checked={regionId === r.id}
                className={cx('chip regionChip', regionId === r.id && 'active')}
                onClick={() => setRegionId(r.id)}>
                <Icon size={16} /> {r.name}
              </button>
            );
          })}
        </div>
      )}
      {['idle', 'camera'].includes(stage) && <p className="fieldHint center"><Info size={13} /> {region.tip}</p>}

      {/* Stage: instructions */}
      {stage === 'idle' && (
        <div className="scanIntro">
          <ul className="lightChecklist">
            <li><Sun size={15} /> Face daylight or soft indoor light — avoid strong shadows</li>
            <li><Camera size={15} /> Hold steady about 15–20 cm from the camera</li>
            <li><Sparkles size={15} /> No filters, minimal makeup on the scanned area</li>
          </ul>
          <div className="actions center">
            <button className="button" onClick={startCamera}><Camera size={16} /> Open camera</button>
            <button className="button secondary" onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload photo</button>
            <button className="button secondary" onClick={useDemoImage}><Sparkles size={16} /> Try sample image</button>
          </div>
          {error && (
            <div className="fieldError formLevel" role="alert">{error}</div>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} aria-label="Upload a photo for screening" />
        </div>
      )}

      {/* Stage: live camera */}
      {stage === 'camera' && (
        <div className="viewfinder">
          <video ref={videoRef} playsInline muted />
          <div className="vfFrame" aria-hidden="true" /><small className="vfHint">Position the {region.name.toLowerCase()} inside the frame</small>
          <button className="shutter" onClick={capture} aria-label="Capture image"><i /></button>
        </div>
      )}

      {/* Stage: preview */}
      {stage === 'preview' && (
        <div className="scanPreview">
          <img src={shot} alt={`Captured ${region.name} for screening`} />
          <div className="actions center">
            <button className="button" onClick={analyze}><ScanLine size={16} /> Analyze image</button>
            <button className="button secondary" onClick={reset}><RefreshCcw size={15} /> Retake</button>
          </div>
        </div>
      )}

      {/* Stage: analyzing */}
      {stage === 'analyzing' && (
        <div className="analyzing">
          <img src={shot} alt="" aria-hidden="true" />
          <Spinner label="Running computer-vision pallor analysis…" />
        </div>
      )}

      {/* Stage: result */}
      {stage === 'result' && band && (
        <div className="resultCard" role="status">
          <div className="hbMain">
            <span className="eyebrow">Estimated hemoglobin · {result.region}</span>
            <div className="hbNumber">{result.hb}<small> g/dL</small></div>
            <Badge tone={band.tone}>{band.level}</Badge>
            <small className="confLine">model confidence ≈ {result.confidence}% · demo estimation</small>
          </div>

          <div className="scaleBar" role="img" aria-label={`Severity scale: result at ${result.hb} grams per deciliter`}>
            <i style={{ left: `${Math.min(96, ((result.hb - 6) / 9.5) * 100)}%` }} />
            <span>6</span><span className="mid">11</span><span className="end">15+ g/dL</span>
          </div>

          <p className="advice"><strong>{band.level}:</strong> {band.advice}</p>

          {!band.min && <p className="advice ok"><CheckCircle2 size={15} /> No further action needed beyond routine care.</p>}

          <div className="actions">
            <button className="button small" onClick={saveResult}><Save size={14} /> Save to health record</button>
            <button className="button small secondary" onClick={downloadReport}><Download size={14} /> Download report</button>
            <button className="button small secondary" onClick={() => { setResult(null); setShot(null); setStage('idle'); }}>
              <RefreshCcw size={14} /> New scan
            </button>
            <Link className="button small secondary" to="/providers">Consult a clinician</Link>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} hidden />

      {/* Screening history */}
      {screenings.length > 0 && stage !== 'result' && (
        <div className="historyBlock">
          <div className="panelTitle"><h3><History size={17} /> Your scan history</h3><Badge>{screenings.length}</Badge></div>
          {[...screenings].slice(0, 4).map((s) => (
            <div className="row" key={s.id}>
              <div className="rowIcon"><ScanLine aria-hidden="true" /></div>
              <div><b>{s.hb} g/dL — {s.level}</b><span>{fmtDate(s.date)} · {s.region}</span></div>
              <Badge tone={s.tone}>{s.confidence}%</Badge>
            </div>
          ))}
        </div>
      )}

      <p className="notice"><ShieldAlert size={12} /> Demo analysis uses color-signal estimation in place of clinical CV models.
      Production deployment requires validated models, regulatory clearance (SaMD), IRB-backed accuracy studies and encrypted image handling.</p>
    </div>
  );
}
