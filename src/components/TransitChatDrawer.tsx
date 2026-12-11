import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Bus,
  Clock,
  Coins,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  findOfflineTransitAdvice,
  QUICK_TRANSIT_QUESTIONS,
  TransitAdviceResult,
} from '../constants/egyptTransitData';
import {
  isBrowserSpeechRecognitionSupported,
  speakWithBrowserTTS,
  startBrowserSpeechRecognition,
} from '../utils/browserSpeech';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  advice?: TransitAdviceResult;
  timestamp: number;
}

interface TransitChatDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isOnline: boolean;
  selectedPlaceName?: string;
  userCoords?: { lat: number; lng: number } | null;
  pendingPrompt?: string | null;
  onConsumePendingPrompt?: () => void;
  onShowAdviceOnMap: (advice: TransitAdviceResult) => void;
}

export function TransitChatDrawer({
  isOpen,
  onOpenChange,
  isOnline,
  selectedPlaceName,
  userCoords,
  pendingPrompt,
  onConsumePendingPrompt,
  onShowAdviceOnMap,
}: TransitChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const stopRecRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    return () => {
      stopRecRef.current?.();
    };
  }, []);

  const submitQuery = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      let advice: TransitAdviceResult;

      if (!isOnline) {
        advice = findOfflineTransitAdvice(query);
      } else {
        const res = await fetch('/api/egypt-transit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            selectedPlaceName,
            userCoords: userCoords ?? undefined,
          }),
        });
        const data = (await res.json()) as {
          advice?: TransitAdviceResult;
          error?: string;
        };
        if (!res.ok || !data.advice) {
          throw new Error(data.error || 'تعذر الحصول على مسار المواصلات');
        }
        advice = data.advice;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: advice.replyAr,
        advice,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (advice.originPoint || advice.destinationPoint) {
        onShowAdviceOnMap(advice);
      }
    } catch {
      const offlineAdvice = findOfflineTransitAdvice(query);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: offlineAdvice.replyAr,
          advice: offlineAdvice,
          timestamp: Date.now(),
        },
      ]);
      if (offlineAdvice.originPoint || offlineAdvice.destinationPoint) {
        onShowAdviceOnMap(offlineAdvice);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && pendingPrompt) {
      const q = pendingPrompt;
      onConsumePendingPrompt?.();
      submitQuery(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pendingPrompt]);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuery(inputText);
  };

  const handleToggleVoiceInput = () => {
    if (isListening) {
      stopRecRef.current?.();
      stopRecRef.current = null;
      setIsListening(false);
      return;
    }
    if (!isBrowserSpeechRecognitionSupported()) return;

    setIsListening(true);
    stopRecRef.current = startBrowserSpeechRecognition({
      lang: 'ar-EG',
      onResult: (transcript) => {
        if (transcript.trim()) {
          submitQuery(transcript.trim());
        }
      },
      onError: () => setIsListening(false),
      onEnd: () => {
        setIsListening(false);
        stopRecRef.current = null;
      },
    });
  };

  if (!isOpen) {
    return (
      <div className="absolute bottom-4 right-4 z-[460]">
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="transit-glow-border group rounded-2xl p-[2px] transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
        >
          <div className="transit-shine-sweep flex items-center gap-3 rounded-[14px] bg-slate-900 px-4 py-3 text-right text-white dark:bg-slate-950">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                <span>اسأل مرشد المواصلات</span>
                <Bus className="h-3.5 w-3.5 text-teal-300" />
              </div>
              <div className="text-[11px] text-slate-300">
                أركب إيه؟ · موقف المشاريع · سعر الأجرة
              </div>
            </div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute bottom-3 right-3 left-3 z-[480] sm:left-auto sm:w-[400px]">
      <div className="transit-glow-border rounded-2xl p-[2px]">
        <section
          aria-label="مرشد المواصلات والمشاريع"
          className="flex max-h-[500px] flex-col overflow-hidden rounded-[14px] bg-white dark:bg-slate-900"
        >
          {/* Glowing Header */}
          <header className="transit-shine-sweep flex items-center justify-between gap-3 bg-gradient-to-l from-slate-900 via-indigo-950 to-teal-950 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                <Sparkles className="h-4.5 w-4.5 text-teal-300" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight text-white">
                  مرشد المواصلات والمشاريع
                </h3>
                <p className="text-[11px] text-slate-300">
                  {isOnline
                    ? 'دليل ذكي للمواقف والميكروباصات وسعر الأجرة'
                    : 'يعمل الآن بدليل المواقف المحلي بدون إنترنت'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="إغلاق مرشد المواصلات"
              className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Messages Area */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-right">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  مش عارف تركب إيه لأي مكان في مصر؟ اكتب أنت فين ورايح فين (مثلاً: «أنا في رمسيس وعايز أروح التجمع») وهقولك تروح أني موقف مشاريع وتركب إيه والأجرة كام.
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    أسئلة سريعة:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_TRANSIT_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => submitQuery(q)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-right text-xs font-medium text-slate-700 transition-colors hover:border-teal-500 hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-indigo-600 px-3.5 py-2 text-xs leading-relaxed text-white">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex justify-end">
                  <div className="w-full space-y-2.5 rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/90">
                    <p className="leading-relaxed font-medium text-slate-900 dark:text-slate-100">
                      {msg.text}
                    </p>

                    {msg.advice && (
                      <>
                        <div className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-2.5 text-[11px] dark:border-slate-700">
                          <div className="flex items-start gap-2">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                            <div>
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                الموقف / المحطة:{' '}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {msg.advice.hubNameAr}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Bus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                            <div>
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                هتركب إيه:{' '}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {msg.advice.vehicleTypesAr}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div>
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                سعر الأجرة:{' '}
                              </span>
                              <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300">
                                {msg.advice.estimatedFareAr}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <div>
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                الوقت التقريبي:{' '}
                              </span>
                              <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                                {msg.advice.estimatedTimeAr}
                              </span>
                            </div>
                          </div>
                        </div>

                        {msg.advice.stepsAr.length > 0 && (
                          <ol className="space-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-700 dark:border-slate-700 dark:text-slate-300">
                            {msg.advice.stepsAr.map((step, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="font-mono-tabular font-bold text-teal-700 dark:text-teal-400">
                                  {idx + 1}.
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {(msg.advice.originPoint || msg.advice.destinationPoint) && (
                            <button
                              type="button"
                              onClick={() => onShowAdviceOnMap(msg.advice!)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600"
                            >
                              <Navigation className="h-3 w-3" />
                              <span>عرض المسار على الخريطة</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              speakWithBrowserTTS(
                                `${msg.advice!.replyAr}. ${msg.advice!.estimatedFareAr}`,
                                'ar-EG',
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <Volume2 className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                            <span>استماع</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ),
            )}

            {isLoading && (
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-teal-500" />
                <span>جاري البحث عن أقرب موقف مشاريع وسعر الأجرة...</span>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Glowing Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-200 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="transit-glow-border rounded-xl p-[1.5px]">
              <div className="flex items-center gap-1.5 rounded-[10.5px] bg-white px-2 py-1 dark:bg-slate-900">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="اسأل: أركب إيه من رمسيس للتجمع؟"
                  className="flex-1 bg-transparent px-1.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
                />

                {isBrowserSpeechRecognitionSupported() && (
                  <button
                    type="button"
                    onClick={handleToggleVoiceInput}
                    aria-label={isListening ? 'إيقاف الاستماع' : 'اسأل بالصوت'}
                    className={`rounded-lg p-1.5 transition-colors ${
                      isListening
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                )}

                <button
                  type="submit"
                  disabled={!inputText.trim() || isLoading}
                  aria-label="إرسال السؤال"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-indigo-600 text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
