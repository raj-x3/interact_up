import { Router, type RequestHandler } from 'express';
import { GoogleGenAI } from '@google/genai';
import type { AsyncDB } from './pg/runtime';

export const MIGRATION_10_SPEAK = `
CREATE TABLE speak_sessions(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  transcript TEXT NOT NULL DEFAULT '',
  metrics_json TEXT NOT NULL DEFAULT '{}',
  consent_given INTEGER NOT NULL CHECK(consent_given = 1),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX speak_sessions_user ON speak_sessions(user_id);
`;

export const SPEAK_RUBRIC = [
  { key: 'topic_relevance', label: 'Topic relevance', maxPoints: 30 },
  { key: 'clarity_coherence', label: 'Clarity and coherence', maxPoints: 25 },
  { key: 'structure_organization', label: 'Structure and organization', maxPoints: 20 },
  { key: 'supporting_details', label: 'Supporting details and examples', maxPoints: 10 },
  { key: 'vocabulary_precision', label: 'Vocabulary and precision', maxPoints: 5 },
  { key: 'delivery_pace_pauses', label: 'Delivery: pace and appropriate pauses', maxPoints: 10 },
] as const;

export type RubricCriterionKey = (typeof SPEAK_RUBRIC)[number]['key'];

export interface SpeakFeedbackResult {
  automated: true;
  disclaimer: string;
  totalScore: number;
  maxScore: 100;
  criteria: {
    key: RubricCriterionKey;
    label: string;
    score: number;
    maxPoints: number;
    evidence: string;
  }[];
  summary: string;
  improvements: string[];
}

export function validateSpeakFeedback(raw: unknown): SpeakFeedbackResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, any>;
  if (!Array.isArray(obj.criteria) || typeof obj.summary !== 'string' || !Array.isArray(obj.improvements)) return null;

  const validated: SpeakFeedbackResult['criteria'] = [];
  let total = 0;

  for (const def of SPEAK_RUBRIC) {
    const match = obj.criteria.find((c: any) => c && c.key === def.key);
    if (!match) return null;
    const score = Number(match.score);
    if (!Number.isInteger(score) || score < 0 || score > def.maxPoints) return null;
    const evidence = typeof match.evidence === 'string' && match.evidence.trim() ? match.evidence.trim().slice(0, 400) : '';
    if (!evidence) return null;
    validated.push({ key: def.key, label: def.label, score, maxPoints: def.maxPoints, evidence });
    total += score;
  }

  const improvements = obj.improvements
    .filter((x: unknown): x is string => typeof x === 'string' && !!x.trim())
    .map((x) => x.trim().slice(0, 300))
    .slice(0, 2);
  if (!improvements.length) return null;

  return {
    automated: true,
    disclaimer: 'This is automated AI feedback based on your transcript and measurable pace — not professional or objective certification.',
    totalScore: total,
    maxScore: 100,
    criteria: validated,
    summary: obj.summary.trim().slice(0, 600),
    improvements,
  };
}

export type SpeakEvaluator = (input: {
  prompt: string;
  transcript: string;
  durationSeconds: number;
  wpm: number;
  fillerCount: number;
}) => Promise<unknown>;

