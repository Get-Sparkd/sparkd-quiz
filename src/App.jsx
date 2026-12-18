import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { seedQuiz } from './config/quizConfig.js';
import { fetchQuiz, submitQuiz, fetchLeads, saveQuizConfig } from './lib/api.js';
import { BrandLockup } from './components/BrandLockup.jsx';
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

function Landing({ config, onStart }) {
  const page = usePageProps();
  const v = useVariants();
  return (
    <motion.main className="landing" {...page}>
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <BrandLockup subBrand={config.subBrand || 'QUIZ'} />
        </motion.div>
        <motion.div className="pill-row" aria-label="Pillars" variants={v.item}>
          {config.pillars.map((p) => (
            <span key={p.id} className="pill">{p.name}</span>
          ))}
        </motion.div>
        <motion.h1 className="display" variants={v.item}>{config.hook}</motion.h1>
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

function Scorecard({ config, onResult }) {
  const page = usePageProps();
  const v = useVariants();
  const [lead, setLead] = useState({ name: '', instagram: '', email: '' });
  const [qualifiers, setQualifiers] = useState({});
  const [answers, setAnswers] = useState({});
  const [openAnswer, setOpenAnswer] = useState('');
  const [error, setError] = useState('');
  const [scoring, setScoring] = useState(false);

  const answered = Object.keys(answers).length;
  const total = config.statements.length;

  async function onSubmit(event) {
    event.preventDefault();
    if (answered < total) { setError(`Please answer all ${total} statements (${answered} of ${total} answered).`); return; }
    if (!lead.name.trim() || !lead.email.trim()) { setError('Please add your name and the email where we should send your results.'); return; }
    setError('');
    setScoring(true);
    try {
      const data = await submitQuiz({ ...lead, qualifiers, openAnswer, answers });
      // Brief interstitial before results, mirroring the reference flow.
      setTimeout(() => onResult(data, lead.name), 900);
    } catch (err) {
      setScoring(false);
      setError(err.message);
    }
  }

  if (scoring) {
    return (
      <motion.main className="scoring" aria-live="polite" {...page}>
        <div className="spinner" aria-hidden="true" />
        <p>{config.scoringLabel || 'Scoring your results...'}</p>
      </motion.main>
    );
  }

  return (
    <motion.main className="scorecard" {...page}>
      <div className="progress-sticky">
        <div className="progress-track">
          <motion.div
            className="progress-fill"
            initial={false}
            animate={{ width: `${(answered / total) * 100}%` }}
            transition={v.mp.spring(spring.smooth)}
          />
        </div>
        <p className="progress-text">{answered} of {total} answered</p>
      </div>
      <BrandLockup subBrand={config.subBrand || 'QUIZ'} size="compact" />
      <form onSubmit={onSubmit}>
        <motion.section
          className="card"
          aria-label="About you"
          variants={v.item}
          initial="hidden"
          animate="show"
        >
          <p className="eyebrow" style={{ color: 'var(--sazon-gold)', margin: '0 0 6px' }}>Before you start</p>
          <h2 className="display">About you</h2>
          <label>Name
            <input value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} required />
          </label>
          <label>Instagram handle
            <input value={lead.instagram} placeholder="@yourhandle" onChange={(e) => setLead({ ...lead, instagram: e.target.value })} />
          </label>
          {(config.qualifiers || []).map((q) => (
            <label key={q.id}>{q.label}
              <select value={qualifiers[q.id] || ''} onChange={(e) => setQualifiers({ ...qualifiers, [q.id]: e.target.value })}>
                <option value="">Select...</option>
                {q.options.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ))}
        </motion.section>

        {config.pillars.map((pillar, partIndex) => (
          <motion.section
            key={pillar.id}
            className="card"
            aria-label={pillar.name}
            variants={v.container}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-40px' }}
          >
            <motion.div variants={v.item}>
              <p className="part-label">Part {partIndex + 1}</p>
              <h2 className="display">{pillar.name}</h2>
              <p className="tagline">{pillar.tagline}</p>
            </motion.div>
            {config.statements.filter((s) => s.pillarId === pillar.id).map((statement) => (
              <motion.fieldset key={statement.id} className="statement" variants={v.item}>
                <legend>{statement.text}</legend>
                <div className="scale-row">
                  {config.scale.map((option) => {
                    const selected = answers[statement.id] === option.value;
                    return (
                      <motion.button
                        type="button"
                        key={option.value}
                        className={`scale-pill ${TONE_CLASS[option.tone] || ''} ${selected ? 'selected' : ''}`}
                        aria-pressed={selected}
                        whileTap={v.tapButton}
                        animate={{ scale: selected ? 1.04 : 1 }}
                        transition={v.mp.spring(spring.micro)}
                        onClick={() => setAnswers({ ...answers, [statement.id]: option.value })}
                      >{option.label}</motion.button>
                    );
                  })}
                </div>
              </motion.fieldset>
            ))}
          </motion.section>
        ))}

        <motion.section
          className="card"
          aria-label="One more thing"
          variants={v.item}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-40px' }}
        >
          {config.openQuestion ? (
            <label className="open-label">{config.openQuestion.label}
              <textarea rows={4} placeholder={config.openQuestion.placeholder || ''} value={openAnswer} onChange={(e) => setOpenAnswer(e.target.value)} />
            </label>
          ) : null}
          <label>Where should we send your results?
            <input type="email" value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} required />
          </label>
        </motion.section>

        {error ? <p className="error" role="alert">{error}</p> : null}
        <motion.button type="submit" className="cta leopard-cta" whileTap={v.tapButton}>
          {config.submitLabel || 'Show my results'}
        </motion.button>
      </form>
    </motion.main>
  );
}

function scoreTone(percent) {
  if (percent < 40) return 'tone-low';
  if (percent < 70) return 'tone-mid';
  return 'tone-high';
}

export function Results({ config, result, name, onFix, onRetake }) {
  const page = usePageProps();
  const v = useVariants();
  const bottleneck = config.pillars.find((p) => p.id === result.bottleneckPillarId);
  return (
    <motion.main className="results" {...page}>
      <BrandLockup subBrand={config.subBrand || 'QUIZ'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <span className="pill">Your results</span>
          <h1 className="display">Your #1 bottleneck is {bottleneck?.name}</h1>
          {name ? <p className="personal">{name}, here is what your scorecard says — and the one thing to fix first.</p> : null}
        </motion.div>
        <motion.section
          className="card bottleneck-card"
          initial={v.mp.initial(scaleIn().hidden)}
          animate={scaleIn().show}
          transition={v.mp.spring({ ...spring.bouncy, delay: 0.15 })}
        >
          <p className="part-label">Your #1 Bottleneck</p>
          <h2 className="display">{bottleneck?.name}</h2>
          <p>{bottleneck?.diagnosis}</p>
          <p><strong>Fix first:</strong> {bottleneck?.fixFirst}</p>
        </motion.section>
        <motion.section className="card" aria-label="Your scores" variants={v.item}>
          <h2 className="display">Your scores</h2>
          {result.scores.map((score, i) => (
            <div key={score.pillarId} className="score-row">
              <div className="score-head">
                <span>
                  {score.name}
                  {score.pillarId === result.bottleneckPillarId
                    ? <em className="bottleneck-tag leopard-cta">#1 bottleneck</em>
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
        <motion.section className="card next-card" variants={v.item}>
          <h2 className="display">What&rsquo;s next?</h2>
          <p>Your {bottleneck?.name} score is the ceiling on everything else. Fix that first — the rest gets easier.</p>
          <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={onFix}>
            Show me how to fix it
          </motion.button>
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
  const pillar = config.pillars.find((p) => p.id === bottleneckId) || config.pillars[0];
  const bookingUrl = config.bookingUrl || '';
  const embedUrl = config.bookingEmbedUrl || '';
  return (
    <motion.main className="fix" {...page}>
      <BrandLockup subBrand={config.subBrand || 'QUIZ'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <span className="pill">Your #1 bottleneck: {pillar.name}</span>
          <h1 className="display">{pillar.fixHeadline || `Fix your ${pillar.name} first.`}</h1>
          <p className="subhead">{pillar.fixSubhead}</p>
        </motion.div>
        <motion.section
          className="card video-area"
          aria-label="Walkthrough video"
          initial={v.mp.initial(scaleIn().hidden)}
          animate={scaleIn().show}
          transition={v.mp.spring({ ...spring.smooth, delay: 0.1 })}
        >
          {pillar.videoUrl ? (
            <iframe title={`${pillar.name} walkthrough`} src={pillar.videoUrl} allowFullScreen />
          ) : (
            <div className="video-placeholder">Video walkthrough coming soon</div>
          )}
        </motion.section>
        <motion.div variants={v.item}>
          {bookingUrl ? (
            <motion.a className="cta leopard-cta" href={bookingUrl} whileTap={v.tapButton}>Book a strategy call</motion.a>
          ) : (
            <button type="button" className="cta leopard-cta" disabled>Book a strategy call</button>
          )}
        </motion.div>
        <motion.section className="card" aria-label="What happens on the call" variants={v.item}>
          <h2 className="display">What happens on the call</h2>
          <ol className="steps-list">
            {(config.fixSteps || []).map((step, i) => (
              <li key={step}><span className="step-num">{i + 1}</span>{step.replace('{bottleneck}', pillar.name)}</li>
            ))}
          </ol>
        </motion.section>
        <motion.section className="card booking-area" aria-label="Book your call" variants={v.item}>
          {embedUrl ? (
            <iframe title="Book your strategy call" src={embedUrl} />
          ) : (
            <div className="video-placeholder">Booking opens here — add the booking embed link in the coach panel.</div>
          )}
        </motion.section>
      </motion.div>
    </motion.main>
  );
}

function Admin({ config, onConfigSaved }) {
  const page = usePageProps();
  const v = useVariants();
  const [token, setToken] = useState(localStorage.getItem('sparkd-quiz-admin') || '');
  const [leads, setLeads] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');

  async function loadLeads() {
    try {
      localStorage.setItem('sparkd-quiz-admin', token);
      setLeads(await fetchLeads(token));
      setMessage('');
    } catch (err) { setMessage(err.message); }
  }
  async function downloadCsv() {
    const res = await fetch('/api/admin/submissions/export.csv', { headers: { 'x-admin-token': token } });
    if (!res.ok) { setMessage('CSV export failed — check your coach token.'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'sparkd-quiz-leads.csv'; a.click();
    URL.revokeObjectURL(url);
  }
  async function saveConfig() {
    try {
      const next = JSON.parse(draft);
      onConfigSaved(await saveQuizConfig(token, next));
      setMessage('Quiz config saved.');
    } catch (err) { setMessage(err.message); }
  }

  return (
    <motion.main className="admin" {...page}>
      <BrandLockup subBrand={config.subBrand || 'QUIZ'} size="compact" />
      <motion.div variants={v.container} initial="hidden" animate="show">
        <motion.div variants={v.item}>
          <p className="eyebrow" style={{ color: 'var(--sazon-gold)', margin: '14px 0 0' }}>Coach</p>
          <h1 className="display">Coach panel</h1>
          <label>Coach token (ADMIN_TOKEN)
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
          <div className="admin-actions">
            <motion.button type="button" className="cta leopard-cta" whileTap={v.tapButton} onClick={loadLeads}>Load submissions</motion.button>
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
                <span>{lead.bottleneckPillarId} · {new Date(lead.createdAt).toLocaleDateString()}</span>
              </motion.button>
            ))}
          </motion.section>
        ) : null}
        {selected ? (
          <motion.section className="card" variants={v.item} initial="hidden" animate="show">
            <h2 className="display">{selected.name}</h2>
            <p>Email: {selected.email} · Instagram: {selected.instagram || '—'}</p>
            <p>Qualifiers: {Object.entries(selected.qualifiers || {}).map(([k, val]) => `${k}: ${val}`).join(' · ') || '—'}</p>
            <p>Open answer: {selected.openAnswer || '—'}</p>
            <p>Scores: {(selected.scores || []).map((s) => `${s.name} ${s.raw}/${s.max} (${s.percent}%)`).join(' · ')}</p>
            <p>Bottleneck: {selected.bottleneckPillarId}</p>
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
  if (window.location.hash === '#/admin') {
    current = <Admin key="admin" config={config} onConfigSaved={setConfig} />;
  } else if (screen === 'fix' || window.location.pathname === '/fix') {
    current = <FixPage key="fix" config={config} bottleneckId={fixBottleneck} />;
  } else if (screen === 'quiz') {
    current = (
      <Scorecard
        key="quiz"
        config={config}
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
