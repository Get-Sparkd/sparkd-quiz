// TEMPLATE seed quiz — Diana: replace pillars, statements, qualifiers and
// result/fix copy with your real quiz in the coach panel (or edit this file
// and re-seed). Structure: ONE scrolling scorecard, 12 statements grouped
// in 3 pillars with UNEVEN counts (6 / 2 / 4), 3-point scale (0/1/2).
// Bottleneck = lowest PERCENTAGE of pillar max (max = statements x 2).
export const seedQuiz = {
  slug: 'bottleneck-finder',
  title: 'The Bottleneck Finder',
  brandName: "SPARK'D",
  subBrand: 'QUIZ',
  hook: 'Find the one thing holding your progress back in under 3 minutes.',
  subhead: 'Answer honestly — there are no right answers, only the one bottleneck worth fixing first.',
  steps: [
    'Rate 12 statements about your routine',
    'See your scores across 3 pillars',
    'Get your #1 bottleneck and what to fix first',
  ],
  ctaLabel: 'Find my bottleneck',
  freeNote: 'Free · Takes under 3 minutes',
  submitLabel: 'Show my results',
  scoringLabel: 'Scoring your results...',
  bookingUrl: '',
  bookingEmbedUrl: '',
  // Lead-capture qualifier dropdowns shown in "About you" at the TOP of the
  // scorecard, before the statements. Diana: change labels/options freely.
  qualifiers: [
    {
      id: 'fitnessLevel',
      label: 'Where are you starting from?',
      options: ['Just getting started', 'Back after a break', 'Training consistently', 'Advanced / athlete'],
    },
    {
      id: 'primaryGoal',
      label: 'What is your main goal right now?',
      options: ['Lose fat', 'Build strength / muscle', 'Feel better day to day', 'Stay consistent for good'],
    },
  ],
  // Open-ended question at the BOTTOM of the scorecard, after the statements.
  openQuestion: {
    id: 'fixOneThing',
    label: 'If you could change one thing about your routine in the next 30 days, what would it be?',
    placeholder: 'Tell us in your own words...',
  },
  scale: [
    { value: 0, label: 'Not true yet', tone: 'low' },
    { value: 1, label: 'Sometimes', tone: 'mid' },
    { value: 2, label: 'Nailed it', tone: 'high' },
  ],
  pillars: [
    {
      id: 'fuel',
      name: 'Fuel',
      tagline: 'How you eat and hydrate day to day',
      accent: '#b98a1c',
      diagnosis:
        'When eating is reactive instead of planned, energy, cravings and consistency all wobble through the day. No training plan can out-work an unplanned kitchen, which is why this is worth fixing before anything else.',
      fixFirst:
        'Start with one anchor meal: build your first meal of the day around protein, and plan it the night before so the rest of the day stops being guesswork.',
      fixHeadline: 'Fix your Fuel first — one planned meal changes the whole day.',
      fixSubhead: 'Watch the short walkthrough, then book a strategy call and we will map your first two weeks of anchor meals together.',
      videoUrl: '',
    },
    {
      id: 'move',
      name: 'Move',
      tagline: 'How consistently you train and move',
      accent: '#7a5c00',
      diagnosis:
        'The plan is rarely the problem — the repeatable rhythm is. When sessions only happen on motivated days, progress stalls no matter how good the workouts look on paper.',
      fixFirst:
        'Shrink the target: schedule three short, non-negotiable sessions this week and put them on your calendar like appointments. Consistency beats intensity right now.',
      fixHeadline: 'Fix your Move first — smaller sessions, never missed.',
      fixSubhead: 'Watch the short walkthrough, then book a strategy call and we will build a weekly rhythm that survives your real schedule.',
      videoUrl: '',
    },
    {
      id: 'recover',
      name: 'Recover',
      tagline: 'Sleep, stress and the habits that hold it together',
      accent: '#5c4a12',
      diagnosis:
        'Poor sleep and unmanaged stress quietly tax every other habit you are trying to build. Fix recovery first and Fuel and Move usually rise with it, without adding anything new to your plate.',
      fixFirst:
        'Pick a shutdown time and protect it for seven nights: screens down, lights low, same wake time. Recovery is where the work you already do actually turns into results.',
      fixHeadline: 'Fix your Recover first — protect the shutdown, wake up ready.',
      fixSubhead: 'Watch the short walkthrough, then book a strategy call and we will design a wind-down routine you can actually keep.',
      videoUrl: '',
    },
  ],
  statements: [
    { id: 's1', pillarId: 'fuel', text: 'I plan most of my meals before the day starts.' },
    { id: 's2', pillarId: 'fuel', text: 'I eat protein at most meals without having to think about it.' },
    { id: 's3', pillarId: 'fuel', text: 'I rarely skip meals and then overeat later.' },
    { id: 's4', pillarId: 'fuel', text: 'I drink enough water that I seldom feel drained by mid-afternoon.' },
    { id: 's5', pillarId: 'fuel', text: 'I keep food at home that makes the healthy choice the easy choice.' },
    { id: 's6', pillarId: 'fuel', text: 'I know roughly how much I eat in a day, without guessing.' },
    { id: 's7', pillarId: 'move', text: 'I follow a set weekly schedule for my workouts or movement.' },
    { id: 's8', pillarId: 'move', text: 'When a session gets missed, I get back on track within a day or two.' },
    { id: 's9', pillarId: 'recover', text: 'I get seven or more hours of sleep most nights.' },
    { id: 's10', pillarId: 'recover', text: 'I have a wind-down routine that helps me fall asleep.' },
    { id: 's11', pillarId: 'recover', text: 'I manage stress without it derailing my eating or training.' },
    { id: 's12', pillarId: 'recover', text: 'I wake up feeling rested most mornings.' },
  ],
  fixSteps: [
    'We look at your scorecard together and confirm the bottleneck.',
    'We build your first fix for your {bottleneck} pillar, sized to your real week.',
    'You leave with the plan, the start date, and exactly what happens next.',
  ],
};
