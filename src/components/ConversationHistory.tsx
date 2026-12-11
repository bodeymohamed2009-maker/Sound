import { useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Search, Volume2 } from 'lucide-react';
import { getTextDirection, SAMPLE_CONVERSATION_PROMPTS } from '../constants/languages';
import { ConversationTurn } from '../types/interpreter';

interface ConversationHistoryProps {
  turns: ConversationTurn[];
  isProcessing: boolean;
  replayingTurnId: string | null;
  onReplayTurn: (turn: ConversationTurn) => void;
  onRunSample: (text: string, target: 'host' | 'guest') => void;
  onExportTranscript: () => void;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function formatEngineLabel(source?: ConversationTurn['sourceEngine']): string {
  if (source === 'offline-cache') return 'ذاكرة فورية';
  if (source === 'offline-lexicon') return 'محرك محلي بدون نت';
  return 'ترجمة سحابية';
}

export function ConversationHistory({
  turns,
  isProcessing,
  replayingTurnId,
  onReplayTurn,
  onRunSample,
  onExportTranscript,
}: ConversationHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSpeaker, setFilterSpeaker] = useState<'all' | 'host' | 'guest'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredTurns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return turns.filter((turn) => {
      if (filterSpeaker !== 'all' && turn.speaker !== filterSpeaker) return false;
      if (!q) return true;
      return (
        turn.originalText.toLowerCase().includes(q) ||
        turn.translatedText.toLowerCase().includes(q) ||
        turn.detectedLanguageNameAr.toLowerCase().includes(q) ||
        turn.targetLanguageNameAr.toLowerCase().includes(q)
      );
    });
  }, [turns, searchQuery, filterSpeaker]);

  const handleCopy = async (turn: ConversationTurn) => {
    const combined = `${turn.originalText}\n${turn.translatedText}`;
    await navigator.clipboard.writeText(combined);
    setCopiedId(turn.id);
    setTimeout(() => setCopiedId((prev) => (prev === turn.id ? null : prev)), 1500);
  };

  return (
    <section id="conversation-log" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            سجل المحادثة الفوري
          </h2>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            · {turns.length} مقطع
          </span>
        </div>

        {turns.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في السجل..."
                className="w-44 rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none sm:w-52 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'host', label: 'أنت' },
                  { id: 'guest', label: 'الطرف الآخر' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterSpeaker(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filterSpeaker === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onExportTranscript}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير نصي</span>
            </button>
          </div>
        )}
      </div>

      {isProcessing && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600 shrink-0" />
          <span>جارٍ المعالجة السريعة واكتشاف اللغة وتوليد الترجمة المنطوقة...</span>
        </div>
      )}

      {turns.length === 0 && !isProcessing ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="max-w-2xl space-y-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              ابدأ أول جملة بالصوت أو جرّب السيناريو التفاعلي
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              تحدث بالعربية ليتم ترجمتها ونطقها بالإنجليزية فوراً. ثم عندما يتحدث الشخص الآخر بأي
              لغة، يكتشفها النظام تلقائياً ويترجمها لك بالعربية، وتتحول ترجمتك القادمة إلى لغته
              المكتشفة. يعمل أيضاً بدون إنترنت عبر المحرك المحلي والذاكرة المخبأة.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-100 pt-6 md:grid-cols-2 dark:border-slate-800">
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ١. جرّب حديثك بالعربية:
              </div>
              <div className="flex flex-col gap-2">
                {SAMPLE_CONVERSATION_PROMPTS.host.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => onRunSample(sample, 'host')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right text-sm text-slate-800 transition-colors hover:border-teal-600/40 hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-teal-500/40"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ٢. جرّب رد الطرف الآخر بلغات مختلفة (اكتشاف تلقائي):
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SAMPLE_CONVERSATION_PROMPTS.guest.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => onRunSample(sample.text, 'guest')}
                    className="flex flex-col gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-right transition-colors hover:border-indigo-600/40 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-indigo-500/40"
                  >
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      {sample.label}
                    </span>
                    <span dir="ltr" className="font-latin text-left text-xs text-slate-800 dark:text-slate-200">
                      {sample.text}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filteredTurns.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد نتائج مطابقة للبحث في سجل المحادثة.
            </div>
          ) : (
            filteredTurns.map((turn) => {
              const sourceDir = getTextDirection(turn.detectedLanguageCode);
              const targetDir = getTextDirection(turn.targetLanguageCode);
              const isHost = turn.speaker === 'host';
              const isReplaying = replayingTurnId === turn.id;

              return (
                <article key={turn.id} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`font-semibold ${
                          isHost
                            ? 'text-teal-700 dark:text-teal-300'
                            : 'text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {isHost ? 'أنت' : 'الطرف الآخر'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {turn.detectedLanguageNameAr} ({turn.detectedLanguageCode}) ←{' '}
                        {turn.targetLanguageNameAr} ({turn.targetLanguageCode})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatEngineLabel(turn.sourceEngine)}</span>
                      {typeof turn.latencyMs === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{turn.latencyMs} ms</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <time className="font-mono-tabular">{formatTime(turn.timestamp)}</time>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onReplayTurn(turn)}
                        disabled={isReplaying}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {isReplaying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span>استماع للترجمة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(turn)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {copiedId === turn.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-teal-600" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        النص الأصلي ({turn.detectedLanguageNameAr})
                      </div>
                      <p
                        dir={sourceDir}
                        className={`text-sm leading-relaxed text-slate-600 dark:text-slate-300 ${
                          sourceDir === 'ltr' ? 'font-latin text-left' : 'text-right'
                        }`}
                      >
                        {turn.originalText}
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-slate-100 pt-3 md:border-t-0 md:border-r md:pt-0 md:pr-6 dark:border-slate-800">
                      <div className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        الترجمة ({turn.targetLanguageNameAr})
                      </div>
                      <p
                        dir={targetDir}
                        className={`text-base font-semibold leading-relaxed text-slate-900 dark:text-slate-100 ${
                          targetDir === 'ltr' ? 'font-latin text-left' : 'text-right'
                        }`}
                      >
                        {turn.translatedText}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
