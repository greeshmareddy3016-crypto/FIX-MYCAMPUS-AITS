import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Simple in-memory per-IP rate limiter for AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(req: express.Request, res: express.Response): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    res.status(429).json({
      error: 'Too many AI suggestion requests. Please wait a minute and try again.',
    });
    return false;
  }
  bucket.count += 1;
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const allowedCategories = [
  'infrastructure',
  'electrical',
  'classroom',
  'laboratory',
  'washroom',
  'water',
  'internet',
  'furniture',
  'transport',
  'canteen',
  'safety',
  'academic',
  'other',
] as const;

const suggestCategorySchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(4000),
  visibility: z.enum(['operational', 'restricted']).default('operational'),
  categories: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: z.string().min(1).max(80),
      }),
    )
    .max(30)
    .optional(),
});

const rewriteSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(4000),
  visibility: z.enum(['operational', 'restricted']).default('operational'),
  language: z.enum(['english', 'telugu_to_english', 'concise']).default('concise'),
});

const trendSummarySchema = z.object({
  totalOpen: z.number().int().min(0).max(100000),
  totalResolved: z.number().int().min(0).max(100000),
  totalOverdue: z.number().int().min(0).max(100000),
  totalCritical: z.number().int().min(0).max(100000),
  categoryBreakdown: z
    .array(z.object({ name: z.string().max(80), count: z.number().int().min(0) }))
    .max(30),
  topLocations: z
    .array(z.object({ location: z.string().max(120), count: z.number().int().min(0) }))
    .max(20),
});

// Status check so the UI gracefully disables AI controls when GEMINI_API_KEY is unset
app.get('/api/ai/status', (_req, res) => {
  const configured = Boolean(getGeminiClient());
  res.json({ available: configured });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'fix-my-campus' });
});

app.post('/api/ai/suggest-category', async (req, res) => {
  if (!checkRateLimit(req, res)) return;

  const parsed = suggestCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input for category suggestion.' });
    return;
  }

  if (parsed.data.visibility === 'restricted') {
    res.status(403).json({
      error: 'AI processing is disabled for confidential/restricted grievances.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      available: false,
      error: 'Optional AI assistance is not configured on this server.',
    });
    return;
  }

  const categoryList =
    parsed.data.categories && parsed.data.categories.length > 0
      ? parsed.data.categories.map((c) => `${c.id}: ${c.name}`).join('\n')
      : allowedCategories.join(', ');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You assist campus issue triage for non-sensitive operational reports. Never make final disciplinary decisions, never invent facts, and treat output strictly as a suggestion for user confirmation. Return valid JSON matching the schema.',
      input: `Suggest the best matching category ID and urgency priority for this operational campus maintenance issue.\nAvailable categories:\n${categoryList}\n\nTitle: ${parsed.data.title}\nDescription: ${parsed.data.description}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            categoryId: { type: 'string' },
            suggestedPriority: {
              type: 'string',
              enum: ['low', 'normal', 'high', 'critical'],
            },
            rationale: { type: 'string' },
          },
          required: ['categoryId', 'suggestedPriority', 'rationale'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from AI service.' });
      return;
    }
    const result = JSON.parse(text);
    res.json({ suggestion: result, isSuggestion: true });
  } catch (err) {
    console.error('AI suggest-category error:', err instanceof Error ? err.message : 'unknown');
    res.status(502).json({ error: 'AI suggestion is temporarily unavailable.' });
  }
});

app.post('/api/ai/rewrite', async (req, res) => {
  if (!checkRateLimit(req, res)) return;

  const parsed = rewriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input for description rewrite.' });
    return;
  }

  if (parsed.data.visibility === 'restricted') {
    res.status(403).json({
      error: 'AI processing is disabled for confidential/restricted grievances.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      available: false,
      error: 'Optional AI assistance is not configured on this server.',
    });
    return;
  }

  const instructionMap: Record<typeof parsed.data.language, string> = {
    concise: 'Rewrite clearly and concisely in factual English for campus maintenance staff. Preserve all factual details without adding assumptions.',
    english: 'Polish grammar and clarity in neutral English. Preserve all factual details.',
    telugu_to_english: 'Translate any Telugu or mixed Telugu-English text into clear, factual English. Preserve all locations and details exactly.',
  };

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: instructionMap[parsed.data.language],
      input: `Title: ${parsed.data.title}\nDescription: ${parsed.data.description}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestedTitle: { type: 'string' },
            suggestedDescription: { type: 'string' },
          },
          required: ['suggestedTitle', 'suggestedDescription'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from AI service.' });
      return;
    }
    const result = JSON.parse(text);
    res.json({ suggestion: result, isSuggestion: true });
  } catch (err) {
    console.error('AI rewrite error:', err instanceof Error ? err.message : 'unknown');
    res.status(502).json({ error: 'AI rewrite is temporarily unavailable.' });
  }
});

app.post('/api/ai/trend-summary', async (req, res) => {
  if (!checkRateLimit(req, res)) return;

  const parsed = trendSummarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid operational metrics payload.' });
    return;
  }

  if (parsed.data.totalOpen === 0 && parsed.data.totalResolved === 0) {
    res.status(400).json({ error: 'No operational records exist yet to summarize.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      available: false,
      error: 'Optional AI assistance is not configured on this server.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You summarize anonymized operational campus maintenance statistics in 3–4 short, factual sentences. Never invent numbers, names, or departments not present in the input. Remind readers this excludes restricted confidential grievances.',
      input: JSON.stringify(parsed.data),
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    const summary = interaction.output_text?.trim();
    if (!summary) {
      res.status(502).json({ error: 'Empty response from AI service.' });
      return;
    }
    res.json({ summary, isSuggestion: true });
  } catch (err) {
    console.error('AI trend-summary error:', err instanceof Error ? err.message : 'unknown');
    res.status(502).json({ error: 'AI trend summary is temporarily unavailable.' });
  }
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fix My Campus server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
