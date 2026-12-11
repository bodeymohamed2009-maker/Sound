import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Compass, Moon, Sun, X } from 'lucide-react';
import { ConversationHistory } from './components/ConversationHistory';
import { EgyptMapView } from './components/EgyptMapView';
import { ModeSelector } from './components/ModeSelector';
import { OfflineStatusBanner, PWAInstallButton } from './components/PWAInstallButton';
import { SpeakerStage, SpeedEngineChoice } from './components/SpeakerStage';
import { AppViewMode, TopBar } from './components/TopBar';
import {
  ALL_LANGUAGES,
  findLanguageByCode,
  getTextDirection,
} from './constants/languages';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  lookupCachedTranslation,
  saveTranslationToLocalCache,
  translateOffline,
} from './offline/offlineEngine';
import {
  ConversationTurn,
  InterpretResponsePayload,
  LanguageOption,
  SpeakerMode,
  VoicePreset,
} from './types/interpreter';
import {
  isBrowserSpeechRecognitionSupported,
  speakWithBrowserTTS,
  startBrowserSpeechRecognition,
  stopBrowserTTS,
  warmBrowserTTS,
} from './utils/browserSpeech';

const STORAGE_KEYS = {
  turns: 'turjuman_turns_v1',
  guestLang: 'turjuman_guest_lang_v1',
  theme: 'turjuman_theme_v1',
  engine: 'turjuman_engine_v1',
};

const DEFAULT_HOST_LANG: LanguageOption = ALL_LANGUAGES[0]; // Arabic
const DEFAULT_GUEST_LANG: LanguageOption = ALL_LANGUAGES[1]; // English

