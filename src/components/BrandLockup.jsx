import sparkdMark from '../assets/sparkd-mark.png';

/**
 * Shared Spark'd brand pieces — white, sleek, gold. Mirrors Sazon's
 * sazon.tsx BrandMark / BrandLockup.
 *
 * Jake's real SPARK'D swoosh mark (derived from the supplied logo file,
 * never redrawn).
 */
export function BrandMark({ className = 'brand-mark' }) {
  return <img src={sparkdMark} alt="Spark'd" className={className} />;
}

/**
 * Full lockup: Jake's real black mark + SPARK'D wordmark in black, with
 * QUIZ under it in gold serif capitals, widely letter-spaced — the same
 * treatment SAZON gets in Sazon's lockup (sparkd-sazon-logo.png), rebuilt
 * as live type so it can say QUIZ instead of SAZON.
 *
 * `size="compact"` renders the one-line header variant used on the
 * scorecard, fix page and coach panel.
 */
export function BrandLockup({ subBrand = 'QUIZ', size = 'full' }) {
  if (size === 'compact') {
    return (
      <div className="brand-lockup brand-lockup--compact" aria-label={`Spark'd ${subBrand}`}>
        <BrandMark className="brand-mark brand-mark--compact" />
        <span className="brand-wordmark brand-wordmark--compact">SPARK&rsquo;D</span>
        <span className="brand-subbrand brand-subbrand--compact">{subBrand}</span>
      </div>
    );
  }
  return (
    <div className="brand-lockup" aria-label={`Spark'd ${subBrand}`}>
      <BrandMark className="brand-mark" />
      <span className="brand-wordmark">SPARK&rsquo;D</span>
      <span className="brand-subbrand">{subBrand}</span>
    </div>
  );
}
