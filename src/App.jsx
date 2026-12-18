import { useEffect, useMemo, useState } from 'react';
import { seedQuiz } from './config/quizConfig.js';
import { fetchQuiz, submitQuiz, fetchLeads, saveQuizConfig } from './lib/api.js';

const TONE_CLASS = { low: 'tone-low', mid: 'tone-mid', high: 'tone-high' };

function Brand({ config }) {
  return (
    <header className="brand">
      <div className="brand-name">{config.brandName || "SPARK'D"}</div>
      <div className="brand-sub">{config.subBrand || 'QUIZ'}</div>
    </header>
  );
}

function Landing({ config, onStart }) {
  return (
    <main className="landing">
      <Brand config={config} />
      <div className="pill-row" aria-label="Pillars">
        {config.pillars.map((p) => (
          <span key={p.id} className="pill">{p.name}</span>
        ))}
      </div>
      <h1>{config.hook}</h1>
      {config.subhead ? <p className="subhead">{config.subhead}</p> : null}
      <section className="steps" aria-label="How it works">
        <h2>How it works</h2>
        <ol>
          {config.steps.map((step, i) => (
            <li key={step}><span className="step-num">{i + 1}</span>{step}</li>
          ))}
        </ol>
      </section>
      <button type="button" className="cta leopard" onClick={onStart}>{config.ctaLabel}</button>
      <p className="free-note">{config.freeNote}</p>
    </main>
  );
}

function Scorecard({ config, onResult }) {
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
      <main className="scoring" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>{config.scoringLabel || 'Scoring your results...'}</p>
      </main>
    );
  }

  return (
    <main className="scorecard">
      <div className="progress-sticky">
        <div className="progress-track"><div className="progress-fill" style={{ width: `${(answered / total) * 100}%` }} /></div>
        <p className="progress-text">{answered} of {total} answered</p>
      </div>
      <Brand config={config} />
      <form onSubmit={onSubmit}>
        <section className="card" aria-label="About you">
          <h2>About you</h2>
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
        </section>

        {config.pillars.map((pillar, partIndex) => (
          <section key={pillar.id} className="card" aria-label={pillar.name}>
            <p className="part-label">Part {partIndex + 1}</p>
            <h2>{pillar.name}</h2>
            <p className="tagline">{pillar.tagline}</p>
            {config.statements.filter((s) => s.pillarId === pillar.id).map((statement) => (
              <fieldset key={statement.id} className="statement">
                <legend>{statement.text}</legend>
                <div className="scale-row">
                  {config.scale.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={`scale-pill ${TONE_CLASS[option.tone] || ''} ${answers[statement.id] === option.value ? 'selected' : ''}`}
                      aria-pressed={answers[statement.id] === option.value}
                      onClick={() => setAnswers({ ...answers, [statement.id]: option.value })}
                    >{option.label}</button>
                  ))}
                </div>
              </fieldset>
            ))}
          </section>
        ))}

        <section className="card" aria-label="One more thing">
          {config.openQuestion ? (
            <label className="open-label">{config.openQuestion.label}
              <textarea rows={4} placeholder={config.openQuestion.placeholder || ''} value={openAnswer} onChange={(e) => setOpenAnswer(e.target.value)} />
            </label>
          ) : null}
          <label>Where should we send your results?
            <input type="email" value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} required />
          </label>
        </section>

        {error ? <p className="error" role="alert">{error}</p> : null}
        <button type="submit" className="cta leopard">{config.submitLabel || 'Show my results'}</button>
      </form>
    </main>
  );
}

function scoreTone(percent) {
  if (percent < 40) return 'tone-low';
  if (percent < 70) return 'tone-mid';
  return 'tone-high';
}

