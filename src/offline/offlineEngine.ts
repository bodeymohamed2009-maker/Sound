import { findLanguageByCode } from '../constants/languages';
import { LanguageOption, SpeakerMode, SpeakerRole } from '../types/interpreter';
import { OFFLINE_PHRASEBOOK, OFFLINE_WORD_MAP, OfflinePhraseEntry } from './offlineLexicon';

const CACHE_KEY = 'turjuman_translation_cache_v1';

interface CachedTranslationRecord {
  detectedLanguageCode: string;
  detectedLanguageNameAr: string;
  detectedLanguageNameEn: string;
  translatedText: string;
  targetLanguageCode: string;
  targetLanguageNameAr: string;
  targetLanguageNameEn: string;
  ttsStyleDirection: string;
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[؟?!.,،;:"'()«»]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadCache(): Record<string, CachedTranslationRecord> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CachedTranslationRecord>) : {};
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, CachedTranslationRecord>) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 400) {
      const trimmed: Record<string, CachedTranslationRecord> = {};
      for (const k of keys.slice(-300)) {
        trimmed[k] = cache[k];
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
    } else {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function saveTranslationToLocalCache(params: {
  originalText: string;
  detectedLanguageCode: string;
  detectedLanguageNameAr: string;
  detectedLanguageNameEn: string;
  translatedText: string;
  targetLanguageCode: string;
  targetLanguageNameAr: string;
  targetLanguageNameEn: string;
  ttsStyleDirection: string;
}) {
  const cache = loadCache();
  const forwardKey = `${normalizeText(params.originalText)}::${params.targetLanguageCode.toLowerCase()}`;
  cache[forwardKey] = {
    detectedLanguageCode: params.detectedLanguageCode.toLowerCase(),
    detectedLanguageNameAr: params.detectedLanguageNameAr,
    detectedLanguageNameEn: params.detectedLanguageNameEn,
    translatedText: params.translatedText,
    targetLanguageCode: params.targetLanguageCode.toLowerCase(),
    targetLanguageNameAr: params.targetLanguageNameAr,
    targetLanguageNameEn: params.targetLanguageNameEn,
    ttsStyleDirection: params.ttsStyleDirection,
  };

  // Also cache reverse direction for instant offline back-and-forth
  const reverseKey = `${normalizeText(params.translatedText)}::${params.detectedLanguageCode.toLowerCase()}`;
  cache[reverseKey] = {
    detectedLanguageCode: params.targetLanguageCode.toLowerCase(),
    detectedLanguageNameAr: params.targetLanguageNameAr,
    detectedLanguageNameEn: params.targetLanguageNameEn,
    translatedText: params.originalText,
    targetLanguageCode: params.detectedLanguageCode.toLowerCase(),
    targetLanguageNameAr: params.detectedLanguageNameAr,
    targetLanguageNameEn: params.detectedLanguageNameEn,
    ttsStyleDirection: `Clear conversational speech in ${params.detectedLanguageNameEn}`,
  };

  saveCache(cache);
}

export function lookupCachedTranslation(
  text: string,
  targetLanguageCode: string,
): CachedTranslationRecord | null {
  const cache = loadCache();
  const key = `${normalizeText(text)}::${targetLanguageCode.toLowerCase()}`;
  return cache[key] ?? null;
}

export function detectLanguageOffline(text: string): LanguageOption {
  const t = text.trim();

  // 1. Script-based instant detection
  if (/[\u0600-\u06FF]/.test(t)) {
    if (/[پچژگک]/.test(t) && !/[ثذضظ]/.test(t)) {
      return findLanguageByCode('fa')!;
    }
    if (/[ٹڈڑںےہ]/.test(t)) {
      return findLanguageByCode('ur')!;
    }
    return findLanguageByCode('ar')!;
  }
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(t)) return findLanguageByCode('ja')!;
  if (/[\uAC00-\uD7AF]/.test(t)) return findLanguageByCode('ko')!;
  if (/[\u4E00-\u9FFF]/.test(t)) return findLanguageByCode('zh')!;
  if (/[\u0400-\u04FF]/.test(t)) {
    if (/[іїєґ]/i.test(t)) return findLanguageByCode('uk')!;
    return findLanguageByCode('ru')!;
  }
  if (/[\u0900-\u097F]/.test(t)) return findLanguageByCode('hi')!;
  if (/[\u0980-\u09FF]/.test(t)) return findLanguageByCode('bn')!;
  if (/[\u0370-\u03FF]/.test(t)) return findLanguageByCode('el')!;
  if (/[\u0E00-\u0E7F]/.test(t)) return findLanguageByCode('th')!;
  if (/[\u0590-\u05FF]/.test(t)) return findLanguageByCode('he')!;

  // 2. Diacritic & lexical scoring for Latin-script languages
  const lower = ` ${t.toLowerCase()} `;
  const scores: Record<string, number> = {
    en: 0,
    fr: 0,
    es: 0,
    de: 0,
    tr: 0,
    it: 0,
    pt: 0,
    nl: 0,
    pl: 0,
    id: 0,
  };

  if (/[ğüşöçıİ]/.test(t)) scores.tr += 6;
  if (/[ñ¿¡]/.test(t)) scores.es += 6;
  if (/[ßäöü]/.test(t)) scores.de += 5;
  if (/[çàâêîôûœéèëï]/.test(t)) scores.fr += 3;
  if (/[ãõ]/.test(t)) scores.pt += 5;
  if (/[łńśźżąćę]/.test(t)) scores.pl += 6;

  const markers: Record<string, string[]> = {
    en: [' the ', ' is ', ' are ', ' you ', ' where ', ' how ', ' please ', ' thank ', ' hello ', ' need ', ' water ', ' hotel '],
    fr: [' bonjour ', ' merci ', ' je ', ' vous ', ' est ', ' les ', ' des ', ' une ', ' pour ', ' où ', ' comment ', ' voudrais '],
    es: [' hola ', ' gracias ', ' por favor ', ' qué ', ' cómo ', ' dónde ', ' quiero ', ' necesito ', ' está ', ' los ', ' las '],
    de: [' hallo ', ' danke ', ' bitte ', ' ich ', ' sie ', ' wie ', ' wo ', ' ist ', ' das ', ' der ', ' die ', ' guten '],
    tr: [' merhaba ', ' teşekkür ', ' lütfen ', ' nasıl ', ' nerede ', ' evet ', ' hayır ', ' bir ', ' var ', ' istiyorum '],
    it: [' ciao ', ' grazie ', ' per favore ', ' dove ', ' come ', ' quanto ', ' questo ', ' sono ', ' vorrei ', ' buongiorno '],
    pt: [' olá ', ' obrigado ', ' por favor ', ' onde ', ' como ', ' quanto ', ' você ', ' preciso ', ' bom dia '],
    nl: [' hallo ', ' dank ', ' alstublieft ', ' waar ', ' hoe ', ' hoeveel ', ' het ', ' een ', ' ik ', ' kunt '],
    id: [' halo ', ' terima kasih ', ' tolong ', ' di mana ', ' bagaimana ', ' berapa ', ' saya ', ' anda ', ' ini '],
  };

  for (const [code, words] of Object.entries(markers)) {
    for (const w of words) {
      if (lower.includes(w)) {
        scores[code] += 2;
      }
    }
  }

  let bestCode = 'en';
  let bestScore = 0;
  for (const [code, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestCode = code;
    }
  }

  return findLanguageByCode(bestCode) ?? findLanguageByCode('en')!;
}

function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function translateOffline(params: {
  text: string;
  speakerMode: SpeakerMode;
  hostLanguage: LanguageOption;
  guestLanguage: LanguageOption;
}): {
  speaker: SpeakerRole;
  detectedLanguage: LanguageOption;
  targetLanguage: LanguageOption;
  translatedText: string;
  sourceEngine: 'offline-cache' | 'offline-lexicon';
  exactMatch: boolean;
} {
  const { text, speakerMode, hostLanguage, guestLanguage } = params;
  const detected = detectLanguageOffline(text);

  let resolvedSpeaker: SpeakerRole = 'host';
  let targetLanguage: LanguageOption = guestLanguage;

  if (speakerMode === 'host') {
    resolvedSpeaker = 'host';
    targetLanguage = guestLanguage;
  } else if (speakerMode === 'guest') {
    resolvedSpeaker = 'guest';
    targetLanguage = hostLanguage;
  } else {
    if (detected.code === hostLanguage.code) {
      resolvedSpeaker = 'host';
      targetLanguage = guestLanguage;
    } else {
      resolvedSpeaker = 'guest';
      targetLanguage = hostLanguage;
    }
  }

  // 1. Check exact local translation cache (learned from online sessions)
  const cached = lookupCachedTranslation(text, targetLanguage.code);
  if (cached) {
    return {
      speaker: resolvedSpeaker,
      detectedLanguage: detected,
      targetLanguage,
      translatedText: cached.translatedText,
      sourceEngine: 'offline-cache',
      exactMatch: true,
    };
  }

  const normInput = normalizeText(text);

  // 2. Fuzzy match against previously cached online translations for same target language
  const allCache = loadCache();
  const suffix = `::${targetLanguage.code.toLowerCase()}`;
  let bestCachedScore = 0;
  let bestCachedMatch: CachedTranslationRecord | null = null;
  for (const [k, record] of Object.entries(allCache)) {
    if (!k.endsWith(suffix)) continue;
    const cachedNorm = k.slice(0, -suffix.length);
    const sim = tokenSimilarity(normInput, cachedNorm);
    if (sim > bestCachedScore) {
      bestCachedScore = sim;
      bestCachedMatch = record;
    }
  }
  if (bestCachedMatch && bestCachedScore >= 0.65) {
    return {
      speaker: resolvedSpeaker,
      detectedLanguage: detected,
      targetLanguage,
      translatedText: bestCachedMatch.translatedText,
      sourceEngine: 'offline-cache',
      exactMatch: false,
    };
  }

  // 3. Built-in offline multilingual phrasebook (exact or high-similarity match)
  const targetKey = targetLanguage.code as keyof OfflinePhraseEntry;
  const sourceKey = detected.code as keyof OfflinePhraseEntry;

  let bestPhraseScore = 0;
  let bestPhraseTranslation: string | null = null;

  for (const entry of OFFLINE_PHRASEBOOK) {
    const srcVal = entry[sourceKey];
    const tgtVal = entry[targetKey];
    if (typeof srcVal === 'string' && typeof tgtVal === 'string') {
      const normPhrase = normalizeText(srcVal);
      if (normInput === normPhrase) {
        return {
          speaker: resolvedSpeaker,
          detectedLanguage: detected,
          targetLanguage,
          translatedText: tgtVal,
          sourceEngine: 'offline-lexicon',
          exactMatch: true,
        };
      }
      const sim = tokenSimilarity(normInput, normPhrase);
      const containsBonus =
        (normInput.length > 4 && normPhrase.includes(normInput)) ||
        (normPhrase.length > 4 && normInput.includes(normPhrase))
          ? 0.72
          : 0;
      const score = Math.max(sim, containsBonus);
      if (score > bestPhraseScore) {
        bestPhraseScore = score;
        bestPhraseTranslation = tgtVal;
      }
    }
  }

  if (bestPhraseTranslation && bestPhraseScore >= 0.52) {
    return {
      speaker: resolvedSpeaker,
      detectedLanguage: detected,
      targetLanguage,
      translatedText: bestPhraseTranslation,
      sourceEngine: 'offline-lexicon',
      exactMatch: false,
    };
  }

  // 4. Word-by-word lexicon assembly for offline phrase construction
  const tokens = normInput.split(' ').filter(Boolean);
  const translatedTokens: string[] = [];
  let matchedWords = 0;

  for (const token of tokens) {
    let foundWord: string | null = null;
    for (const row of OFFLINE_WORD_MAP) {
      const candidate = row[detected.code];
      const targetWord = row[targetLanguage.code];
      if (candidate && targetWord && normalizeText(candidate) === token) {
        foundWord = targetWord;
        matchedWords++;
        break;
      }
    }
    translatedTokens.push(foundWord ?? token);
  }

  if (matchedWords > 0) {
    return {
      speaker: resolvedSpeaker,
      detectedLanguage: detected,
      targetLanguage,
      translatedText: translatedTokens.join(' '),
      sourceEngine: 'offline-lexicon',
      exactMatch: false,
    };
  }

  return {
    speaker: resolvedSpeaker,
    detectedLanguage: detected,
    targetLanguage,
    translatedText: text,
    sourceEngine: 'offline-lexicon',
    exactMatch: false,
  };
}
