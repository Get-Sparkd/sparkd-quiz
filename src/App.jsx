import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { seedQuiz } from './config/quizConfig.js';
import { fetchQuiz, submitQuiz, fetchLeads, saveQuizConfig, adminLogin, trackEvent } from './lib/api.js';
import { dmLink, copyText } from './lib/dm.js';
import { BrandLockup } from './components/BrandLockup.jsx';
import { resolveQuestionImage } from './lib/questionImages.js';
import {
  spring,
  tap,
  fadeUp,
  scaleIn,
  staggerContainer,
  pageTransition,
  useMotionPreferences,
} from './lib/motion.js';

const TONE_CLASS = { low: 'tone-low', mid: 'tone-mid', high: 'tone-high' };
export const SMS_CONSENT_TEXT =
  'I agree to receive texts from Get Sparkd. Msg & data rates may apply. Reply STOP to opt out.';

// Page-level transition props, AnimatedOutlet-style (Sazon): fade + slight
// y, gentle spring, scroll handled by App on screen change. Reduced-motion
// users get instant cuts.
function usePageProps() {
  const mp = useMotionPreferences();
  return {
    initial: mp.initial(pageTransition.initial),
    animate: pageTransition.animate,
    exit: mp.animate(pageTransition.exit),
    transition: mp.spring(pageTransition.transition),
  };
}

// Stagger/fade helpers bound to the user's motion preference.
function useVariants() {
  const mp = useMotionPreferences();
  return {
    mp,
    container: staggerContainer(),
    item: fadeUp(),
    tapButton: mp.whileTap(tap.button),
    tapCard: mp.whileTap(tap.card),
    tapSubtle: mp.whileTap(tap.subtle),
  };
}

function firstNameOf(name) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

// Per-question photo, in the space under the header. The src comes from the
// quiz config (`image` per statement/qualifier/open question — a bundled
// file name or a URL Diana sets in the coach panel). Renders nothing when
// the config has no resolvable image, so a screen never shows a broken img.
// Motion matches the screen transition system; reduced-motion = instant.
function QuestionImage({ image, id, alt, compact = false }) {
  const mp = useMotionPreferences();
  const src = resolveQuestionImage(image, id);
  if (!src) return null;
  return (
    <motion.figure
      className={`q-image ${compact ? 'q-image--compact' : ''}`}
      initial={mp.initial({ opacity: 0, scale: 0.97 })}
      animate={{ opacity: 1, scale: 1 }}
      transition={mp.spring(spring.smooth)}
    >
      <img src={src} alt={alt || ''} loading="eager" decoding="async" />
    </motion.figure>
  );
}

function Landing({ config, onStart }) {
  const page = usePageProps();
  const v = useVariants();
  return (
    <motion.main className="landing" {...page}>
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} />
        </motion.div>
        <motion.div className="pill-row" aria-label="Pillars" variants={v.item}>
          {config.pillars.map((p) => (
            <span key={p.id} className="pill">{p.name}</span>
          ))}
        </motion.div>
        <motion.h1 className="display" variants={v.item}>{config.title}</motion.h1>
        <motion.p className="subhead" variants={v.item}>{config.hook}</motion.p>
        {config.subhead ? <motion.p className="subhead" variants={v.item}>{config.subhead}</motion.p> : null}
        <motion.section className="steps" aria-label="How it works" variants={v.item}>
          <h2>How it works</h2>
          <motion.ol variants={v.container}>
            {config.steps.map((step, i) => (
              <motion.li key={step} variants={v.item}>
                <span className="step-num">{i + 1}</span>{step}
              </motion.li>
            ))}
          </motion.ol>
        </motion.section>
        <motion.div variants={v.item}>
          <motion.button
            type="button"
            className="cta leopard-cta"
            whileTap={v.tapButton}
            onClick={onStart}
          >{config.ctaLabel}</motion.button>
          <p className="free-note">{config.freeNote}</p>
        </motion.div>
      </motion.div>
    </motion.main>
  );
}