function base64WavToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const byteChars = atob(base64);
  const byteNumbers = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([byteNumbers], { type: mimeType });
  return URL.createObjectURL(blob);
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<AppViewMode>('home');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });

  const [engineChoice, setEngineChoice] = useState<SpeedEngineChoice>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.engine);
      if (saved === 'turbo' || saved === 'studio' || saved === 'offline') return saved;
    } catch {
      // ignore
    }
    return 'turbo';
  });

  const [hostLanguage, setHostLanguage] = useState<LanguageOption>(DEFAULT_HOST_LANG);
  const [guestLanguage, setGuestLanguage] = useState<LanguageOption>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.guestLang);
      if (saved) {
        const parsed = JSON.parse(saved) as LanguageOption;
        return parsed.speechTag ? parsed : findLanguageByCode(parsed.code) ?? DEFAULT_GUEST_LANG;
      }
      return DEFAULT_GUEST_LANG;
    } catch {
      return DEFAULT_GUEST_LANG;
    }
  });
  const [guestAutoDetected, setGuestAutoDetected] = useState<boolean>(false);

  const [turns, setTurns] = useState<ConversationTurn[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.turns);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as ConversationTurn[];
      return Array.isArray(parsed)
        ? parsed.map((t) => ({ ...t, audioUrl: undefined }))
        : [];
    } catch {
      return [];
    }
  });

  const [voiceName, setVoiceName] = useState<VoicePreset>('Kore');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [replayingTurnId, setReplayingTurnId] = useState<string | null>(null);
  const [localListeningTarget, setLocalListeningTarget] = useState<'host' | 'guest' | null>(null);
  const [offlineAutoActive, setOfflineAutoActive] = useState<boolean>(false);
  const [offlineAutoTurn, setOfflineAutoTurn] = useState<'host' | 'guest'>('host');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [languageNotice, setLanguageNotice] = useState<string | null>(null);

  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const stopLocalRecognitionRef = useRef<(() => void) | null>(null);
  const offlineAutoActiveRef = useRef<boolean>(false);
  const offlineAutoTurnRef = useRef<'host' | 'guest'>('host');
  const offlineAutoPausedRef = useRef<boolean>(false);
  const offlineAutoRestartTimerRef = useRef<number | null>(null);

  const hostLanguageRef = useRef(hostLanguage);
  hostLanguageRef.current = hostLanguage;
  const guestLanguageRef = useRef(guestLanguage);
  guestLanguageRef.current = guestLanguage;
  const voiceNameRef = useRef(voiceName);
  voiceNameRef.current = voiceName;
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const engineChoiceRef = useRef(engineChoice);
  engineChoiceRef.current = engineChoice;
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const isOfflineActive = !isOnline || engineChoice === 'offline';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.engine, engineChoice);
    } catch {
      // ignore
    }
  }, [engineChoice]);

  useEffect(() => {
    try {
      const serializable = turns.slice(0, 60).map(({ audioUrl: _u, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEYS.turns, JSON.stringify(serializable));
    } catch {
      // ignore
    }
  }, [turns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.guestLang, JSON.stringify(guestLanguage));
    } catch {
      // ignore
    }
  }, [guestLanguage]);

  useEffect(() => {
    warmBrowserTTS();

    // If hosted statically (e.g., GitHub Pages /docs) without backend API, enable local mode seamlessly
    fetch('/api/health')
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          setEngineChoice('offline');
        }
      })
      .catch(() => {
        if (!navigator.onLine) {
          setEngineChoice('offline');
        }
      });

    return () => {
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
      stopBrowserTTS();
      offlineAutoActiveRef.current = false;
      if (offlineAutoRestartTimerRef.current !== null) {
        window.clearTimeout(offlineAutoRestartTimerRef.current);
      }
      stopLocalRecognitionRef.current?.();
    };
  }, []);

  const stopAudioPlayback = useCallback(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    stopBrowserTTS();
    setIsSpeaking(false);
    setReplayingTurnId(null);
  }, []);

  const playAudioUrl = useCallback(
    (url: string, onDone?: () => void) => {
      stopAudioPlayback();
      const audio = new Audio(url);
      audio.playbackRate = playbackRateRef.current;
      audioPlayerRef.current = audio;
      setIsSpeaking(true);

      const finish = () => {
        if (audioPlayerRef.current === audio) {
          audioPlayerRef.current = null;
        }
        setIsSpeaking(false);
        setReplayingTurnId(null);
        onDone?.();
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    },
    [stopAudioPlayback],
  );

  const speakLocally = useCallback(
    (text: string, langCode: string, onDone?: () => void) => {
      stopAudioPlayback();
      const speechTag = findLanguageByCode(langCode)?.speechTag ?? langCode;
      setIsSpeaking(true);
      speakWithBrowserTTS(text, speechTag, playbackRateRef.current, () => {
        setIsSpeaking(false);
        setReplayingTurnId(null);
        onDone?.();
      });
    },
    [stopAudioPlayback],
  );

  const recorderControlsRef = useRef<{
    pauseVad: () => void;
    resumeVadTurn: () => void;
    activeTarget: string | null;
  }>({
    pauseVad: () => {},
    resumeVadTurn: () => {},
    activeTarget: null,
  });

  const applyDetectedGuestLanguage = useCallback(
    (code: string, nameAr: string, nameEn: string) => {
      const prevCode = guestLanguageRef.current.code;
      const preset = findLanguageByCode(code);
      const updated: LanguageOption = preset ?? {
        code,
        speechTag: code,
        nameAr,
        nameEn,
        dir: getTextDirection(code),
      };
      setGuestLanguage(updated);
      setGuestAutoDetected(true);

      if (code !== prevCode) {
        setLanguageNotice(
          `تم اكتشاف لغة الطرف الآخر (${updated.nameAr} · ${code}) — ستُترجم ردودك القادمة وتُنطق بـ${updated.nameAr} تلقائياً.`,
        );
      }
    },
    [],
  );

  const runOfflineFallback = useCallback(
    (
      text: string,
      speakerMode: SpeakerMode,
      startedAt: number,
      onDone?: (resolvedSpeaker: 'host' | 'guest') => void,
    ) => {
      const result = translateOffline({
        text,
        speakerMode,
        hostLanguage: hostLanguageRef.current,
        guestLanguage: guestLanguageRef.current,
      });

      if (result.speaker === 'guest') {
        applyDetectedGuestLanguage(
          result.detectedLanguage.code,
          result.detectedLanguage.nameAr,
          result.detectedLanguage.nameEn,
        );
      }

      const newTurn: ConversationTurn = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        speaker: result.speaker,
        detectedLanguageCode: result.detectedLanguage.code,
        detectedLanguageNameAr: result.detectedLanguage.nameAr,
        detectedLanguageNameEn: result.detectedLanguage.nameEn,
        originalText: text,
        translatedText: result.translatedText,
        targetLanguageCode: result.targetLanguage.code,
        targetLanguageNameAr: result.targetLanguage.nameAr,
        targetLanguageNameEn: result.targetLanguage.nameEn,
        ttsStyleDirection: `Speak clearly in ${result.targetLanguage.nameEn}`,
        timestamp: Date.now(),
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
        sourceEngine: result.sourceEngine,
      };

      setTurns((prev) => [newTurn, ...prev]);

      if (autoSpeakRef.current) {
        speakLocally(newTurn.translatedText, newTurn.targetLanguageCode, () => {
          onDone?.(result.speaker);
        });
      } else {
        onDone?.(result.speaker);
      }
    },
    [applyDetectedGuestLanguage, speakLocally],
  );

  const processInterpretation = useCallback(
    async (payload: {
      audioBase64?: string;
      mimeType?: string;
      textInput?: string;
      speakerMode: SpeakerMode;
    }) => {
      const perfStart = performance.now();
      setErrorMessage(null);

      const wasAutoMode = payload.speakerMode === 'auto';
      if (wasAutoMode) {
        recorderControlsRef.current.pauseVad();
      }

      // 1. Zero-latency cache hit for text inputs (works both online & offline in <2ms!)
      if (payload.textInput) {
        const expectedTarget =
          payload.speakerMode === 'guest'
            ? hostLanguageRef.current.code
            : guestLanguageRef.current.code;

        const cached = lookupCachedTranslation(payload.textInput, expectedTarget);
        if (
          cached &&
          (payload.speakerMode !== 'auto' ||
            cached.detectedLanguageCode === hostLanguageRef.current.code)
        ) {
          const speaker = payload.speakerMode === 'guest' ? 'guest' : 'host';
          if (speaker === 'guest') {
            applyDetectedGuestLanguage(
              cached.detectedLanguageCode,
              cached.detectedLanguageNameAr,
              cached.detectedLanguageNameEn,
            );
          }

          const cachedTurn: ConversationTurn = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            speaker,
            detectedLanguageCode: cached.detectedLanguageCode,
            detectedLanguageNameAr: cached.detectedLanguageNameAr,
            detectedLanguageNameEn: cached.detectedLanguageNameEn,
            originalText: payload.textInput,
            translatedText: cached.translatedText,
            targetLanguageCode: cached.targetLanguageCode,
            targetLanguageNameAr: cached.targetLanguageNameAr,
            targetLanguageNameEn: cached.targetLanguageNameEn,
            ttsStyleDirection: cached.ttsStyleDirection,
            timestamp: Date.now(),
            latencyMs: Math.max(1, Math.round(performance.now() - perfStart)),
            sourceEngine: 'offline-cache',
          };
          setTurns((prev) => [cachedTurn, ...prev]);
          if (autoSpeakRef.current) {
            speakLocally(cachedTurn.translatedText, cachedTurn.targetLanguageCode);
          }
          return;
        }
      }

      // 2. Offline Mode or disconnected: run instant local engine
      if (!isOnlineRef.current || engineChoiceRef.current === 'offline') {
        if (payload.textInput) {
          runOfflineFallback(payload.textInput, payload.speakerMode, perfStart);
        } else {
          setErrorMessage(
            'تم تسجيل الصوت في وضع عدم الاتصال. للترجمة بدون إنترنت استخدم زر التحدث المحلي أو الكتابة أو العبارات الجاهزة.',
          );
        }
        return;
      }

      setIsProcessing(true);

      try {
        const useStudioTts = engineChoiceRef.current === 'studio';
        const res = await fetch('/api/interpret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: payload.audioBase64,
            mimeType: payload.mimeType,
            textInput: payload.textInput,
            speakerMode: payload.speakerMode,
            hostLanguage: hostLanguageRef.current,
            guestLanguage: guestLanguageRef.current,
            voiceName: voiceNameRef.current,
            speakOutput: autoSpeakRef.current,
            ttsEngine: useStudioTts ? 'studio' : 'instant',
            recentTurns: turnsRef.current
              .slice(0, 3)
              .reverse()
              .map((t) => ({
                speaker: t.speaker,
                originalText: t.originalText,
                translatedText: t.translatedText,
              })),
          }),
        });

        const ct = res.headers.get('content-type') || '';
        if (res.status === 404 || res.status === 405 || !ct.includes('application/json')) {
          setEngineChoice('offline');
          if (payload.textInput) {
            runOfflineFallback(payload.textInput, payload.speakerMode, perfStart);
          } else {
            setErrorMessage(
              'تم التحويل للوضع المحلي على هذه الاستضافة؛ اضغط زر التحدث أو استخدم المحادثة التلقائية بدون نت.',
            );
          }
          return;
        }

        const data = (await res.json()) as InterpretResponsePayload;

        if (!res.ok) {
          throw new Error(data.error || 'تعذر إتمام الترجمة. حاول مرة أخرى.');
        }

        if (data.silent || !data.turn) {
          if (wasAutoMode) recorderControlsRef.current.resumeVadTurn();
          return;
        }

        const turnData = data.turn;
        let audioUrl: string | undefined;

        if (turnData.audioBase64) {
          audioUrl = base64WavToBlobUrl(
            turnData.audioBase64,
            turnData.audioMimeType || 'audio/wav',
          );
          blobUrlsRef.current.push(audioUrl);
        }

        // Persist in offline cache automatically for future offline reuse
        saveTranslationToLocalCache({
          originalText: turnData.originalText,
          detectedLanguageCode: turnData.detectedLanguageCode,
          detectedLanguageNameAr: turnData.detectedLanguageNameAr,
          detectedLanguageNameEn: turnData.detectedLanguageNameEn,
          translatedText: turnData.translatedText,
          targetLanguageCode: turnData.targetLanguageCode,
          targetLanguageNameAr: turnData.targetLanguageNameAr,
          targetLanguageNameEn: turnData.targetLanguageNameEn,
          ttsStyleDirection: turnData.ttsStyleDirection,
        });

        if (turnData.speaker === 'guest') {
          applyDetectedGuestLanguage(
            turnData.detectedLanguageCode,
            turnData.detectedLanguageNameAr,
            turnData.detectedLanguageNameEn,
          );
        }

        const newTurn: ConversationTurn = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          speaker: turnData.speaker,
          detectedLanguageCode: turnData.detectedLanguageCode,
          detectedLanguageNameAr: turnData.detectedLanguageNameAr,
          detectedLanguageNameEn: turnData.detectedLanguageNameEn,
          originalText: turnData.originalText,
          translatedText: turnData.translatedText,
          targetLanguageCode: turnData.targetLanguageCode,
          targetLanguageNameAr: turnData.targetLanguageNameAr,
          targetLanguageNameEn: turnData.targetLanguageNameEn,
          ttsStyleDirection: turnData.ttsStyleDirection,
          timestamp: Date.now(),
          latencyMs: turnData.latencyMs ?? Math.round(performance.now() - perfStart),
          sourceEngine: 'cloud-ai',
          audioUrl,
        };

        setTurns((prev) => [newTurn, ...prev]);

        if (autoSpeakRef.current) {
          if (audioUrl) {
            playAudioUrl(audioUrl, () => {
              if (wasAutoMode) recorderControlsRef.current.resumeVadTurn();
            });
          } else {
            speakLocally(newTurn.translatedText, newTurn.targetLanguageCode, () => {
              if (wasAutoMode) recorderControlsRef.current.resumeVadTurn();
            });
          }
        } else if (wasAutoMode) {
          recorderControlsRef.current.resumeVadTurn();
        }
      } catch (err) {
        // Automatic graceful offline fallback if network dropped mid-request
        if (payload.textInput && (!navigator.onLine || String(err).includes('fetch'))) {
          runOfflineFallback(payload.textInput, payload.speakerMode, perfStart);
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بخدمة الترجمة.',
          );
          if (wasAutoMode) recorderControlsRef.current.resumeVadTurn();
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [applyDetectedGuestLanguage, playAudioUrl, runOfflineFallback, speakLocally],
  );

  const {
    activeTarget,
    levels,
    elapsedMs,
    vadSpeechDetected,
    startRecording,
    stopRecording,
    pauseVad,
    resumeVadTurn,
  } = useAudioRecorder({
    onAudioCaptured: (base64, mimeType, target) => {
      processInterpretation({
        audioBase64: base64,
        mimeType,
        speakerMode: target,
      });
    },
    onError: (msg) => setErrorMessage(msg),
  });

  recorderControlsRef.current = {
    pauseVad,
    resumeVadTurn,
    activeTarget,
  };

  const stopOfflineAuto = useCallback(() => {
    offlineAutoActiveRef.current = false;
    offlineAutoPausedRef.current = false;
    setOfflineAutoActive(false);
    if (offlineAutoRestartTimerRef.current !== null) {
      window.clearTimeout(offlineAutoRestartTimerRef.current);
      offlineAutoRestartTimerRef.current = null;
    }
    stopLocalRecognitionRef.current?.();
    stopLocalRecognitionRef.current = null;
    setLocalListeningTarget(null);
  }, []);

  const startNextOfflineAutoListener = useCallback(
    (turn: 'host' | 'guest') => {
      if (!offlineAutoActiveRef.current || offlineAutoPausedRef.current) return;

      stopLocalRecognitionRef.current?.();
      stopLocalRecognitionRef.current = null;

      offlineAutoTurnRef.current = turn;
      setOfflineAutoTurn(turn);
      setLocalListeningTarget(turn);

      const langTag =
        turn === 'host'
          ? hostLanguageRef.current.speechTag
          : guestLanguageRef.current.speechTag;

      const cancel = startBrowserSpeechRecognition({
        lang: langTag,
        onResult: (transcript) => {
          offlineAutoPausedRef.current = true;
          stopLocalRecognitionRef.current?.();
          stopLocalRecognitionRef.current = null;
          setLocalListeningTarget(null);

          runOfflineFallback(transcript, 'auto', performance.now(), (resolvedSpeaker) => {
            if (!offlineAutoActiveRef.current) return;
            offlineAutoPausedRef.current = false;
            const nextTurn: 'host' | 'guest' =
              resolvedSpeaker === 'host' ? 'guest' : 'host';
            offlineAutoRestartTimerRef.current = window.setTimeout(() => {
              startNextOfflineAutoListener(nextTurn);
            }, 180);
          });
        },
        onError: (msg, isFatal) => {
          setErrorMessage(msg);
          if (isFatal) {
            stopOfflineAuto();
          }
        },
        onEnd: () => {
          stopLocalRecognitionRef.current = null;
          setLocalListeningTarget(null);
          if (offlineAutoActiveRef.current && !offlineAutoPausedRef.current) {
            offlineAutoRestartTimerRef.current = window.setTimeout(() => {
              startNextOfflineAutoListener(offlineAutoTurnRef.current);
            }, 220);
          }
        },
      });

      if (!cancel) {
        stopOfflineAuto();
        setErrorMessage(
          'تعذر تشغيل الاستماع التلقائي بدون إنترنت على هذا المتصفح. يمكنك استخدام الكتابة أو العبارات الفورية.',
        );
        return;
      }

      stopLocalRecognitionRef.current = cancel;
    },
    [runOfflineFallback, stopOfflineAuto],
  );

  const handleStartManualRecording = (target: 'host' | 'guest') => {
    stopOfflineAuto();
    stopAudioPlayback();
    setErrorMessage(null);

    if (isOfflineActive) {
      if (!isBrowserSpeechRecognitionSupported()) {
        setErrorMessage(
          'متصفحك لا يدعم التعرف الصوتي المحلي بدون إنترنت. استخدم خانة الكتابة أو العبارات الجاهزة بالأسفل.',
        );
        return;
      }

      const langTag =
        target === 'host' ? hostLanguage.speechTag : guestLanguage.speechTag;
      setLocalListeningTarget(target);
      stopLocalRecognitionRef.current = startBrowserSpeechRecognition({
        lang: langTag,
        onResult: (transcript) => {
          processInterpretation({ textInput: transcript, speakerMode: target });
        },
        onError: (msg) => setErrorMessage(msg),
        onEnd: () => {
          setLocalListeningTarget(null);
          stopLocalRecognitionRef.current = null;
        },
      });
      return;
    }

    startRecording(target, { vad: false });
  };

  const handleStopAnyRecording = () => {
    if (offlineAutoActiveRef.current) {
      stopOfflineAuto();
      return;
    }
    if (localListeningTarget) {
      stopLocalRecognitionRef.current?.();
      stopLocalRecognitionRef.current = null;
      setLocalListeningTarget(null);
      return;
    }
    stopRecording(false);
  };

  const handleToggleHandsFree = () => {
    stopAudioPlayback();
    setErrorMessage(null);

    if (offlineAutoActiveRef.current) {
      stopOfflineAuto();
      return;
    }

    if (isOfflineActive) {
      if (!isBrowserSpeechRecognitionSupported()) {
        setErrorMessage(
          'متصفحك لا يدعم الاستماع الصوتي المحلي بدون إنترنت. استخدم خانة الكتابة أو العبارات الفورية.',
        );
        return;
      }
      offlineAutoActiveRef.current = true;
      offlineAutoPausedRef.current = false;
      setOfflineAutoActive(true);
      startNextOfflineAutoListener('host');
      return;
    }

    startRecording('auto', { vad: true });
  };

  const handleSwitchOfflineAutoSpeaker = () => {
    if (!offlineAutoActiveRef.current) return;
    const nextTurn: 'host' | 'guest' =
      offlineAutoTurnRef.current === 'host' ? 'guest' : 'host';
    offlineAutoPausedRef.current = false;
    startNextOfflineAutoListener(nextTurn);
  };

  const handleReplayTurn = async (turn: ConversationTurn) => {
    if (turn.audioUrl) {
      setReplayingTurnId(turn.id);
      playAudioUrl(turn.audioUrl);
      return;
    }

    if (isOfflineActive || engineChoice !== 'studio') {
      setReplayingTurnId(turn.id);
      speakLocally(turn.translatedText, turn.targetLanguageCode);
      return;
    }

    setReplayingTurnId(turn.id);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: turn.translatedText,
          styleDirection: turn.ttsStyleDirection,
          voiceName,
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string | null;
        audioMimeType?: string | null;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر توليد الصوت لهذا المقطع.');
      }
      const url = base64WavToBlobUrl(data.audioBase64, data.audioMimeType || 'audio/wav');
      blobUrlsRef.current.push(url);
      setTurns((prev) =>
        prev.map((item) => (item.id === turn.id ? { ...item, audioUrl: url } : item)),
      );
      playAudioUrl(url);
    } catch {
      // Fallback instantly to local device TTS
      speakLocally(turn.translatedText, turn.targetLanguageCode);
    }
  };

  const handleNewSession = () => {
    stopOfflineAuto();
    stopRecording(true);
    stopAudioPlayback();
    blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlsRef.current = [];
    setTurns([]);
    setGuestLanguage(DEFAULT_GUEST_LANG);
    setGuestAutoDetected(false);
    setLanguageNotice(null);
    setErrorMessage(null);
  };

  const handleExportTranscript = () => {
    const lines = [...turns]
      .reverse()
      .map((t) => {
        const who = t.speaker === 'host' ? 'أنت' : 'الطرف الآخر';
        const time = new Date(t.timestamp).toLocaleTimeString('ar-EG');
        return `[${time}] ${who} (${t.detectedLanguageNameAr} -> ${t.targetLanguageNameAr}):\n${t.originalText}\n=> ${t.translatedText}\n`;
      })
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `turjuman-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeView={activeView}
        onSelectView={(view) => {
          if (view !== 'translator') {
            stopOfflineAuto();
            stopRecording(true);
          }
          setActiveView(view);
        }}
        onNewSession={handleNewSession}
        hasTurns={turns.length > 0}
      />

      {activeView === 'home' ? (
        <ModeSelector
          onSelectMode={(mode) => setActiveView(mode)}
          isOnline={isOnline}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />
      ) : activeView === 'map' ? (
        <EgyptMapView
          onBackHome={() => setActiveView('home')}
          onSwitchToTranslator={() => setActiveView('translator')}
          onTranslatePlacePhrase={(phrase) => {
            setActiveView('translator');
            processInterpretation({ textInput: phrase, speakerMode: 'host' });
          }}
          guestLanguage={guestLanguage}
          isOnline={isOnline}
        />
      ) : (
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
          {/* Hero Intro + Quick Switch & Theme Actions */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100 [text-wrap:balance]">
                المترجم الصوتي الفوري ثنائي الاتجاه
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
                يدعم ٣٤ لغة عالمية بمعالجة فورية سريعة ويعمل حتى بدون اتصال بالإنترنت عبر التخزين
                المحلي والقاموس التفاعلي ونطق الجهاز.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveView('home')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>الاختيارات</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('map')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 whitespace-nowrap shrink-0 dark:border-indigo-700/60 dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>خريطة مصر</span>
              </button>
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
              </button>
            </div>
          </div>

        <OfflineStatusBanner
          isOnline={isOnline}
          forcedOffline={engineChoice === 'offline'}
        />

        {languageNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-100"
          >
            <span>{languageNotice}</span>
            <button
              type="button"
              onClick={() => setLanguageNotice(null)}
              aria-label="إغلاق التنبيه"
              className="rounded-md p-1 text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-100"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 dark:text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="إغلاق رسالة الخطأ"
              className="rounded-md p-1 text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <SpeakerStage
          hostLanguage={hostLanguage}
          guestLanguage={guestLanguage}
          guestAutoDetected={guestAutoDetected}
          onSelectHostLanguage={setHostLanguage}
          onSelectGuestLanguage={(lang) => {
            setGuestLanguage(lang);
            setGuestAutoDetected(false);
            setLanguageNotice(null);
          }}
          onResetGuestToEnglish={() => {
            setGuestLanguage(DEFAULT_GUEST_LANG);
            setGuestAutoDetected(false);
            setLanguageNotice(null);
          }}
          activeRecording={activeTarget}
          localListeningTarget={localListeningTarget}
          offlineAutoActive={offlineAutoActive}
          offlineAutoTurn={offlineAutoTurn}
          levels={levels}
          elapsedMs={elapsedMs}
          vadSpeechDetected={vadSpeechDetected}
          isProcessing={isProcessing}
          isSpeaking={isSpeaking}
          autoSpeak={autoSpeak}
          onToggleAutoSpeak={() => setAutoSpeak((prev) => !prev)}
          voiceName={voiceName}
          onChangeVoice={setVoiceName}
          playbackRate={playbackRate}
          onChangePlaybackRate={(rate) => {
            setPlaybackRate(rate);
            if (audioPlayerRef.current) {
              audioPlayerRef.current.playbackRate = rate;
            }
          }}
          engineChoice={engineChoice}
          onChangeEngineChoice={(choice) => {
            if (choice === 'offline' && activeTarget === 'auto') {
              stopRecording(true);
            }
            if (choice !== 'offline' && offlineAutoActiveRef.current) {
              stopOfflineAuto();
            }
            setEngineChoice(choice);
          }}
          isOfflineActive={isOfflineActive}
          onStartManualRecording={handleStartManualRecording}
          onStopRecording={handleStopAnyRecording}
          onToggleHandsFree={handleToggleHandsFree}
          onSwitchOfflineAutoSpeaker={handleSwitchOfflineAutoSpeaker}
          onStopPlayback={stopAudioPlayback}
          onSubmitText={(text, target) =>
            processInterpretation({ textInput: text, speakerMode: target })
          }
        />

        <ConversationHistory
          turns={turns}
          isProcessing={isProcessing}
          replayingTurnId={replayingTurnId}
          onReplayTurn={handleReplayTurn}
          onRunSample={(text, target) =>
            processInterpretation({ textInput: text, speakerMode: target })
          }
          onExportTranscript={handleExportTranscript}
        />

        <section
          id="how-it-works"
          className="border-t border-slate-200 pt-8 dark:border-slate-800"
        >
          <h2 className="mb-5 text-base font-bold text-slate-900 dark:text-slate-100">
            سرعة فائقة وعمل متواصل مع الإنترنت وبدونه
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ٠١. معالجة أحادية فائقة السرعة
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                يتم تفريغ الصوت واكتشاف اللغة والترجمة في طلب واحد مباشر مع نطق فوري عبر محرك
                الجهاز لتقليل زمن الاستجابة إلى أدنى حد.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ٠٢. تثبيت PWA وتشغيل بدون إنترنت
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                يُحفظ التطبيق بالكامل على جهازك مع ذاكرة ترجمة ذكية تتعلم عباراتك وتعيد استخدامها
                فوراً دون اتصال، بالإضافة لقاموس سفر وطوارئ مدمج.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ٠٣. ٣٤ لغة واكتشاف تلقائي متبادل
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                تبدأ بالعربية إلى الإنجليزية، وبمجرد حديث الضيف بأي لغة تتحول ترجمتك القادمة
                إلى لغته تلقائياً.
              </p>
            </div>
          </div>
        </section>
      </main>
      )}
    </div>
  );
}
