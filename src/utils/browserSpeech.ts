export function warmBrowserTTS(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
  }
}

export function speakWithBrowserTTS(
  text: string,
  speechTag: string,
  rate = 1.0,
  onDone?: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onDone?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechTag;
    utterance.rate = Math.max(0.75, Math.min(1.5, rate));

    const voices = window.speechSynthesis.getVoices();
    const baseLang = speechTag.toLowerCase().split('-')[0];
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === speechTag.toLowerCase());
    const familyVoice = voices.find((v) => v.lang.toLowerCase().startsWith(baseLang));
    if (exactVoice || familyVoice) {
      utterance.voice = exactVoice || familyVoice || null;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      onDone?.();
    };

    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);

    // Safety timeout in case a mobile browser drops onend
    setTimeout(finish, Math.max(2500, text.length * 140));
    return true;
  } catch {
    onDone?.();
    return false;
  }
}

export function stopBrowserTTS() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isBrowserSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startBrowserSpeechRecognition(params: {
  lang: string;
  onResult: (transcript: string) => void;
  onError: (msg: string, isFatal?: boolean) => void;
  onEnd: () => void;
}): (() => void) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = params.lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let delivered = false;
  let stoppedManually = false;

  recognition.onresult = (event) => {
    const first = event.results?.[0]?.[0]?.transcript?.trim();
    if (first && !delivered) {
      delivered = true;
      params.onResult(first);
    }
  };

  recognition.onerror = (event) => {
    if (stoppedManually) return;
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      params.onError('يرجى السماح بصلاحية الميكروفون لبدء المحادثة.', true);
    } else if (event.error === 'network') {
      params.onError(
        'متصفحك الحالي يحتاج لتنزيل حزمة الصوت المحلية للعمل بدون إنترنت؛ يمكنك استخدام الكتابة أو العبارات الفورية بدون نت.',
        true,
      );
    } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
      params.onError(
        'تعذر التعرف على الصوت محلياً بدون إنترنت. يمكنك استخدام الإدخال النصي أو العبارات السريعة.',
        false,
      );
    }
  };

  recognition.onend = () => {
    params.onEnd();
  };

  try {
    recognition.start();
  } catch {
    params.onEnd();
    return null;
  }

  return () => {
    stoppedManually = true;
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