async function evaluateWithGemini(input: {
  prompt: string;
  transcript: string;
  durationSeconds: number;
  wpm: number;
  fillerCount: number;
}): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') throw new Error('unconfigured');

  const ai = new GoogleGenAI({ apiKey });
  const instructions = `You are a fair, evidence-based speaking coach evaluating a 30-second speaking exercise.
Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "criteria": [
    { "key": "topic_relevance", "score": <int 0-30>, "evidence": "<grounded in prompt & transcript>" },
    { "key": "clarity_coherence", "score": <int 0-25>, "evidence": "<grounded in transcript>" },
    { "key": "structure_organization", "score": <int 0-20>, "evidence": "<appropriate for 30s response>" },
    { "key": "supporting_details", "score": <int 0-10>, "evidence": "<only require when topic calls for it>" },
    { "key": "vocabulary_precision", "score": <int 0-5>, "evidence": "<do not penalize simple correct language>" },
    { "key": "delivery_pace_pauses", "score": <int 0-10>, "evidence": "<use measurable WPM & filler count only>" }
  ],
  "summary": "<concise evidence-based summary>",
  "improvements": ["<actionable improvement 1>", "<actionable improvement 2>"]
}

STRICT FAIRNESS RULES:
- Never penalize accent, gender, native-language background, voice pitch, disability, regional language influence, or personal characteristics.
- Never infer personality, confidence, intelligence, or emotional state.
- Base every score strictly on the prompt, transcript, and measured pace/filler counts.

Prompt: ${input.prompt}
Transcript: ${input.transcript}
Duration: ${input.durationSeconds}s
Measured WPM: ${input.wpm}
Measured filler count: ${input.fillerCount}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
      contents: instructions,
      config: { responseMimeType: 'application/json' },
    });
    const text = response.text ?? '';
    return JSON.parse(text);
  } finally {
    clearTimeout(timeout);
  }
}

export function speakRoutes(
  db: AsyncDB,
  auth: (...r: ('admin')[]) => RequestHandler,
  evaluator: SpeakEvaluator = evaluateWithGemini,
) {
  const r = Router();
  const hasGemini = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');

  r.get('/speak/status', (_req, res) => {
    const configured = hasGemini() || evaluator !== evaluateWithGemini;
    res.json({
      aiFeedbackConfigured: configured,
      rubricConfigured: true,
      rubric: SPEAK_RUBRIC,
      provider: configured ? 'gemini' : null,
      note: configured
        ? 'Speak Booth V1 rubric (100 points) and AI feedback adapter are enabled. Evaluation runs only with your explicit consent.'
        : 'Server-side AI feedback is not configured (set GEMINI_API_KEY on the server). Local browser transcription and deterministic metrics remain available.',
    });
  });

  r.get('/speak/sessions', auth(), async (_req, res, next) => {
    try {
      const rows = await db.all('SELECT id, prompt, duration_seconds, transcript, metrics_json, created_at FROM speak_sessions WHERE user_id=? ORDER BY id DESC LIMIT 50', res.locals.user.id);
      res.json(rows.map((x) => ({ ...x, metrics: JSON.parse(x.metrics_json) })));
    } catch (e) { next(e); }
  });

  r.post('/speak/sessions', auth(), async (req, res, next) => {
    try {
      const b = req.body ?? {};
      if (b.consent !== true) {
        res.status(400).json({ error: 'Explicit consent is required before saving a session.' });
        return;
      }
      const prompt = typeof b.prompt === 'string' ? b.prompt.trim().slice(0, 400) : '';
      const transcript = typeof b.transcript === 'string' ? b.transcript.trim().slice(0, 6000) : '';
      const duration = Number(b.duration_seconds ?? 0);
      if (!prompt || !Number.isFinite(duration) || duration < 0 || duration > 60) {
        res.status(400).json({ error: 'Invalid session prompt or duration.' });
        return;
      }
      const metricsJson = JSON.stringify(b.metrics && typeof b.metrics === 'object' ? b.metrics : {});
      const id = (await db.run(
        `INSERT INTO speak_sessions(user_id,prompt,duration_seconds,transcript,metrics_json,consent_given) VALUES(?,?,?,?,?,1)`,
        res.locals.user.id, prompt, Math.round(duration), transcript, metricsJson,
      )).lastInsertRowid;
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.delete('/speak/sessions/:id', auth(), async (req, res, next) => {
    try {
      const done = await db.run('DELETE FROM speak_sessions WHERE id=? AND user_id=?', Number(req.params.id), res.locals.user.id);
      res.status(done.changes ? 200 : 404).json(done.changes ? { ok: true } : { error: 'Session not found.' });
    } catch (e) { next(e); }
  });

  r.delete('/speak/sessions', auth(), async (_req, res, next) => {
    try {
      await db.run('DELETE FROM speak_sessions WHERE user_id=?', res.locals.user.id);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/speak/analyze', auth(), async (req, res) => {
    const b = req.body ?? {};
    if (b.consent !== true) {
      res.status(400).json({ error: 'Explicit consent is required before sending your transcript for automated feedback.' });
      return;
    }
    const prompt = typeof b.prompt === 'string' ? b.prompt.trim().slice(0, 400) : '';
    const transcript = typeof b.transcript === 'string' ? b.transcript.trim().slice(0, 6000) : '';
    const words = transcript ? transcript.split(/\s+/).filter(Boolean).length : 0;
    if (!prompt || words < 8) {
      res.status(400).json({ error: 'Insufficient transcript to evaluate (record at least 8 spoken words). No score was fabricated.' });
      return;
    }
    const durationSeconds = Math.max(1, Math.min(60, Number(b.duration_seconds ?? 30) || 30));
    const wpm = Math.round((words / durationSeconds) * 60);
    const fillerCount = Math.max(0, Number(b.filler_count ?? 0) || 0);

    if (!hasGemini() && evaluator === evaluateWithGemini) {
      res.status(503).json({
        error: 'External AI speaking feedback is not configured on this server. Set GEMINI_API_KEY in the server environment to enable it.',
        configured: false,
      });
      return;
    }

    try {
      const raw = await evaluator({ prompt, transcript, durationSeconds, wpm, fillerCount });
      const feedback = validateSpeakFeedback(raw);
      if (!feedback) {
        res.status(502).json({ error: 'AI provider returned an invalid evaluation format. No score was displayed.' });
        return;
      }
      res.json(feedback);
    } catch {
      res.status(502).json({ error: 'Automated feedback could not be generated right now. Please try again later.' });
    }
  });

  return r;
}
