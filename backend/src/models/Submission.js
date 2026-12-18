import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    quizSlug: { type: String, required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, index: true },
    instagram: String,
    phone: String,
    // Qualifier dropdown answers from "About you" (keys = qualifier ids)
    qualifiers: { type: Map, of: String, default: {} },
    // Open-ended answer from the bottom of the scorecard
    openAnswer: String,
    openQuestionId: String,
    answers: { type: Map, of: Number, required: true },
    scores: [{ pillarId: String, name: String, raw: Number, max: Number, percent: Number }],
    bottleneckPillarId: { type: String, required: true },
  },
  { timestamps: true },
);

export const Submission =
  mongoose.models.Submission || mongoose.model('Submission', submissionSchema);