export function Results({ config, result, name, onFix, onRetake }) {
  const bottleneck = config.pillars.find((p) => p.id === result.bottleneckPillarId);
  return (
    <main className="results">
      <Brand config={config} />
      <span className="pill">Your results</span>
      <h1>Your #1 bottleneck is {bottleneck?.name}</h1>
      {name ? <p className="personal">{name}, here is what your scorecard says — and the one thing to fix first.</p> : null}
      <section className="card bottleneck-card">
        <p className="part-label">#1 bottleneck</p>
        <h2>{bottleneck?.name}</h2>
        <p>{bottleneck?.diagnosis}</p>
        <p><strong>Fix first:</strong> {bottleneck?.fixFirst}</p>
      </section>
      <section className="card" aria-label="Your scores">
        <h2>Your scores</h2>
        {result.scores.map((score) => (
          <div key={score.pillarId} className="score-row">
            <div className="score-head">
              <span>{score.name} {score.pillarId === result.bottleneckPillarId ? <em className="bottleneck-tag">#1 bottleneck</em> : null}</span>
              <span>{score.raw}/{score.max}</span>
            </div>
            <div className="bar-track"><div className={`bar-fill ${scoreTone(score.percent)}`} style={{ width: `${score.percent}%` }} /></div>
          </div>
        ))}
      </section>
      <section className="card next-card">
        <h2>What's next?</h2>
        <p>Your {bottleneck?.name} score is the ceiling on everything else. Fix that first — the rest gets easier.</p>
        <button type="button" className="cta leopard" onClick={onFix}>Show me how to fix it</button>
        <button type="button" className="ghost" onClick={onRetake}>Retake the quiz</button>
      </section>
    </main>
  );
}

export function FixPage({ config, bottleneckId }) {
  const pillar = config.pillars.find((p) => p.id === bottleneckId) || config.pillars[0];
  const bookingUrl = config.bookingUrl || '';
  const embedUrl = config.bookingEmbedUrl || '';
  return (
    <main className="fix">
      <Brand config={config} />
      <span className="pill">{pillar.name} is your #1 bottleneck</span>
      <h1>{pillar.fixHeadline || `Fix your ${pillar.name} first.`}</h1>
      <p className="subhead">{pillar.fixSubhead}</p>
      <section className="card video-area" aria-label="Walkthrough video">
        {pillar.videoUrl ? (
          <iframe title={`${pillar.name} walkthrough`} src={pillar.videoUrl} allowFullScreen />
        ) : (
          <div className="video-placeholder">Video walkthrough coming soon</div>
        )}
      </section>
      {bookingUrl ? (
        <a className="cta leopard" href={bookingUrl}>Book a strategy call</a>
      ) : (
        <button type="button" className="cta leopard" disabled>Book a strategy call</button>
      )}
      <section className="card" aria-label="What happens on the call">
        <h2>What happens on the call</h2>
        <ol className="steps-list">
          {(config.fixSteps || []).map((step, i) => (
            <li key={step}><span className="step-num">{i + 1}</span>{step.replace('{bottleneck}', pillar.name)}</li>
          ))}
        </ol>
      </section>
      <section className="card booking-area" aria-label="Book your call">
        {embedUrl ? (
          <iframe title="Book your strategy call" src={embedUrl} />
        ) : (
          <div className="video-placeholder">Booking opens here — add the booking embed link in the coach panel.</div>
        )}
      </section>
    </main>
  );
}

function Admin({ config, onConfigSaved }) {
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
    <main className="admin">
      <Brand config={config} />
      <h1>Coach panel</h1>
      <label>Coach token (ADMIN_TOKEN)
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} />
      </label>
      <div className="admin-actions">
        <button type="button" className="cta leopard" onClick={loadLeads}>Load submissions</button>
        <button type="button" className="ghost" onClick={downloadCsv}>Export leads CSV</button>
        <button type="button" className="ghost" onClick={() => setDraft(JSON.stringify(config, null, 2))}>Edit quiz config</button>
      </div>
      {message ? <p className="error" role="alert">{message}</p> : null}
      {leads ? (
        <section className="card">
          <h2>Submissions ({leads.length})</h2>
          {leads.map((lead) => (
            <button type="button" key={lead._id} className="lead-row" onClick={() => setSelected(lead)}>
              <span>{lead.name} — {lead.email}</span>
              <span>{lead.bottleneckPillarId} · {new Date(lead.createdAt).toLocaleDateString()}</span>
            </button>
          ))}
        </section>
      ) : null}
      {selected ? (
        <section className="card">
          <h2>{selected.name}</h2>
          <p>Email: {selected.email} · Instagram: {selected.instagram || '—'}</p>
          <p>Qualifiers: {Object.entries(selected.qualifiers || {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'}</p>
          <p>Open answer: {selected.openAnswer || '—'}</p>
          <p>Scores: {(selected.scores || []).map((s) => `${s.name} ${s.raw}/${s.max} (${s.percent}%)`).join(' · ')}</p>
          <p>Bottleneck: {selected.bottleneckPillarId}</p>
          <h3>Answers</h3>
          <ul>{Object.entries(selected.answers || {}).map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul>
        </section>
      ) : null}
      {draft ? (
        <section className="card">
          <h2>Quiz config (JSON)</h2>
          <textarea rows={24} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="button" className="cta leopard" onClick={saveConfig}>Save config</button>
        </section>
      ) : null}
    </main>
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

  const fixBottleneck = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('b') || result?.bottleneckPillarId;
  }, [result]);

  if (window.location.hash === '#/admin') {
    return <Admin config={config} onConfigSaved={setConfig} />;
  }
  if (screen === 'fix' || window.location.pathname === '/fix') {
    return <FixPage config={config} bottleneckId={fixBottleneck} />;
  }
  if (screen === 'quiz') {
    return <Scorecard config={config} onResult={(data, name) => { setResult(data); setLeadName(name); setScreen('results'); }} />;
  }
  if (screen === 'results' && result) {
    return (
      <Results
        config={config}
        result={result}
        name={leadName}
        onFix={() => { window.location.href = `/fix?b=${result.bottleneckPillarId}`; }}
        onRetake={() => { setResult(null); setScreen('landing'); }}
      />
    );
  }
  return <Landing config={config} onStart={() => setScreen('quiz')} />;
}
