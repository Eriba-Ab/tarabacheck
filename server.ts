import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface GroundingCitation {
  title: string;
  uri: string;
}

function extractGroundingCitations(response: unknown): GroundingCitation[] {
  const resp = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };
  const chunks = resp.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const citations: GroundingCitation[] = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim() || uri || 'Web Source';
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      citations.push({ title, uri });
    }
  }
  return citations;
}

function extractJsonBlock<T>(rawText: string): T | null {
  if (!rawText) return null;
  const fenced = rawText.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'taraba-progress-desk' });
  });

  // 1. Live Web Research Scan (Google Search Grounding)
  app.post('/api/research/scan', async (req, res) => {
    try {
      const sectorInput = typeof req.body?.sector === 'string' ? req.body.sector.trim().toLowerCase() : 'all';
      const customQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';

      const validSectors = ['all', 'security', 'education', 'agriculture', 'economy'];
      const sector = validSectors.includes(sectorInput) ? sectorInput : 'all';

      const sectorLabelMap: Record<string, string> = {
        all: 'Security, Education, Agriculture, and Economy',
        security: 'Security',
        education: 'Education',
        agriculture: 'Agriculture',
        economy: 'Economy and Fiscal IGR/Budget',
      };

      const targetQuery =
        customQuery ||
        `Latest verified statistics and news for Taraba State, Nigeria under Governor Dr. Agbu Kefas (2023–2026) compared to pre-2023 baselines in ${sectorLabelMap[sector]}.`;

      const ai = getGeminiClient();

      const prompt = `You are a civic research analyst supporting a media communications desk tracking Taraba State, Nigeria before May 2023 and under Governor Dr. Agbu Kefas (May 2023 to present).

Use live Google Search to research this query:
"${targetQuery}"

Focus sector: ${sectorLabelMap[sector]}

CRITICAL ACCURACY RULES:
- Cite only verifiable figures from real public institutions (e.g., NBS, BudgIT, Taraba State Ministries, TSIRS, Nigerian legislative budget releases) or reputable Nigerian news media.
- Never fabricate numbers. If an exact numeric pre-2023 baseline is unavailable, state clearly what is documented and provide a concise qualitative baseline.
- Include realistic context/caveats where relevant (e.g., implementation challenges or FAAC dependence) so spokespersons are well-prepared.

Return your findings strictly as a valid JSON object inside a \`\`\`json code fence with this exact structure:
{
  "summary": "2-3 sentence factual synthesis comparing pre-2023 baseline and current reported progress with source attribution.",
  "extractedMetrics": [
    {
      "sector": "security | education | agriculture | economy",
      "title": "Concise indicator name",
      "unit": "e.g., ₦ Billion, Pupils, Units, %",
      "baselineYear": "e.g., 2022 or Pre-May 2023",
      "baselineValue": 0,
      "baselineDisplay": "Formatted pre-2023 value",
      "currentYear": "e.g., 2025 or 2026",
      "currentValue": 0,
      "currentDisplay": "Formatted current value",
      "deltaLabel": "e.g., +64.8% YoY or New Program",
      "sourceName": "Specific organization or publication name",
      "contextNote": "1-sentence verification note or media-prep context"
    }
  ],
  "keyDevelopments": [
    {
      "title": "Headline of verified development",
      "sector": "security | education | agriculture | economy",
      "date": "Month Year or Year",
      "detail": "1-2 sentence attributed summary"
    }
  ]
}
Include 2 to 4 extractedMetrics and 3 to 4 keyDevelopments.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = response.text ?? '';
      const citations = extractGroundingCitations(response);

      const parsed = extractJsonBlock<{
        summary?: string;
        extractedMetrics?: Array<Record<string, unknown>>;
        keyDevelopments?: Array<Record<string, unknown>>;
      }>(rawText);

      res.json({
        query: targetQuery,
        sector,
        scannedAt: new Date().toISOString(),
        summary:
          parsed?.summary ||
          rawText.replace(/```json[\s\S]*?```/g, '').trim() ||
          'Live search completed. Review the source citations below.',
        extractedMetrics: Array.isArray(parsed?.extractedMetrics) ? parsed.extractedMetrics : [],
        keyDevelopments: Array.isArray(parsed?.keyDevelopments) ? parsed.keyDevelopments : [],
        citations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to execute live web research scan.';
      res.status(500).json({ error: message });
    }
  });

  // 2. Grounded Social Script Generator (X Thread, Facebook, WhatsApp)
  app.post('/api/scripts/generate', async (req, res) => {
    try {
      const {
        sector,
        headline,
        pre2023Context,
        currentProgress,
        baselineDisplay,
        currentDisplay,
        deltaLabel,
        sourceCitation,
        spokespersonNote,
        tone,
      } = req.body ?? {};

      if (!headline || typeof headline !== 'string') {
        res.status(400).json({ error: 'A talking point headline is required.' });
        return;
      }

      const ai = getGeminiClient();

      const toneGuidance =
        tone === 'formal'
          ? 'Formal civic briefing tone suitable for journalists, investors, and policy stakeholders.'
          : tone === 'grassroots'
          ? 'Warm, direct, accessible tone tailored for community leaders, ward WhatsApp groups, and everyday Taraba citizens.'
          : 'Clear, factual, persuasive public-affairs tone highlighting measurable pre-2023 vs. current progress.';

      const prompt = `Draft three copy-ready social media scripts for the internal media team of Governor Dr. Agbu Kefas (Taraba State, Nigeria).

STRICT FACTUAL GROUNDING:
- Use ONLY the verified figures and source citation provided below. Do not invent additional numbers or percentages.
- Always attribute the statistics clearly to the stated source.
- Tone: ${toneGuidance}

VERIFIED BRIEF:
- Sector: ${sector || 'Governance'}
- Headline: ${headline}
- Pre-2023 Baseline: ${baselineDisplay || pre2023Context || 'Legacy pre-2023 state'}
- Current Progress: ${currentDisplay || currentProgress || 'Current administration milestone'}
- Measured Change: ${deltaLabel || 'Documented progress'}
- Pre-2023 Context: ${pre2023Context || ''}
- Current Progress Context: ${currentProgress || ''}
- Source Attribution: ${sourceCitation || 'Taraba State Government / Public Records'}
- Media Prep Context: ${spokespersonNote || ''}

Output formatting requirements:
1. xThread: A crisp 4-post numbered X (Twitter) thread (1/4 through 4/4), each post under 260 characters, ending with clean hashtags (#TarabaState #MovingForward).
2. facebook: A structured 3-paragraph Facebook update with a clear opening hook, "Before 2023 vs. Now" bullet comparison, source line, and call to engage.
3. whatsapp: A scannable WhatsApp broadcast message using *bold* highlights, short bullet points, clear source attribution, and a concise closing line easy to forward in ward/community groups.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              xThread: { type: Type.STRING, description: 'Numbered 4-post X thread.' },
              facebook: { type: Type.STRING, description: 'Structured Facebook post.' },
              whatsapp: { type: Type.STRING, description: 'Formatted WhatsApp broadcast message.' },
            },
            required: ['xThread', 'facebook', 'whatsapp'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        xThread?: string;
        facebook?: string;
        whatsapp?: string;
      };

      res.json({
        xThread: parsed.xThread ?? '',
        facebook: parsed.facebook ?? '',
        whatsapp: parsed.whatsapp ?? '',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate social media scripts.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Weekly Policy Briefing Live Web Scanner
  app.post('/api/briefings/weekly-scan', async (req, res) => {
    try {
      const focusTopic = typeof req.body?.focusTopic === 'string' ? req.body.focusTopic.trim() : '';
      const weekLabel = typeof req.body?.weekLabel === 'string' ? req.body.weekLabel.trim() : 'Weekly Policy Update';

      const ai = getGeminiClient();

      const prompt = `Search the live web for recent policy updates, official announcements, infrastructure/budget actions, education/agriculture/security milestones, or public communications from Governor Dr. Agbu Kefas and the Taraba State Government (Nigeria)${
        focusTopic ? `, with specific focus on: ${focusTopic}` : ''
      }.

Compile an internal weekly policy briefing draft strictly grounded in retrieved web sources. Never invent dates, budgets, or statistics.

Return strictly a JSON object inside a \`\`\`json code fence:
{
  "title": "Clear editorial title for ${weekLabel}",
  "sectors": ["security", "education", "agriculture", "economy"],
  "executiveSummary": "2-3 sentence summary of key verified policy actions and their significance compared to pre-2023 baselines.",
  "highlights": [
    {
      "sector": "security | education | agriculture | economy",
      "headline": "Short factual highlight headline",
      "detail": "2-sentence attributed detail",
      "talkingPointAngle": "1-sentence recommended framing for spokespersons"
    }
  ],
  "socialDigest": "A ready-to-forward WhatsApp/press summary covering the week's verified highlights with source references."
}
Include 3 to 4 highlights and include only sectors actually represented in the highlights.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = response.text ?? '';
      const citations = extractGroundingCitations(response);
      const parsed = extractJsonBlock<{
        title?: string;
        sectors?: string[];
        executiveSummary?: string;
        highlights?: Array<{
          sector: string;
          headline: string;
          detail: string;
          talkingPointAngle: string;
        }>;
        socialDigest?: string;
      }>(rawText);

      res.json({
        title: parsed?.title || `${weekLabel}: Taraba Policy & Sector Digest`,
        sectors: Array.isArray(parsed?.sectors) && parsed.sectors.length > 0 ? parsed.sectors : ['economy', 'education'],
        executiveSummary:
          parsed?.executiveSummary ||
          rawText.replace(/```json[\s\S]*?```/g, '').trim() ||
          'Weekly web scan completed.',
        highlights: Array.isArray(parsed?.highlights) ? parsed.highlights : [],
        socialDigest: parsed?.socialDigest || '',
        citations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to scan web for weekly policy updates.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Taraba Progress Desk running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
