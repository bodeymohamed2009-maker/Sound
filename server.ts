import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiKey = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

function normalizeAudioMimeType(mimeType?: string): string {
  if (!mimeType) return 'audio/webm';
  const base = mimeType.split(';')[0]?.trim().toLowerCase();
  if (
    base === 'audio/webm' ||
    base === 'audio/mp4' ||
    base === 'audio/ogg' ||
    base === 'audio/wav' ||
    base === 'audio/mp3' ||
    base === 'audio/mpeg'
  ) {
    return base === 'audio/mpeg' ? 'audio/mp3' : base;
  }
  return 'audio/webm';
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('high demand') ||
    raw.includes('500') ||
    raw.includes('ECONNRESET') ||
    raw.includes('fetch failed')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransientError(err)) {
        const delayMs = 450 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function getUserFriendlyGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'مفتاح Gemini API غير صالح أو غير مُفعّل. يرجى التحقق من Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الاستخدام المؤقت للخدمة. حاول مرة أخرى بعد لحظات.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'تشهد الخدمة ضغطاً مؤقتاً حالياً. يرجى المحاولة مرة أخرى بعد ثوانٍ.',
    };
  }
  return {
    status: 500,
    message: 'حدث خطأ غير متوقع أثناء معالجة الصوت والترجمة. حاول مرة أخرى.',
  };
}

async function synthesizeSpeech(
  text: string,
  styleDirection: string,
  voiceName: string,
): Promise<string | null> {
  const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : 'Kore';
  const response = await withRetry(() =>
    ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style: styleDirection || 'Clear, warm, natural conversational interpreter voice.',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    }),
  );

  return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
}

