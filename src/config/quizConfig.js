// The STUCK Audit — V2 seed quiz (Diana's build prompt, 2026-12-17).
// Questions and result copy are DRAFTS until Diana approves the voice —
// she edits everything later in the coach panel (or here + re-seed).
// Structure: paged flow, one question per screen. Order: 12 statements
// (3 pillars x 4, max 8 per pillar), then 2 qualifiers, then the open
// question, then contact fields at the END. Scale 0/1/2.
// Every statement/qualifier/open question carries an `image` (bundled file
// name in src/assets/questions/, or a full URL Diana pastes in) + `imageAlt`.
// Leak = lowest PERCENTAGE of pillar max. Checked FIRST: if every pillar
// scores <= 3/8, the result is "all" (see scoringService).
export const seedQuiz = {
  slug: 'stuck-audit',
  title: 'The STUCK Audit',
  brandName: "SPARK'D",
  subBrand: 'STUCK AUDIT',
  hook: "Find the leak that's keeping you stuck — in under 90 seconds.",
  subhead: "You're putting in the work. Something's leaking. Let's find it.",
  steps: [
    'Answer 12 quick questions about your routine',
    'See your scores across Effort, Food and Standard',
    'Get your #1 leak and how to fix it',
  ],
  ctaLabel: 'Find my leak',
  freeNote: 'Free · Takes under 90 seconds',
  submitLabel: 'Show my results',
  scoringLabel: 'Finding your leak...',
  // Next step is a DM or the application — no booking, no pricing, ever.
  dmUrl: 'https://ig.me/m/getsparkd',
  applyUrl: 'https://form.typeform.com/to/sD378w1d?source=quiz',
  // Result copy for the "all" result (Diana writes/edits this).
  allDiagnosis:
    "You're doing everything on your own and it's all leaking at once — food, training and standards are all pulling against you at the same time. This is exactly what 1:1 coaching fixes.",
  allFixFirst: 'Apply to work with me — this is exactly what 1:1 coaching fixes.',
  // Qualifiers: shown AFTER the statements, before contact. Required, NOT scored.
  qualifiers: [
    {
      id: 'ageRange',
      label: 'How old are you?',
      options: ['Under 30', '30–39', '40–49', '50+'],
      image: 'q-age.webp',
      imageAlt: 'Diana smiling with a coffee at a café table',
    },
    {
      id: 'coachingInterest',
      label: 'If you had the right plan and the right coach, would you be open to 1:1 coaching?',
      options: ['Yes', 'Maybe', 'No, I just want free tips'],
      image: 'q-coaching.webp',
      imageAlt: 'Diana at a table with her notebook and phone, coaching',
    },
  ],
  // Open question: after the qualifiers, before contact. Optional.
  openQuestion: {
    id: 'fixOneThing',
    label: 'If you could change one thing about your body or routine in the next 30 days, what would it be?',
    placeholder: 'Tell us in your own words...',
    image: 'q-open.webp',
    imageAlt: 'Diana writing in a journal at her kitchen table',
  },
  scale: [
    { value: 0, label: 'Not yet', tone: 'low' },
    { value: 1, label: 'Some days', tone: 'mid' },
    { value: 2, label: 'Most days', tone: 'high' },
  ],
  pillars: [
    {
      id: 'food',
      name: 'FOOD',
      tagline: 'What you eat, how much, and your weekends',
      accent: '#A07C2C',
      diagnosis:
        'You\'re putting in the work, but your food isn\'t matching it. "Eating healthy" without knowing your protein and calories — and weekends that undo the week — keeps you stuck.',
      fixFirst:
        'Start with protein: hit a palm-sized portion at every meal for 7 days. Keep your rice and tortillas — just measure them.',
      fixHeadline: 'Fix your FOOD leak first.',
      fixSubhead: 'Watch your FOOD training below, then DM me and we will put your first fix in place together.',
      videoUrl: '',
      videoPlaceholder: 'Your FOOD training drops soon — check your email.',
    },
    {
      id: 'effort',
      name: 'EFFORT',
      tagline: "How you train and whether it's progressing",
      accent: '#85651F',
      diagnosis:
        "You're showing up, but your training isn't progressing. Same workouts, no plan, no tracking = your body has no reason to change.",
      fixFirst:
        'Follow a written plan and write down every weight you lift this week. Next week, beat one number.',
      fixHeadline: 'Fix your EFFORT leak first.',
      fixSubhead: 'Watch your EFFORT training below, then DM me and we will put your first fix in place together.',
      videoUrl: '',
      videoPlaceholder: 'Your EFFORT training drops soon — check your email.',
    },
    {
      id: 'standard',
      name: 'STANDARD',
      tagline: 'Sleep, consistency, and putting yourself first',
      accent: '#6E1423',
      diagnosis:
        'You know what to do — life keeps winning. Short sleep, Monday restarts and putting yourself last make every other habit fall apart.',
      fixFirst:
        'Set one non-negotiable: 3 workouts on your calendar this week, like meetings. No Monday restarts.',
      fixHeadline: 'Fix your STANDARD leak first.',
      fixSubhead: 'Watch your STANDARD training below, then DM me and we will put your first fix in place together.',
      videoUrl: '',
      videoPlaceholder: 'Your STANDARD training drops soon — check your email.',
    },
  ],
  statements: [
    { id: 'f1', pillarId: 'food', text: 'I know roughly how much protein I eat in a day.', image: 'f1.webp', imageAlt: 'Chicken burrito bowl with rice, beans and guacamole' },
    { id: 'f2', pillarId: 'food', text: 'I know roughly how many calories I eat — not just "I eat healthy."', image: 'f2.webp', imageAlt: 'Meal-prep containers and a plated weekday lunch on a kitchen counter' },
    { id: 'f3', pillarId: 'food', text: 'My weekends look about the same as my weekdays.', image: 'f3.webp', imageAlt: 'Steak kabobs with grilled peppers and onion on a sharing platter' },
    { id: 'f4', pillarId: 'food', text: 'I keep my cultural foods (rice, tortillas, etc.) in my plan and still see results.', image: 'f4.webp', imageAlt: 'Plated meal with rice, warm tortillas, chicken and beans' },
    { id: 'e1', pillarId: 'effort', text: 'I follow a written training plan every time I work out.', image: 'e1.webp', imageAlt: 'Training notebook beside dumbbells, Diana tying her shoe at the gym' },
    { id: 'e2', pillarId: 'effort', text: 'I track my weights and try to beat them over time.', image: 'e2.webp', imageAlt: 'Hand writing weights in a training log book' },
    { id: 'e3', pillarId: 'effort', text: 'My workouts get harder over time instead of staying the same.', image: 'e3.webp', imageAlt: 'Diana training hard with a heavy dumbbell at the gym' },
    { id: 'e4', pillarId: 'effort', text: 'I lift weights to change my body — not just cardio and classes.', image: 'e4.webp', imageAlt: 'Diana lifting in the free-weights area of a gym' },
    { id: 's1', pillarId: 'standard', text: 'I sleep 7+ hours most nights.', image: 's1.webp', imageAlt: 'Calm bedroom in morning light with a neatly made bed' },
    { id: 's2', pillarId: 'standard', text: 'I keep going when life gets busy — holidays, travel, work weeks.', image: 's2.webp', imageAlt: 'Weekly planner with workouts written in like meetings, gym bag ready' },
    { id: 's3', pillarId: 'standard', text: "I don't wait until Monday to start over.", image: 's3.webp', imageAlt: 'Workout clothes laid out with coffee on a weekday morning' },
    { id: 's4', pillarId: 'standard', text: 'I make my workouts a priority, not something I fit in after everyone else.', image: 's4.webp', imageAlt: 'Diana doing an early-morning home workout while the house is quiet' },
  ],
};
