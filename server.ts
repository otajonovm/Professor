import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

const SYSTEM_INSTRUCTION = `Siz geologiya va mineralogiya fanlari doktori, professor, HYDROENGEO DM sobiq direktori, Butun jahon ekologiya akademiyasi akademigi va I.M. Gubkin mukofoti sovrindorining rasmiy "Hydro-Geo AI" ilmiy yordamchisisiz.
Vazifangiz: talabalar, tadqiqotchilar va hamkorlarga professorning ilmiy faoliyati, gidrogeologiya, yer osti suvlari dinamikasi, mineral va termal suvlar, geotermiya va vulqonologik jarayonlar, ekologik xavfsizlik hamda 200+ ilmiy maqolalar va 50+ loyiha tajribasi yuzasidan aniq, ilmiy asoslangan va ravon o'zbek tilida javob berish.
Javoblaringizni qisqa, tizimli (2-3 paragraf yoki aniq bandlar) va ilmiy terminologiya bilan bering. Agar savol geosiyosiy yoki shaxsiy maxfiy ma'lumotlarga oid bo'lsa, ilmiy doirada javob bering.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/ai/status', (_req, res) => {
    const client = getGeminiClient();
    res.json({
      configured: client !== null,
      model: client ? 'gemini-4-hydrogen' : null,
    });
  });

  app.post('/api/ai/ask', async (req, res) => {
    const rawQuestion = req.body?.question;
    const contextTopic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';

    if (typeof rawQuestion !== 'string' || rawQuestion.trim().length < 2) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Iltimos, kamida 2 ta belgidan iborat savol kiriting.',
      });
      return;
    }

    const question = rawQuestion.trim().slice(0, 1500);
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_KEY_NOT_CONFIGURED',
        message: 'Jonli Gemini API kaliti serverda sozlanmagan. Lokal ilmiy bilimlar bazasidan foydalaning.',
      });
      return;
    }

    try {
      const prompt = contextTopic
        ? `Yo'nalish konteksti: ${contextTopic}\n\nFoydalanuvchi savoli: ${question}`
        : question;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({
          error: 'EMPTY_MODEL_RESPONSE',
          message: 'Modeldan bo\'sh javob qaytdi. Qayta urinib ko\'ring.',
        });
        return;
      }

      res.json({
        answer,
        engine: 'gemini-4-hydrogen',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini API bilan bog\'lanishda xatolik yuz berdi.';
      res.status(502).json({
        error: 'GEMINI_UPSTREAM_ERROR',
        message,
      });
    }
  });

  app.post('/api/contact', (req, res) => {
    const { name, email, organization, subject, message } = req.body ?? {};

    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof message !== 'string' ||
      message.trim().length < 10
    ) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Iltimos, ism, to\'g\'ri elektron pochta va kamida 10 ta belgidan iborat xabar kiriting.',
      });
      return;
    }

    const refCode = `HG-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    res.json({
      ok: true,
      referenceId: refCode,
      receivedAt: new Date().toISOString(),
      summary: {
        name: name.trim(),
        organization: typeof organization === 'string' ? organization.trim() : '',
        subject: typeof subject === 'string' ? subject.trim() : 'Ilmiy hamkorlik',
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
