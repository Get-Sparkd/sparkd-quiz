import mongoose from 'mongoose';

// One document per day (America/Chicago) per ?source= value. Counts are
// incremented by the quiz events and mirrored to the Sheet's Funnel tab.
const funnelDaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD, Central time
    source: { type: String, required: true },
    viewed: { type: Number, default: 0 },
    started: { type: Number, default: 0 },
    finished: { type: Number, default: 0 },
  },
  { timestamps: true },
);
funnelDaySchema.index({ date: 1, source: 1 }, { unique: true });

export const FunnelDay =
  mongoose.models.FunnelDay || mongoose.model('FunnelDay', funnelDaySchema);