const INTERPRET_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isSilent: {
      type: Type.BOOLEAN,
      description: 'True ONLY if the audio contains no intelligible speech (silence or noise).',
    },
    resolvedSpeaker: {
      type: Type.STRING,
      description: "Either 'host' or 'guest'.",
    },
    detectedLanguageCode: {
      type: Type.STRING,
      description: 'ISO-639-1 or BCP-47 code of the spoken input.',
    },
    detectedLanguageNameAr: {
      type: Type.STRING,
      description: 'Natural Arabic name of the detected language.',
    },
    detectedLanguageNameEn: {
      type: Type.STRING,
      description: 'English name of the detected language.',
    },
    originalText: {
      type: Type.STRING,
      description: 'Accurate transcript of what was spoken in its original script.',
    },
    translatedText: {
      type: Type.STRING,
      description: 'Natural, spoken-ready translation into the target language.',
    },
    targetLanguageCode: {
      type: Type.STRING,
      description: 'ISO-639-1 or BCP-47 code of the target language.',
    },
    targetLanguageNameAr: {
      type: Type.STRING,
      description: 'Natural Arabic name of the target language.',
    },
    targetLanguageNameEn: {
      type: Type.STRING,
      description: 'English name of the target language.',
    },
    ttsStyleDirection: {
      type: Type.STRING,
      description: 'Short English TTS delivery direction for the target language.',
    },
  },
  required: [
    'isSilent',
    'resolvedSpeaker',
    'detectedLanguageCode',
    'detectedLanguageNameAr',
    'detectedLanguageNameEn',
    'originalText',
    'translatedText',
    'targetLanguageCode',
    'targetLanguageNameAr',
    'targetLanguageNameEn',
    'ttsStyleDirection',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/interpret', async (req, res) => {
    const startedAt = Date.now();
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY غير متوفر على الخادم. يرجى إضافته في Settings > Secrets.',
        });
      }

      const {
        audioBase64,
        mimeType,
        textInput,
        speakerMode = 'host',
        hostLanguage = { code: 'ar', nameAr: 'العربية', nameEn: 'Arabic' },
        guestLanguage = { code: 'en', nameAr: 'الإنجليزية', nameEn: 'English' },
        voiceName = 'Kore',
        speakOutput = true,
        ttsEngine = 'instant',
        recentTurns = [],
      } = req.body ?? {};

      const recentContextText =
        Array.isArray(recentTurns) && recentTurns.length > 0
          ? recentTurns
              .slice(-3)
              .map(
                (t: { speaker?: string; originalText?: string; translatedText?: string }) =>
                  `${t.speaker === 'host' ? 'Host' : 'Guest'}: "${t.originalText}" -> "${t.translatedText}"`,
              )
              .join('\n')
          : 'None yet.';

      const instruction = `You are an ultra-fast simultaneous bilingual interpreter.
Host primary language: ${hostLanguage.nameEn} (code: "${hostLanguage.code}", Arabic: "${hostLanguage.nameAr}").
Current Guest language: ${guestLanguage.nameEn} (code: "${guestLanguage.code}", Arabic: "${guestLanguage.nameAr}").
Speaker Mode: "${speakerMode}".

Rules:
1. If audio is provided and contains only silence, breathing, or background noise with no clear spoken words, set isSilent: true and leave text fields empty. Otherwise set isSilent: false.
2. Accurately transcribe the spoken words in their original script and detect the exact ISO-639-1 language code (e.g. "ar", "en", "fr", "es", "de", "tr", "it", "ja", "zh", "ru", "ko", "pt", "hi", "ur", "fa", "nl", "pl", "uk", "sv", "el", "id", "ms", "bn", "th", "vi", "ro", "cs", "hu", "sw", "tl").
3. Determine resolvedSpeaker & target language:
   - If speakerMode is "host": resolvedSpeaker MUST be "host". Translate into Current Guest language (${guestLanguage.nameEn}, code: "${guestLanguage.code}").
   - If speakerMode is "guest": resolvedSpeaker MUST be "guest". Translate the detected language into Host primary language (${hostLanguage.nameEn}, code: "${hostLanguage.code}").
   - If speakerMode is "auto": If detected language matches "${hostLanguage.code}", set resolvedSpeaker="host" and translate into Current Guest language (${guestLanguage.nameEn}, "${guestLanguage.code}"). Otherwise set resolvedSpeaker="guest" and translate into Host primary language (${hostLanguage.nameEn}, "${hostLanguage.code}").
4. Translate naturally and concisely for immediate spoken playback. No extra commentary.
5. Context:\n${recentContextText}`;

      const hasAudio = typeof audioBase64 === 'string' && audioBase64.length > 0;
      const hasText = typeof textInput === 'string' && textInput.trim().length > 0;

      if (!hasAudio && !hasText) {
        return res.json({ silent: true });
      }

      type ParsedInterpretation = {
        isSilent: boolean;
        resolvedSpeaker: 'host' | 'guest';
        detectedLanguageCode: string;
        detectedLanguageNameAr: string;
        detectedLanguageNameEn: string;
        originalText: string;
        translatedText: string;
        targetLanguageCode: string;
        targetLanguageNameAr: string;
        targetLanguageNameEn: string;
        ttsStyleDirection: string;
      };

      const isStudio = ttsEngine === 'studio';
      const fastModel = isStudio ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
      const fastThinking = isStudio ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

      let parsed: ParsedInterpretation;

      if (hasText) {
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: fastModel,
            contents: `Spoken input text:\n"""${textInput.trim()}"""`,
            config: {
              systemInstruction: instruction,
              thinkingConfig: { thinkingLevel: fastThinking },
              responseMimeType: 'application/json',
              responseSchema: INTERPRET_RESPONSE_SCHEMA,
            },
          }),
        );
        parsed = JSON.parse((response.text ?? '{}').trim());
      } else {
        const cleanMime = normalizeAudioMimeType(mimeType);
        try {
          const singlePassRes = await withRetry(() =>
            ai.models.generateContent({
              model: fastModel,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: cleanMime,
                      data: audioBase64,
                    },
                  },
                  {
                    text: 'Transcribe the speech, detect its language, and translate according to your system rules.',
                  },
                ],
              },
              config: {
                systemInstruction: instruction,
                thinkingConfig: { thinkingLevel: fastThinking },
                responseMimeType: 'application/json',
                responseSchema: INTERPRET_RESPONSE_SCHEMA,
              },
            }),
          );
          parsed = JSON.parse((singlePassRes.text ?? '{}').trim());
        } catch {
          const transcribeRes = await withRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.5-transcribe',
              contents: {
                parts: [
                  { inlineData: { mimeType: cleanMime, data: audioBase64 } },
                  {
                    text: 'Transcribe exact spoken words in original script. If silent, output: [SILENCE]',
                  },
                ],
              },
            }),
          );
          const transcript = (transcribeRes.text ?? '').trim();
          if (!transcript || transcript === '[SILENCE]') {
            return res.json({ silent: true });
          }
          const transRes = await withRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: `Spoken input text:\n"""${transcript}"""`,
              config: {
                systemInstruction: instruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                responseMimeType: 'application/json',
                responseSchema: INTERPRET_RESPONSE_SCHEMA,
              },
            }),
          );
          parsed = JSON.parse((transRes.text ?? '{}').trim());
        }
      }

      if (parsed.isSilent || !parsed.originalText?.trim() || !parsed.translatedText?.trim()) {
        return res.json({ silent: true });
      }

      // Only invoke cloud Studio TTS when explicitly chosen ('studio');
      // 'instant' uses 0ms local browser speech synthesis for ultra-fast turn latency!
      let audioOutBase64: string | null = null;
      if (speakOutput && ttsEngine === 'studio') {
        try {
          audioOutBase64 = await synthesizeSpeech(
            parsed.translatedText,
            parsed.ttsStyleDirection,
            voiceName,
          );
        } catch (ttsErr) {
          console.error('TTS synthesis warning:', ttsErr);
        }
      }

      return res.json({
        silent: false,
        turn: {
          speaker: parsed.resolvedSpeaker === 'guest' ? 'guest' : 'host',
          detectedLanguageCode: parsed.detectedLanguageCode.toLowerCase(),
          detectedLanguageNameAr: parsed.detectedLanguageNameAr,
          detectedLanguageNameEn: parsed.detectedLanguageNameEn,
          originalText: parsed.originalText,
          translatedText: parsed.translatedText,
          targetLanguageCode: parsed.targetLanguageCode.toLowerCase(),
          targetLanguageNameAr: parsed.targetLanguageNameAr,
          targetLanguageNameEn: parsed.targetLanguageNameEn,
          ttsStyleDirection: parsed.ttsStyleDirection,
          latencyMs: Date.now() - startedAt,
          sourceEngine: 'cloud-ai',
          audioBase64: audioOutBase64,
          audioMimeType: audioOutBase64 ? 'audio/wav' : null,
        },
      });
    } catch (err) {
      console.error('Error in /api/interpret:', err);
      const { status, message } = getUserFriendlyGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY غير متوفر على الخادم.',
        });
      }

      const { text, styleDirection, voiceName = 'Kore' } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'النص مطلوب لتحويله إلى صوت.' });
      }

      const audioBase64 = await synthesizeSpeech(
        text.trim(),
        typeof styleDirection === 'string'
          ? styleDirection
          : 'Clear, natural, expressive conversational speech.',
        voiceName,
      );

      return res.json({
        audioBase64,
        audioMimeType: audioBase64 ? 'audio/wav' : null,
      });
    } catch (err) {
      console.error('Error in /api/tts:', err);
      const { status, message } = getUserFriendlyGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/egypt-transit', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY غير متوفر على الخادم.',
        });
      }

      const { query, selectedPlaceName, userCoords } = req.body ?? {};
      if (typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'يرجى كتابة سؤالك عن المواصلات أو المكان.' });
      }

      const contextHint = [
        selectedPlaceName ? `المكان المحدد حالياً على الخريطة: ${selectedPlaceName}` : '',
        userCoords && typeof userCoords.lat === 'number'
          ? `موقع المستخدم التقريبي: ${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`
          : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const systemPrompt = `أنت خبير مواصلات مصرية ذكي ("مرشد المشاريع والمواصلات في مصر") تتحدث باللهجة المصرية الودودة والواضحة جداً.
مهمتك: لما المستخدم يسألك عن مكان مش عارف يركبله إيه في أي محافظة في مصر (القاهرة، الجيزة، الإسكندرية، الدلتا، الصعيد، القناة، المدن الجديدة):
1. تقول له يروح أني موقف مشاريع / ميكروباصات أو أقرب محطة مترو أو موقف رئيسي بالاسم الدقيق (زي موقف رمسيس، عبد المنعم رياض، السلام، عبود، المنيب، الجيزة، محطة مصر بالإسكندرية، سيدي جابر، فيكتوريا، إلخ).
2. تشرح له يركب إيه بالضبط (ميكروباص/مشروع، خط مترو، أتوبيس نقل عام، قطار، أو مواصلات بديلة).
3. تذكر له متوسط سعر الأجرة التقريبي بالجنيه المصري (مثال: "الأجرة من ١٢ إلى ١٨ جنيه للميكروباص، أو المترو بـ ٨-١٥ جنيه") بشكل واقعي لأسعار مصر الحالية.
4. تعطي إحداثيات تقريبية صحيحة لنقطة الركوب/الموقف (originPoint) والوجهة (destinationPoint) داخل مصر حتى نعرض المسار فوراً على الخريطة.
${contextHint ? `معلومة إضافية: ${contextHint}` : ''}`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: query.trim(),
          config: {
            systemInstruction: systemPrompt,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                replyAr: {
                  type: Type.STRING,
                  description: 'Direct friendly Egyptian Arabic summary telling the user where to go and what to ride.',
                },
                hubNameAr: {
                  type: Type.STRING,
                  description: 'Exact name of the boarding transit hub, microbus stand (موقف مشاريع), or metro station.',
                },
                vehicleTypesAr: {
                  type: Type.STRING,
                  description: 'Recommended transport modes, e.g. ميكروباص (مشروع) / مترو / أتوبيس.',
                },
                estimatedFareAr: {
                  type: Type.STRING,
                  description: 'Realistic fare range in Egyptian Pounds (جنيه مصري).',
                },
                estimatedTimeAr: {
                  type: Type.STRING,
                  description: 'Estimated travel duration in Arabic.',
                },
                stepsAr: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Clear 2-4 step-by-step instructions in Egyptian Arabic.',
                },
                originLat: {
                  type: Type.NUMBER,
                  description: 'Approximate latitude of the boarding hub/origin inside Egypt.',
                },
                originLng: {
                  type: Type.NUMBER,
                  description: 'Approximate longitude of the boarding hub/origin inside Egypt.',
                },
                originLabelAr: {
                  type: Type.STRING,
                  description: 'Short Arabic label for the origin/boarding hub pin.',
                },
                destLat: {
                  type: Type.NUMBER,
                  description: 'Approximate latitude of the destination inside Egypt.',
                },
                destLng: {
                  type: Type.NUMBER,
                  description: 'Approximate longitude of the destination inside Egypt.',
                },
                destLabelAr: {
                  type: Type.STRING,
                  description: 'Short Arabic label for the destination pin.',
                },
              },
              required: [
                'replyAr',
                'hubNameAr',
                'vehicleTypesAr',
                'estimatedFareAr',
                'estimatedTimeAr',
                'stepsAr',
                'originLat',
                'originLng',
                'originLabelAr',
                'destLat',
                'destLng',
                'destLabelAr',
              ],
            },
          },
        }),
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        replyAr: string;
        hubNameAr: string;
        vehicleTypesAr: string;
        estimatedFareAr: string;
        estimatedTimeAr: string;
        stepsAr: string[];
        originLat: number;
        originLng: number;
        originLabelAr: string;
        destLat: number;
        destLng: number;
        destLabelAr: string;
      };

      return res.json({
        advice: {
          replyAr: parsed.replyAr,
          hubNameAr: parsed.hubNameAr,
          vehicleTypesAr: parsed.vehicleTypesAr,
          estimatedFareAr: parsed.estimatedFareAr,
          estimatedTimeAr: parsed.estimatedTimeAr,
          stepsAr: parsed.stepsAr,
          originPoint:
            parsed.originLat && parsed.originLng
              ? { lat: parsed.originLat, lng: parsed.originLng, labelAr: parsed.originLabelAr }
              : undefined,
          destinationPoint:
            parsed.destLat && parsed.destLng
              ? { lat: parsed.destLat, lng: parsed.destLng, labelAr: parsed.destLabelAr }
              : undefined,
          fromOffline: false,
        },
      });
    } catch (err) {
      console.error('Error in /api/egypt-transit:', err);
      const { status, message } = getUserFriendlyGeminiError(err);
      return res.status(status).json({ error: message });
    }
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

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