function Scorecard({ config, sourceRaw, onResult }) {
  const v = useVariants();
  const mp = v.mp;
  const [answers, setAnswers] = useState({});
  const [qualifiers, setQualifiers] = useState({});
  const [openAnswer, setOpenAnswer] = useState('');
  const [lead, setLead] = useState({ name: '', email: '', phone: '', instagram: '' });
  const [smsConsent, setSmsConsent] = useState(false);
  const [error, setError] = useState('');
  const [scoring, setScoring] = useState(false);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const advanceTimer = useRef(null);

  // Paged flow (Jake's direction, supersedes the V2 single-page scorecard):
  // one question per screen — 9 statements, qualifier 1, qualifier 2,
  // open question, then ONE contact screen at the very end.
  const qualifierList = config.qualifiers || [];
  const steps = [
    ...config.statements.map((s) => ({ kind: 'statement', statement: s })),
    ...qualifierList.map((q) => ({ kind: 'qualifier', qualifier: q })),
    { kind: 'open' },
    { kind: 'contact' },
  ];
  const totalSteps = steps.length;
  const current = steps[step];
  const total = config.statements.length;

  useEffect(() => () => { if (advanceTimer.current) clearTimeout(advanceTimer.current); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  // Funnel: "started" = her first answer, counted once per visit.
  const startedSent = useRef(false);
  useEffect(() => {
    if (!startedSent.current && Object.keys(answers).length > 0) {
      startedSent.current = true;
      trackEvent('started', sourceRaw);
    }
  }, [answers, sourceRaw]);

  function goTo(next) {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setError('');
  }
  // Bliss-style: pick an answer, brief spring moment, then move on.
  // Editing via Back: tapping a (new) answer advances ONE step forward —
  // later answers are preserved, so you can tap through or Back again.
  function pickAndAdvance(apply) {
    apply();
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(() => { if (step < totalSteps - 1) goTo(step + 1); }, 420);
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (Object.keys(answers).length < total) { setError('A few questions are still unanswered — use Back to find them.'); return; }
    for (const q of qualifierList) {
      if (!qualifiers[q.id]) { setError('Please answer both questions before your contact details.'); return; }
    }
    if (!lead.name.trim() || !lead.email.trim() || !lead.phone.trim() || !lead.instagram.trim()) {
      setError('Please add your first name, email, phone and Instagram so we can send your results.');
      return;
    }
    setError('');
    setScoring(true);
    try {
      const data = await submitQuiz({
        ...lead,
        smsConsent,
        source: sourceRaw,
        qualifiers,
        openAnswer,
        answers,
      });
      setTimeout(() => onResult(data, lead.name), 900);
    } catch (err) {
      setScoring(false);
      setError(err.message);
    }
  }

  if (scoring) {
    return (
      <motion.main className="scoring" aria-live="polite" {...pageTransitionProps(mp)}>
        <div className="spinner" aria-hidden="true" />
        <p>{config.scoringLabel || 'Finding your leak...'}</p>
      </motion.main>
    );
  }

  const slide = {
    initial: mp.initial({ opacity: 0, x: 44 * direction, y: 0 }),
    animate: { opacity: 1, x: 0, y: 0 },
    exit: mp.animate({ opacity: 0, x: -44 * direction, y: 0 }),
    transition: mp.spring({ ...spring.smooth, duration: 0.28 }),
  };

  let body = null;
  if (current.kind === 'statement') {
    const { statement } = current;
    const pillar = config.pillars.find((p) => p.id === statement.pillarId);
    const partIndex = config.pillars.findIndex((p) => p.id === statement.pillarId);
    body = (
      <div className="qscreen">
        <p className="eyebrow q-eyebrow">Part {partIndex + 1} · {pillar?.name}</p>
        <QuestionImage image={statement.image} id={statement.id} alt={statement.imageAlt} />
        <h1 className={`display q-text ${statement.text.length > 90 ? 'q-text--long' : ''}`}>{statement.text}</h1>
        <div className="scale-stack">
          {config.scale.map((option) => {
            const selected = answers[statement.id] === option.value;
            return (
              <motion.button
                type="button"
                key={option.value}
                className={`scale-pill scale-pill--large ${TONE_CLASS[option.tone] || ''} ${selected ? 'selected' : ''}`}
                aria-pressed={selected}
                whileTap={v.tapButton}
                animate={{ scale: selected ? 1.03 : 1 }}
                transition={mp.spring(spring.micro)}
                onClick={() => pickAndAdvance(() => setAnswers((a) => ({ ...a, [statement.id]: option.value })))}
              >{option.label}</motion.button>
            );
          })}
        </div>
      </div>
    );
  } else if (current.kind === 'qualifier') {
    const q = current.qualifier;
    body = (
      <div className="qscreen">
        <p className="eyebrow q-eyebrow">Quick question</p>
        <QuestionImage image={q.image} id={q.id} alt={q.imageAlt} />
        <h1 className="display q-text">{q.label}</h1>
        <div className="scale-stack">
          {q.options.map((option) => {
            const selected = qualifiers[q.id] === option;
            return (
              <motion.button
                type="button"
                key={option}
                className={`scale-pill scale-pill--large ${selected ? 'selected selected-neutral' : ''}`}
                aria-pressed={selected}
                whileTap={v.tapButton}
                animate={{ scale: selected ? 1.03 : 1 }}
                transition={mp.spring(spring.micro)}
                onClick={() => pickAndAdvance(() => setQualifiers((prev) => ({ ...prev, [q.id]: option })))}
              >{option}</motion.button>
            );
          })}
        </div>
      </div>
    );
  } else if (current.kind === 'open') {
    body = (
      <div className="qscreen">
        <p className="eyebrow q-eyebrow">One more thing</p>
        <QuestionImage image={config.openQuestion?.image} id={config.openQuestion?.id} alt={config.openQuestion?.imageAlt} compact />
        <h1 className="display q-text q-text--open">{config.openQuestion?.label}</h1>
        <textarea
          className="q-open"
          rows={3}
          placeholder={config.openQuestion?.placeholder || ''}
          value={openAnswer}
          onChange={(e) => setOpenAnswer(e.target.value)}
        />
        <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={() => goTo(step + 1)}>
          Continue
        </motion.button>
        <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={() => goTo(step + 1)}>
          Skip
        </motion.button>
      </div>
    );
  } else if (current.kind === 'contact') {
    body = (
      <form className="qscreen qscreen--contact" onSubmit={onSubmit}>
        <p className="eyebrow q-eyebrow">Last step</p>
        <h1 className="display q-text q-text--open">Where should I send your results?</h1>
        <div className="contact-fields">
          <label>First name
            <input autoComplete="given-name" value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} required />
          </label>
          <label>Email
            <input type="email" inputMode="email" autoComplete="email" value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} required />
          </label>
          <label>Phone
            <input type="tel" inputMode="tel" autoComplete="tel" placeholder="(512) 555-0123" value={lead.phone} onChange={(e) => setLead({ ...lead, phone: e.target.value })} required />
          </label>
          <label>Instagram handle
            <input type="text" autoComplete="off" autoCapitalize="none" value={lead.instagram} placeholder="@yourhandle" onChange={(e) => setLead({ ...lead, instagram: e.target.value })} required />
          </label>
          <label className="consent">
            <input
              type="checkbox"
              checked={smsConsent}
              onChange={(e) => setSmsConsent(e.target.checked)}
            />
            <span>{SMS_CONSENT_TEXT}</span>
          </label>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <motion.button type="submit" className="cta leopard-cta" whileTap={v.tapButton}>
          {config.submitLabel || 'Show my results'}
        </motion.button>
      </form>
    );
  }

  return (
    <motion.main className="scorecard scorecard--paged" {...pageTransitionProps(mp)}>
      <div className="progress-sticky">
        <div className="progress-track">
          <motion.div
            className="progress-fill"
            initial={false}
            animate={{ width: `${(step / (totalSteps - 1)) * 100}%` }}
            transition={mp.spring(spring.smooth)}
          />
        </div>
        <p className="progress-text progress-text--paged">
          {current.kind === 'statement'
            ? `Question ${steps.slice(0, step + 1).filter((s) => s.kind === 'statement').length} of ${total}`
            : current.kind === 'qualifier'
              ? 'Quick question'
              : current.kind === 'open'
                ? 'One more thing'
                : 'Last step'}
        </p>
      </div>
      <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div key={step} className="qwrap" {...slide}>
          {body}
        </motion.div>
      </AnimatePresence>
      {step > 0 ? (
        <motion.button
          type="button"
          className="ghost back-btn"
          whileTap={v.tapSubtle}
          onClick={() => { if (advanceTimer.current) clearTimeout(advanceTimer.current); goTo(step - 1); }}
        >
          ← Back
        </motion.button>
      ) : null}
    </motion.main>
  );
}

