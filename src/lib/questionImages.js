// Bundled per-question images for the STUCK Audit.
//
// The quiz config (frontend seed + coach panel) carries an `image` field per
// statement / qualifier / open question. Diana can swap an image two ways:
//   1. Set `image` to the file name of another bundled asset below
//      (e.g. "f2.webp"), or to the item's id ("f1" also works).
//   2. Set `image` to a full URL (https://...) — used as-is, nothing bundled.
// An empty/missing `image` falls back to the bundled asset for the item id,
// and if that does not exist either, no image renders (never a broken img).
import f1 from '../assets/questions/f1.webp';
import f2 from '../assets/questions/f2.webp';
import f3 from '../assets/questions/f3.webp';
import f4 from '../assets/questions/f4.webp';
import e1 from '../assets/questions/e1.webp';
import e2 from '../assets/questions/e2.webp';
import e3 from '../assets/questions/e3.webp';
import e4 from '../assets/questions/e4.webp';
import s1 from '../assets/questions/s1.webp';
import s2 from '../assets/questions/s2.webp';
import s3 from '../assets/questions/s3.webp';
import s4 from '../assets/questions/s4.webp';
import qAge from '../assets/questions/q-age.webp';
import qCoaching from '../assets/questions/q-coaching.webp';
import qOpen from '../assets/questions/q-open.webp';

export const QUESTION_IMAGES = {
  'f1.webp': f1,
  'f2.webp': f2,
  'f3.webp': f3,
  'f4.webp': f4,
  'e1.webp': e1,
  'e2.webp': e2,
  'e3.webp': e3,
  'e4.webp': e4,
  's1.webp': s1,
  's2.webp': s2,
  's3.webp': s3,
  's4.webp': s4,
  'q-age.webp': qAge,
  'q-coaching.webp': qCoaching,
  'q-open.webp': qOpen,
  // Friendly aliases keyed by config item id.
  f1, f2, f3, f4, e1, e2, e3, e4, s1, s2, s3, s4,
  ageRange: qAge,
  coachingInterest: qCoaching,
  fixOneThing: qOpen,
};

// Resolve a config `image` value (+ the item id as fallback) to a src.
// Returns '' when there is nothing to show.
export function resolveQuestionImage(image, id) {
  if (typeof image === 'string' && image.trim()) {
    const value = image.trim();
    if (/^(https?:)?\/\//.test(value) || value.startsWith('/')) return value;
    if (QUESTION_IMAGES[value]) return QUESTION_IMAGES[value];
  }
  if (id && QUESTION_IMAGES[id]) return QUESTION_IMAGES[id];
  return '';
}
