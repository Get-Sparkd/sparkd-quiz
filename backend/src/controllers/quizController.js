import { z } from 'zod';
import { getQuizConfig, updateQuizConfig } from '../services/quizService.js';
import { scoreAnswers } from '../services/scoringService.js';
import { normalizePhoneE164, normalizeInstagram, normalizeSource } from '../services/leadService.js';
import { syncBrevoContact } from '../services/brevoService.js';
import { recordFunnelEvent } from '../services/funnelService.js';
import { attemptAdminLogin } from '../services/adminLoginService.js';
import { env } from '../config/env.js';
import {
  saveSubmission,
  listSubmissions,
  getSubmission,
  submissionsToCsv,
} from '../services/submissionService.js';

const submissionSchema = z.object({
  name: z.string().min(1, 'first name is required'),
  email: z.string().email('valid email is required'),
  instagram: z.string().min(1, 'instagram handle is required'),
  phone: z.string().min(1, 'phone is required'),
  smsConsent: z.boolean().optional().default(false),
  source: z.string().optional().default(''),
  qualifiers: z.record(z.string(), z.string()).optional().default({}),
  openAnswer: z.string().optional().default(''),
  answers: z.record(z.string(), z.number().int()),
});

const configSchema = z.object({
  slug: z.string().optional(),
  seedVersion: z.number().int().optional(),
  title: z.string().min(1),
  brandName: z.string().optional(),
  subBrand: z.string().optional(),
  hook: z.string().min(1),
  subhead: z.string().optional().default(''),
  steps: z.array(z.string()).length(3),
  ctaLabel: z.string().min(1),
  freeNote: z.string().optional(),
  submitLabel: z.string().optional().default('Show my results'),
  scoringLabel: z.string().optional().default('Finding your leak...'),
  dmUrl: z.string().optional().default(''),
  applyUrl: z.string().optional().default(''),
  allDiagnosis: z.string().optional().default(''),
  allFixFirst: z.string().optional().default(''),
  qualifiers: z
    .array(z.object({ id: z.string().min(1), label: z.string().min(1), options: z.array(z.string()).min(1), image: z.string().optional().default(''), imageAlt: z.string().optional().default('') }))
    .optional()
    .default([]),
  openQuestion: z
    .object({ id: z.string().min(1), label: z.string().min(1), placeholder: z.string().optional().default(''), image: z.string().optional().default(''), imageAlt: z.string().optional().default('') })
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
        videoPlaceholder: z.string().optional().default(''),
      }),
    )
    .length(3),
  statements: z
    .array(z.object({ id: z.string().min(1), pillarId: z.string().min(1), text: z.string().min(1), image: z.string().optional().default(''), imageAlt: z.string().optional().default('') }))
    .min(3),
});

const eventSchema = z.object({
  type: z.enum(['viewed', 'started']),
  source: z.string().optional().default(''),
});

const loginSchema = z.object({
  password: z.string().min(1, 'password is required'),
});

export class QuizController {
  async adminLogin(body, ip) {
    // 1. Validate the payload at the boundary
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return { error: '1. Password is required', status: 401 };
    }
    // 2. Check the password (timing-safe, rate-limited, fails closed when
    //    ADMIN_PASSWORD / ADMIN_TOKEN are not configured on the server)
    const result = attemptAdminLogin({
      password: parsed.data.password,
      ip: ip || 'unknown',
      adminPassword: env.adminPassword,
      adminToken: env.adminToken,
    });
    // 3. Small friction on failure so guessing is slow
    if (result.error) await new Promise((resolve) => setTimeout(resolve, 400));
    return result;
  }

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
    const input = parsed.data;

    // 2. Normalize contact fields (phone -> E.164, instagram -> bare lowercase)
    const phone = normalizePhoneE164(input.phone);
    if (!phone) {
      return { error: '2. Phone must be a valid US number', status: 422 };
    }
    const instagram = normalizeInstagram(input.instagram);
    if (!instagram) {
      return { error: '2. Instagram handle is required', status: 422 };
    }
    const { source, sourceRaw } = normalizeSource(input.source);
    const smsConsent = Boolean(input.smsConsent);

    // 3. Load the active config
    const configResult = await getQuizConfig();
    const config = configResult.data;

    // 4. Qualifiers are required and must be one of the configured options
    for (const qualifier of config.qualifiers || []) {
      const value = input.qualifiers[qualifier.id];
      if (!value) {
        return { error: `2. Qualifier ${qualifier.id} is required`, status: 422 };
      }
      if (!qualifier.options.includes(value)) {
        return { error: `2. Invalid option for qualifier ${qualifier.id}`, status: 422 };
      }
    }

    // 5. Score server-side (single source of truth; "all" rule checked first)
    const scored = scoreAnswers(config, input.answers);
    if (scored.error) return scored;

    // 6. Sync the Brevo contact (server-side only; failure never blocks)
    const lead = {
      name: input.name.trim(),
      email: input.email,
      instagram,
      phone,
      smsConsent,
      source,
      qualifiers: input.qualifiers,
      bottleneckPillarId: scored.data.bottleneckPillarId,
    };
    const brevo = await syncBrevoContact(lead);

    // 7. Store the submission in Airtable with consent, source and sync state
    const saved = await saveSubmission({
      quizSlug: config.slug,
      name: lead.name,
      email: lead.email,
      instagram,
      phone,
      smsConsent,
      smsConsentAt: smsConsent ? new Date() : undefined,
      source,
      sourceRaw,
      brevoSynced: brevo.data.synced,
      qualifiers: input.qualifiers,
      openAnswer: input.openAnswer,
      openQuestionId: config.openQuestion?.id || '',
      answers: input.answers,
      scores: scored.data.scores,
      bottleneckPillarId: scored.data.bottleneckPillarId,
    }, { scale: config.scale });

    // 8. Count "finished" in the Quiz Funnel (never blocks)
    await recordFunnelEvent('finished', source);

    // 9. Return the result for the results screen
    return {
      data: { ...scored.data, stored: saved.data?.stored ?? false, submissionId: saved.data?.id },
      status: 201,
    };
  }

  async trackEvent(body) {
    // 1. Only viewed/started come from the browser ("finished" is counted
    //    server-side on a real submission, so it can't be faked)
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return { error: '1. Event type must be viewed or started', status: 422 };
    }
    // 2. Same ?source= normalization as submissions
    const { source } = normalizeSource(parsed.data.source);
    // 3. Count it (never blocks the quiz)
    return recordFunnelEvent(parsed.data.type, source);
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