function pageTransitionProps(mp) {
  return {
    initial: mp.initial(pageTransition.initial),
    animate: pageTransition.animate,
    exit: mp.animate(pageTransition.exit),
    transition: mp.spring(pageTransition.transition),
  };
}

function scoreTone(percent) {
  if (percent < 40) return 'tone-low';
  if (percent < 70) return 'tone-mid';
  return 'tone-high';
}

function ScoresCard({ v, result, leakId }) {
  return (
    <motion.section className="card" aria-label="Your scores" variants={v.item}>
      <h2 className="display">Your scores</h2>
      {result.scores.map((score, i) => (
        <div key={score.pillarId} className="score-row">
          <div className="score-head">
            <span>
              {score.name}
              {score.pillarId === leakId
                ? <em className="bottleneck-tag leopard-cta">#1 leak</em>
                : null}
            </span>
            <span className="score-value">{score.raw}/{score.max}</span>
          </div>
          <div className="bar-track">
            <motion.div
              className={`bar-fill ${scoreTone(score.percent)}`}
              initial={{ width: 0 }}
              animate={{ width: `${score.percent}%` }}
              transition={v.mp.spring({ ...spring.smooth, delay: 0.3 + i * 0.04 })}
            />
          </div>
        </div>
      ))}
    </motion.section>
  );
}

