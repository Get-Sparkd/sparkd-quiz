import mongoose from 'mongoose';

const quizConfigSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: String,
    brandName: String,
    subBrand: String,
    hook: String,
    subhead: String,
    steps: [String],
    ctaLabel: String,
    freeNote: String,
    submitLabel: String,
    scoringLabel: String,
    bookingUrl: String,
    bookingEmbedUrl: String,
    qualifiers: [{ id: String, label: String, options: [String] }],
    openQuestion: { id: String, label: String, placeholder: String },
    scale: [{ value: Number, label: String, tone: String }],
    pillars: [
      {
        id: String,
        name: String,
        tagline: String,
        accent: String,
        diagnosis: String,
        fixFirst: String,
        fixHeadline: String,
        fixSubhead: String,
        videoUrl: String,
      },
    ],
    statements: [{ id: String, pillarId: String, text: String }],
    fixSteps: [String],
  },
  { timestamps: true },
);

export const QuizConfig =
  mongoose.models.QuizConfig || mongoose.model('QuizConfig', quizConfigSchema);
