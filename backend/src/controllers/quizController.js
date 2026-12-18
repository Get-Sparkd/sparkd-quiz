import { z } from 'zod';
import { getQuizConfig, updateQuizConfig } from '../services/quizService.js';
import { scoreAnswers } from '../services/scoringService.js';
import {
  saveSubmission,
  listSubmissions,
  getSubmission,
  submissionsToCsv,
} from '../services/submissionService.js';

const submissionSchema = z.object({
  name: z.string().min(1, 'name is required'),
  email: z.string().email('valid email is required'),
  instagram: z.string().optional().default(''),
  phone: z.string().optional().default(''),
  qualifiers: z.record(z.string(), z.string()).optional().default({}),
  openAnswer: z.string().optional().default(''),
  answers: z.record(z.string(), z.number().int()),
});

const configSchema = z.object({
  title: z.string().min(1),
  brandName: z.string().optional(),
  subBrand: z.string().optional(),
  hook: z.string().min(1),
  subhead: z.string().optional().default(''),
  steps: z.array(z.string()).length(3),
  ctaLabel: z.string().min(1),
  freeNote: z.string().optional(),
  submitLabel: z.string().optional().default('Show my results'),
  scoringLabel: z.string().optional().default('Scoring your results...'),
  bookingUrl: z.string().optional().default(''),
  bookingEmbedUrl: z.string().optional().default(''),
  qualifiers: z
    .array(z.object({ id: z.string().min(1), label: z.string().min(1), options: z.array(z.string()).min(1) }))
    .optional()
    .default([]),
  openQuestion: z
    .object({ id: z.string().min(1), label: z.string().min(1), placeholder: z.string().optional().default('') })
    .optional(),
  scale: z
    .array(z.object({ value: z.number(), label: z.string(), tone: z.string().optional().default('') }))
    .min(2),
  pillars: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        tagline: z.string().optional().default(''),
        accent: z.string().optional().default(''),
        diagnosis: z.string().min(1),
        fixFirst: z.string().min(1),
        fixHeadline: z.string().optional().default(''),
        fixSubhead: z.string().optional().default(''),
        videoUrl: z.string().optional().default(''),
      }),
    )
    .length(3),
  statements: z
    .array(z.object({ id: z.string().min(1), pillarId: z.string().min(1), text: z.string().min(1) }))
    .min(3),
  fixSteps: z.array(z.string()).optional().default([]),
});

export class QuizController {
  async getConfig() {
    // 1. Load the active quiz config (DB first, seed fallback)
    return getQuizConfig();
  }

  async submit(body) {
    // 1. Validate the lead + answers payload at the boundary
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) {
      return { error: `1. ${parsed.error.issues[0].message}`, status: 422 };
    }
    // 2. Load the active config
    const configResult = await getQuizConfig();
    const config = configResult.data;
    // 3. Validate qualifier answers against the configured dropdowns
    for (const qualifier of config.qualifiers || []) {
      const value = parsed.data.qualifiers[qualifier.id];
      if (value && !qualifier.options.includes(value)) {
        return { error: `2. Invalid option for qualifier ${qualifier.id}`, status: 422 };
      }
    }
    // 4. Score server-side (single source of truth, %-of-max bottleneck)
    const scored = scoreAnswers(config, parsed.data.answers);
    if (scored.error) return scored;
    // 5. Store the lead + qualifiers + open answer + result
    const saved = await saveSubmission({
      quizSlug: config.slug,
      name: parsed.data.name,
      email: parsed.data.email,
      instagram: parsed.data.instagram,
      phone: parsed.data.phone,
      qualifiers: parsed.data.qualifiers,
      openAnswer: parsed.data.openAnswer,
      openQuestionId: config.openQuestion?.id || '',
      answers: parsed.data.answers,
      scores: scored.data.scores,
      bottleneckPillarId: scored.data.bottleneckPillarId,
    });
    // 6. Return the result for the results screen
    return {
      data: { ...scored.data, stored: saved.data?.stored ?? false, submissionId: saved.data?.id },
      status: 201,
    };
  }

  async updateConfig(body) {
    // 1. Validate the full config at the boundary
    const parsed = configSchema.safeParse(body);
    if (!parsed.success) {
      return { error: `1. ${parsed.error.issues[0].message}`, status: 422 };
    }
    // 2. Check statements reference real pillars (any count per pillar is OK)
    const pillarIds = new Set(parsed.data.pillars.map((p) => p.id));
    for (const s of parsed.data.statements) {
      if (!pillarIds.has(s.pillarId)) {
        return { error: `2. Statement ${s.id} references unknown pillar ${s.pillarId}`, status: 422 };
      }
    }
    for (const pillar of parsed.data.pillars) {
      if (!parsed.data.statements.some((s) => s.pillarId === pillar.id)) {
        return { error: `2. Pillar ${pillar.id} has no statements`, status: 422 };
      }
    }
    // 3. Save
    return updateQuizConfig(parsed.data);
  }

  async listLeads() {
    return listSubmissions();
  }

  async getLead(id) {
    return getSubmission(id);
  }

  async exportLeadsCsv() {
    const result = await listSubmissions();
    if (result.error) return result;
    return { data: submissionsToCsv(result.data), status: 200, csv: true };
  }
}