function DmButton({ className, dmUrl, pillarName, whileTap }) {
  const message = `${pillarName} LEAK`;
  return (
    <>
      <motion.a className={className} href={dmLink(dmUrl, message)} whileTap={whileTap} onClick={() => copyText(message)}>
        DM me &ldquo;{message}&rdquo;
      </motion.a>
      <p className="personal">Message box empty? Just paste &ldquo;{message}&rdquo; and hit send.</p>
    </>
  );
}

export function Results({ config, result, name, onFix, onRetake }) {
  const page = usePageProps();
  const v = useVariants();
  const first = firstNameOf(name);
  const isAll = result.bottleneckPillarId === 'all';
  const bottleneck = config.pillars.find((p) => p.id === result.bottleneckPillarId);
  const dmUrl = config.dmUrl || 'https://ig.me/m/getsparkd';
  const applyUrl = config.applyUrl || 'https://form.typeform.com/to/sD378w1d?source=quiz';

  if (isAll) {
    return (
      <motion.main className="results" {...page}>
        <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
        <motion.div variants={v.container} initial="hidden" animate="show">
          <motion.div variants={v.item}>
            <span className="pill">Your results</span>
            <h1 className="display">{first ? `${first}, it's not one leak — it's all of it.` : "It's not one leak — it's all of it."}</h1>
          </motion.div>
          <motion.section
            className="card bottleneck-card"
            initial={v.mp.initial(scaleIn().hidden)}
            animate={scaleIn().show}
            transition={v.mp.spring({ ...spring.bouncy, delay: 0.15 })}
          >
            <p className="part-label">Your #1 leak</p>
            <p>{config.allDiagnosis}</p>
          </motion.section>
          <ScoresCard v={v} result={result} leakId={null} />
          <motion.section className="card next-card" variants={v.item}>
            <motion.a className="cta leopard-cta" href={applyUrl} whileTap={v.tapButton}>
              Apply to work with me
            </motion.a>
            <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={onRetake}>
              Retake the quiz
            </motion.button>
          </motion.section>
        </motion.div>
      </motion.main>
    );
  }

  return (
    <motion.main className="results" {...page}>
      <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <span className="pill">Your results</span>
          <h1 className="display">
            {first ? `${first}, your biggest leak is ${bottleneck?.name}` : `Your biggest leak is ${bottleneck?.name}`}
          </h1>
        </motion.div>
        <motion.section
          className="card bottleneck-card"
          initial={v.mp.initial(scaleIn().hidden)}
          animate={scaleIn().show}
          transition={v.mp.spring({ ...spring.bouncy, delay: 0.15 })}
        >
          <p className="part-label">Your #1 leak</p>
          <h2 className="display">{bottleneck?.name}</h2>
          <p>{bottleneck?.diagnosis}</p>
          <p><strong>Fix first:</strong> {bottleneck?.fixFirst}</p>
        </motion.section>
        <ScoresCard v={v} result={result} leakId={result.bottleneckPillarId} />
        <motion.section className="card next-card" variants={v.item}>
          <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={onFix}>
            Watch your fix
          </motion.button>
          <DmButton className="cta cta-outline" dmUrl={dmUrl} pillarName={bottleneck?.name} whileTap={v.tapButton} />
          <p className="personal">I&rsquo;ll reply personally. Your results are also in your inbox.</p>
          <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={onRetake}>
            Retake the quiz
          </motion.button>
        </motion.section>
      </motion.div>
    </motion.main>
  );
}

