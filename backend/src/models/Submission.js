import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    quizSlug: { type: String, required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, index: true },
    instagram: String,
    // US phone, stored as E.164 (+1XXXXXXXXXX)
    phone: String,
    // SMS consent — nobody gets texted unless smsConsent === true.
    // smsConsentAt is set only when consent was given.
    smsConsent: { type: Boolean, default: false },
    smsConsentAt: Date,
    // ?source= tracking (normalized value + raw value as received)
    source: { type: String, default: 'direct', index: true },
    sourceRaw: String,
    // Whether the Brevo contact sync succeeded for this submission
    brevoSynced: { type: Boolean, default: false },
    // Whether the row was added to the STUCK Quiz Leads Google Sheet
    sheetSynced: { type: Boolean, default: false },
    // Qualifier answers (keys = qualifier ids, e.g. ageRange)
    qualifiers: { type: Map, of: String, default: {} },
    // Open-ended answer from the bottom of the scorecard
    openAnswer: String,
    openQuestionId: String,
    answers: { type: Map, of: Number, required: true },
    scores: [{ pillarId: String, name: String, raw: Number, max: Number, percent: Number }],
    // food / effort / standard / all
    bottleneckPillarId: { type: String, required: true },
  },
  { timestamps: true },
);

export const Submission =
  mongoose.models.Submission || mongoose.model('Submission', submissionSchema);