export function FixPage({ config, bottleneckId }) {
  const page = usePageProps();
  const v = useVariants();
  const dmUrl = config.dmUrl || 'https://ig.me/m/getsparkd';
  const applyUrl = config.applyUrl || 'https://form.typeform.com/to/sD378w1d?source=quiz';

  if (bottleneckId === 'all') {
    return (
      <motion.main className="fix" {...page}>
        <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
        <motion.div variants={v.container} initial="hidden" animate="show">
          <motion.div variants={v.item}>
            <span className="pill">Your #1 leak: All of it</span>
            <h1 className="display">It&rsquo;s not one leak — it&rsquo;s all of it.</h1>
            <p className="subhead">{config.allDiagnosis}</p>
          </motion.div>
          <motion.div variants={v.item}>
            <motion.a className="cta leopard-cta" href={applyUrl} whileTap={v.tapButton}>
              Apply to work with me
            </motion.a>
          </motion.div>
        </motion.div>
      </motion.main>
    );
  }

  const pillar = config.pillars.find((p) => p.id === bottleneckId) || config.pillars[0];
  return (
    <motion.main className="fix" {...page}>
      <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <span className="pill">Your #1 leak: {pillar.name}</span>
          <h1 className="display">{pillar.fixHeadline || `Fix your ${pillar.name} leak first.`}</h1>
          <p className="subhead">{pillar.fixSubhead}</p>
        </motion.div>
        <motion.section
          className="card video-area"
          aria-label="Your training"
          initial={v.mp.initial(scaleIn().hidden)}
          animate={scaleIn().show}
          transition={v.mp.spring({ ...spring.smooth, delay: 0.1 })}
        >
          {pillar.videoUrl ? (
            <iframe title={`${pillar.name} training`} src={pillar.videoUrl} allowFullScreen />
          ) : (
            <div className="video-placeholder">
              {pillar.videoPlaceholder || `Your ${pillar.name} training drops soon — check your email.`}
            </div>
          )}
        </motion.section>
        <motion.div variants={v.item}>
          <DmButton className="cta leopard-cta" dmUrl={dmUrl} pillarName={pillar.name} whileTap={v.tapButton} />
          <motion.a className="ghost apply-link" href={applyUrl} whileTap={v.tapSubtle}>
            Ready for 1:1 coaching? Apply here
          </motion.a>
        </motion.div>
      </motion.div>
    </motion.main>
  );
}

const ADMIN_SESSION_KEY = 'sparkd-quiz-admin-session';

function Admin({ config, onConfigSaved }) {
  const page = usePageProps();
  const v = useVariants();
  // The internal ADMIN_TOKEN lives in sessionStorage ONLY (gone when the
  // tab closes). The old localStorage copy is cleared on first load.
  const [token, setToken] = useState(() => sessionStorage.getItem(ADMIN_SESSION_KEY) || '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [leads, setLeads] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => { localStorage.removeItem('sparkd-quiz-admin'); }, []);

  function logOut() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setToken('');
    setLeads(null);
    setSelected(null);
    setDraft('');
    setMessage('');
    setLoginError('');
  }

  async function loadLeads(tok = token) {
    try {
      setLeads(await fetchLeads(tok));
      setMessage('');
    } catch (err) {
      // A rejected token means the session is no longer valid — back to login.
      if (/authorization/i.test(err.message)) { logOut(); setLoginError('Your session has ended — sign in again.'); return; }
      setMessage(err.message);
    }
  }

  // Arriving with a session token already present -> panel loads directly.
  useEffect(() => { if (token) loadLeads(token); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function onLogin(event) {
    event.preventDefault();
    setSigningIn(true);
    setLoginError('');
    try {
      const issued = await adminLogin(password);
      setPassword('');
      sessionStorage.setItem(ADMIN_SESSION_KEY, issued);
      setToken(issued);
      await loadLeads(issued);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setSigningIn(false);
    }
  }
  async function downloadCsv() {
    const res = await fetch('/api/admin/submissions/export.csv', { headers: { 'x-admin-token': token } });
    if (!res.ok) { setMessage('CSV export failed — check your coach token.'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'stuck-audit-leads.csv'; a.click();
    URL.revokeObjectURL(url);
  }
  async function saveConfig() {
    try {
      const next = JSON.parse(draft);
      onConfigSaved(await saveQuizConfig(token, next));
      setMessage('Quiz config saved.');
    } catch (err) { setMessage(err.message); }
  }

  // Password gate: until login succeeds, the login screen is ALL that
  // renders — no submissions, no config editor, no panel content.
  if (!token) {
    return (
      <motion.main className="admin admin-login" {...page}>
        <motion.div variants={v.container} initial="hidden" animate="show">
          <motion.div variants={v.item}>
            <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} />
          </motion.div>
          <motion.form className="card login-card" variants={v.item} onSubmit={onLogin}>
            <p className="eyebrow" style={{ color: 'var(--sazon-gold)', margin: 0 }}>Coach</p>
            <h1 className="display">Sign in</h1>
            <label>Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {loginError ? <p className="error" role="alert">{loginError}</p> : null}
            <motion.button type="submit" className="cta leopard-cta" whileTap={v.tapButton} disabled={signingIn}>
              {signingIn ? 'Signing in…' : 'Sign in'}
            </motion.button>
          </motion.form>
        </motion.div>
      </motion.main>
    );
  }

  return (
    <motion.main className="admin" {...page}>
      <BrandLockup subBrand={config.subBrand || 'STUCK AUDIT'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <p className="eyebrow" style={{ color: 'var(--sazon-gold)', margin: '14px 0 0' }}>Coach</p>
          <h1 className="display">Coach panel</h1>
          <div className="admin-actions">
            <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={() => loadLeads()}>Load submissions</motion.button>
            <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={logOut}>Log out</motion.button>
            <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={downloadCsv}>Export leads CSV</motion.button>
            <motion.button type="button" className="ghost" whileTap={v.tapSubtle} onClick={() => setDraft(JSON.stringify(config, null, 2))}>Edit quiz config</motion.button>
          </div>
          {message ? <p className="error" role="alert">{message}</p> : null}
        </motion.div>
        {leads ? (
          <motion.section className="card" variants={v.item} initial="hidden" animate="show">
            <h2 className="display">Submissions ({leads.length})</h2>
            {leads.map((lead) => (
              <motion.button
                type="button"
                key={lead._id}
                className="lead-row"
                whileTap={v.tapSubtle}
                onClick={() => setSelected(lead)}
              >
                <span>{lead.name} — {lead.email}</span>
                <span>
                  {lead.bottleneckPillarId} · source: {lead.source || 'direct'} ·{' '}
                  {new Date(lead.createdAt).toLocaleDateString()}
                </span>
              </motion.button>
            ))}
          </motion.section>
        ) : null}
        {selected ? (
          <motion.section className="card" variants={v.item} initial="hidden" animate="show">
            <h2 className="display">{selected.name}</h2>
            <p>Email: {selected.email} · Instagram: {selected.instagram || '—'} · Phone: {selected.phone || '—'}</p>
            <p>Source: {selected.source || 'direct'}{selected.sourceRaw ? ` (raw: ${selected.sourceRaw})` : ''}</p>
            <p>SMS consent: {selected.smsConsent ? `yes${selected.smsConsentAt ? ` (${new Date(selected.smsConsentAt).toLocaleString()})` : ''}` : 'no'} · Brevo synced: {selected.brevoSynced ? 'yes' : 'no'}</p>
            <p>Qualifiers: {Object.entries(selected.qualifiers || {}).map(([k, val]) => `${k}: ${val}`).join(' · ') || '—'}</p>
            <p>Open answer: {selected.openAnswer || '—'}</p>
            <p>Scores: {(selected.scores || []).map((s) => `${s.name} ${s.raw}/${s.max} (${s.percent}%)`).join(' · ')}</p>
            <p>Leak: {selected.bottleneckPillarId}</p>
            <h3>Answers</h3>
            <ul>{Object.entries(selected.answers || {}).map(([k, val]) => <li key={k}>{k}: {val}</li>)}</ul>
          </motion.section>
        ) : null}
        {draft ? (
          <motion.section className="card" variants={v.item} initial="hidden" animate="show">
            <h2 className="display">Quiz config (JSON)</h2>
            <textarea rows={24} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={saveConfig}>Save config</motion.button>
          </motion.section>
        ) : null}
      </motion.div>
    </motion.main>
  );
}

export function App() {
  const [config, setConfig] = useState(seedQuiz);
  const [screen, setScreen] = useState('landing');
  const [result, setResult] = useState(null);
  const [leadName, setLeadName] = useState('');
  // ?source= is captured once on load and kept in state for the submission.
  const [sourceRaw] = useState(() => new URLSearchParams(window.location.search).get('source') || '');
  // Hash route tracked in state: read on load AND on every hashchange, so
  // typing /#/admin or clicking a link in the running app actually shows
  // the coach page (previously the hash was only read during render, and
  // nothing re-rendered when it changed).
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Funnel: "viewed" = the landing page loaded (not the coach page or a
  // direct /fix link), counted once per page load.
  const viewedSent = useRef(false);
  useEffect(() => {
    if (viewedSent.current) return;
    viewedSent.current = true;
    if (window.location.hash === '#/admin' || window.location.pathname === '/fix') return;
    trackEvent('viewed', sourceRaw);
  }, [sourceRaw]);

  useEffect(() => {
    fetchQuiz().then(setConfig).catch(() => setConfig(seedQuiz));
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === '/fix') setScreen('fix');
    if (params.get('b')) setResult((r) => r || { bottleneckPillarId: params.get('b'), scores: [] });
  }, []);

  // A new screen starts at its top (AnimatedOutlet behaviour in Sazon).
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const fixBottleneck = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('b') || result?.bottleneckPillarId;
  }, [result]);

  let current;
  if (hash === '#/admin') {
    current = <Admin key="admin" config={config} onConfigSaved={setConfig} />;
  } else if (screen === 'fix' || window.location.pathname === '/fix') {
    current = <FixPage key="fix" config={config} bottleneckId={fixBottleneck} />;
  } else if (screen === 'quiz') {
    current = (
      <Scorecard
        key="quiz"
        config={config}
        sourceRaw={sourceRaw}
        onResult={(data, name) => { setResult(data); setLeadName(name); setScreen('results'); }}
      />
    );
  } else if (screen === 'results' && result) {
    current = (
      <Results
        key="results"
        config={config}
        result={result}
        name={leadName}
        onFix={() => {
          // Same destination as before (/fix?b=<pillar>) but in-app, so the
          // AnimatedOutlet-style page transition runs instead of a reload.
          window.history.pushState({}, '', `/fix?b=${result.bottleneckPillarId}`);
          setScreen('fix');
        }}
        onRetake={() => { setResult(null); setScreen('landing'); }}
      />
    );
  } else {
    current = <Landing key="landing" config={config} onStart={() => setScreen('quiz')} />;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {current}
    </AnimatePresence>
  );
}
