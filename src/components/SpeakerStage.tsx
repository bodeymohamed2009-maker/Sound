import { FormEvent, useState } from 'react';
import {
  ArrowLeftRight,
  Mic,
  Radio,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GUEST_LANGUAGES, HOST_LANGUAGES, VOICE_PRESETS } from '../constants/languages';
import { RecordingTarget } from '../hooks/useAudioRecorder';
import { OFFLINE_PHRASEBOOK, OfflinePhraseEntry } from '../offline/offlineLexicon';
import { LanguageOption, VoicePreset } from '../types/interpreter';
import { WaveformMeter } from './WaveformMeter';

export type SpeedEngineChoice = 'turbo' | 'studio' | 'offline';

interface SpeakerStageProps {
  hostLanguage: LanguageOption;
  guestLanguage: LanguageOption;
  guestAutoDetected: boolean;
  onSelectHostLanguage: (lang: LanguageOption) => void;
  onSelectGuestLanguage: (lang: LanguageOption) => void;
  onResetGuestToEnglish: () => void;
  activeRecording: RecordingTarget;
  localListeningTarget: 'host' | 'guest' | null;
  offlineAutoActive: boolean;
  offlineAutoTurn: 'host' | 'guest';
  levels: number[];
  elapsedMs: number;
  vadSpeechDetected: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  voiceName: VoicePreset;
  onChangeVoice: (voice: VoicePreset) => void;
  playbackRate: number;
  onChangePlaybackRate: (rate: number) => void;
  engineChoice: SpeedEngineChoice;
  onChangeEngineChoice: (choice: SpeedEngineChoice) => void;
  isOfflineActive: boolean;
  onStartManualRecording: (target: 'host' | 'guest') => void;
  onStopRecording: () => void;
  onToggleHandsFree: () => void;
  onSwitchOfflineAutoSpeaker: () => void;
  onStopPlayback: () => void;
  onSubmitText: (text: string, target: 'host' | 'guest') => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SpeakerStage({
  hostLanguage,
  guestLanguage,
  guestAutoDetected,
  onSelectHostLanguage,
  onSelectGuestLanguage,
  onResetGuestToEnglish,
  activeRecording,
  localListeningTarget,
  offlineAutoActive,
  offlineAutoTurn,
  levels,
  elapsedMs,
  vadSpeechDetected,
  isProcessing,
  isSpeaking,
  autoSpeak,
  onToggleAutoSpeak,
  voiceName,
  onChangeVoice,
  playbackRate,
  onChangePlaybackRate,
  engineChoice,
  onChangeEngineChoice,
  isOfflineActive,
  onStartManualRecording,
  onStopRecording,
  onToggleHandsFree,
  onSwitchOfflineAutoSpeaker,
  onStopPlayback,
  onSubmitText,
}: SpeakerStageProps) {
  const [hostDraft, setHostDraft] = useState('');
  const [guestDraft, setGuestDraft] = useState('');
  const [showPhraseDeck, setShowPhraseDeck] = useState(false);

  const isHostRecording =
    activeRecording === 'host' || (!offlineAutoActive && localListeningTarget === 'host');
  const isGuestRecording =
    activeRecording === 'guest' || (!offlineAutoActive && localListeningTarget === 'guest');
  const isAutoRecording = activeRecording === 'auto' || offlineAutoActive;

  const handleHostTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!hostDraft.trim() || isProcessing) return;
    onSubmitText(hostDraft.trim(), 'host');
    setHostDraft('');
  };

  const handleGuestTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!guestDraft.trim() || isProcessing) return;
    onSubmitText(guestDraft.trim(), 'guest');
    setGuestDraft('');
  };

  return (
    <section id="interpreter-stage" className="space-y-6">
      {/* Bilateral Language Bridge & Speed Settings Strip */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <label
                htmlFor="host-lang-select"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                لغتك:
              </label>
              <select
                id="host-lang-select"
                value={hostLanguage.code}
                onChange={(e) => {
                  const found = HOST_LANGUAGES.find((l) => l.code === e.target.value);
                  if (found) onSelectHostLanguage(found);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {HOST_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nameAr} ({lang.code})
                  </option>
                ))}
              </select>
            </div>

            <ArrowLeftRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-2">
              <label
                htmlFor="guest-lang-select"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                لغة الطرف الآخر ({GUEST_LANGUAGES.length} لغة):
              </label>
              <select
                id="guest-lang-select"
                value={guestLanguage.code}
                onChange={(e) => {
                  const found = GUEST_LANGUAGES.find((l) => l.code === e.target.value);
                  if (found) onSelectGuestLanguage(found);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {!GUEST_LANGUAGES.some((l) => l.code === guestLanguage.code) && (
                  <option value={guestLanguage.code}>
                    {guestLanguage.nameAr} ({guestLanguage.code})
                  </option>
                )}
                {GUEST_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nameAr} ({lang.code})
                  </option>
                ))}
              </select>

              {guestAutoDetected && guestLanguage.code !== 'en' && (
                <button
                  type="button"
                  onClick={onResetGuestToEnglish}
                  title="إعادة لغة الطرف الآخر إلى الإنجليزية"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة للإنجليزية</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Processing Speed & Offline Mode Switcher */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { id: 'turbo', label: 'فائق السرعة' },
                  { id: 'studio', label: 'صوت استوديو' },
                  { id: 'offline', label: 'بدون نت' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeEngineChoice(mode.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    engineChoice === mode.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {engineChoice === 'studio' && !isOfflineActive && (
              <select
                aria-label="اختيار نبرة الصوت"
                value={voiceName}
                onChange={(e) => onChangeVoice(e.target.value as VoicePreset)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {VOICE_PRESETS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.labelAr}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {[0.9, 1.0, 1.15].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangePlaybackRate(rate)}
                  className={`rounded-md px-2 py-1 text-xs font-medium font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                    playbackRate === rate
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleAutoSpeak}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                autoSpeak
                  ? 'border-teal-600/30 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{autoSpeak ? 'النطق مفعل' : 'النطق صامت'}</span>
            </button>
          </div>
        </div>

        {/* Hands-free Auto-VAD Banner Control & Quick Offline Phrasebook Toggle */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>المحادثة التلقائية المستمرة</span>
              {isAutoRecording && (
                <span className="font-mono-tabular text-xs font-medium text-teal-700 dark:text-teal-300">
                  {offlineAutoActive
                    ? isSpeaking
                      ? '· جاري نطق الترجمة...'
                      : `· يستمع الآن لـ ${
                          offlineAutoTurn === 'host'
                            ? hostLanguage.nameAr
                            : guestLanguage.nameAr
                        }`
                    : vadSpeechDetected
                      ? '· يتم التقاط الحديث الآن...'
                      : '· في انتظار حديث أي من الطرفين'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOfflineActive
                ? `تعمل المحادثة التلقائية محلياً بدون إنترنت بالتناوب بين ${hostLanguage.nameAr} و${guestLanguage.nameAr} مع نطق فوري والذاكرة المحلية.`
                : `معالجة أحادية سريعة: يتعرف النظام تلقائياً على المتحدث بين ${hostLanguage.nameAr} و${guestLanguage.nameAr} وأي لغة جديدة.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPhraseDeck((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Zap className="h-3.5 w-3.5 text-teal-600" />
              <span>{showPhraseDeck ? 'إخفاء العبارات الجاهزة' : 'عبارات فورية بدون نت'}</span>
            </button>

            {isSpeaking && (
              <button
                type="button"
                onClick={onStopPlayback}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>إيقاف الصوت</span>
              </button>
            )}

            {offlineAutoActive && (
              <button
                type="button"
                onClick={onSwitchOfflineAutoSpeaker}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 whitespace-nowrap shrink-0 dark:border-indigo-700/60 dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>تبديل المتحدث</span>
              </button>
            )}

            <button
              type="button"
              onClick={isAutoRecording ? onStopRecording : onToggleHandsFree}
              disabled={isProcessing && !isAutoRecording}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                isAutoRecording
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
              } disabled:opacity-50`}
            >
              {isAutoRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>إيقاف الوضع التلقائي</span>
                </>
              ) : (
                <>
                  <Radio className="h-4 w-4" />
                  <span>
                    {isOfflineActive ? 'تشغيل المحادثة التلقائية (بدون نت)' : 'تشغيل المحادثة التلقائية'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {isAutoRecording && (
          <div className="pt-1">
            <WaveformMeter
              levels={
                offlineAutoActive
                  ? levels.map((_, i) => (isSpeaking ? 0.14 : 0.28 + ((i * 7) % 5) * 0.11))
                  : levels
              }
              active={vadSpeechDetected || (offlineAutoActive && !isSpeaking)}
              accent={offlineAutoActive && offlineAutoTurn === 'guest' ? 'indigo' : 'slate'}
            />
          </div>
        )}

        {/* Instant Offline Phrasebook Deck */}
        {showPhraseDeck && (
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>اضغط أي عبارة لترجمتها ونطقها فوراً (تعمل بنسبة 100% بدون إنترنت):</span>
              <span className="font-mono-tabular">
                {hostLanguage.nameAr} ← {guestLanguage.nameAr}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {OFFLINE_PHRASEBOOK.map((phrase) => {
                const key = hostLanguage.code as keyof OfflinePhraseEntry;
                const displayText =
                  typeof phrase[key] === 'string' ? (phrase[key] as string) : phrase.ar;
                return (
                  <button
                    key={phrase.phraseKey}
                    type="button"
                    onClick={() => onSubmitText(displayText, 'host')}
                    className="flex flex-col items-start gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-right transition-colors hover:border-teal-600/40 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-teal-500/40"
                  >
                    <span className="text-[11px] font-medium text-teal-700 dark:text-teal-300">
                      {phrase.category}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {displayText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Dual-Speaker Stage */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Speaker A: Host */}
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>المتحدث الأول (أنت) · {hostLanguage.nameAr}</span>
              <span className="font-mono-tabular">
                {isHostRecording
                  ? activeRecording
                    ? `جارٍ التسجيل · ${formatDuration(elapsedMs)}`
                    : 'استماع محلي نشط...'
                  : `يُنطق بـ: ${guestLanguage.nameAr} (${guestLanguage.code})`}
              </span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              تحدث بـ{hostLanguage.nameAr} ليترجم وينطق بـ{guestLanguage.nameAr}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {guestAutoDetected
                ? `تم ضبط لغة الرد تلقائياً على ${guestLanguage.nameAr} بناءً على آخر حديث للطرف الآخر.`
                : `يتم الترجمة والنطق افتراضياً باللغة ${guestLanguage.nameAr} حتى يتحدث الطرف الآخر بلغة مختلفة.`}
            </p>
          </div>

          <div className="space-y-4">
            <WaveformMeter
              levels={activeRecording === 'host' ? levels : levels.map(() => 0.08)}
              active={isHostRecording}
              accent="teal"
            />

            <button
              type="button"
              onClick={() => (isHostRecording ? onStopRecording() : onStartManualRecording('host'))}
              disabled={isProcessing || isGuestRecording || isAutoRecording}
              className={`flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                isHostRecording
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isHostRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current shrink-0" />
                  <span>إيقاف وترجمة إلى {guestLanguage.nameAr}</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>اضغط للتحدث بـ{hostLanguage.nameAr}</span>
                </>
              )}
            </button>

            <form onSubmit={handleHostTextSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={hostDraft}
                onChange={(e) => setHostDraft(e.target.value)}
                dir={hostLanguage.dir}
                placeholder={`أو اكتب جملة بـ${hostLanguage.nameAr} هنا...`}
                disabled={isProcessing}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              <button
                type="submit"
                disabled={!hostDraft.trim() || isProcessing}
                aria-label="ترجمة النص"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-45 shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Speaker B: Guest */}
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>المتحدث الثاني (الطرف الآخر) · اكتشاف تلقائي</span>
              <span className="font-mono-tabular">
                {isGuestRecording
                  ? activeRecording
                    ? `جارٍ الاستماع · ${formatDuration(elapsedMs)}`
                    : 'استماع محلي نشط...'
                  : `اللغة النشطة: ${guestLanguage.nameAr} (${guestLanguage.code})`}
              </span>
            </div>

            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              يتحدث الطرف الآخر بأي لغة فتُكتشف وتُترجم لـ{hostLanguage.nameAr}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              لا حاجة لاختيار لغته مسبقاً؛ سيكتشف النظام لغته فور حديثه، يترجمها لك، ويحفظها للرد القادم.
            </p>
          </div>

          <div className="space-y-4">
            <WaveformMeter
              levels={activeRecording === 'guest' ? levels : levels.map(() => 0.08)}
              active={isGuestRecording}
              accent="indigo"
            />

            <button
              type="button"
              onClick={() => (isGuestRecording ? onStopRecording() : onStartManualRecording('guest'))}
              disabled={isProcessing || isHostRecording || isAutoRecording}
              className={`flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                isGuestRecording
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-indigo-700 text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isGuestRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current shrink-0" />
                  <span>إيقاف واكتشاف اللغة وترجمتها</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>اضغط ليتحدث الطرف الآخر (أي لغة)</span>
                </>
              )}
            </button>

            <form onSubmit={handleGuestTextSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={guestDraft}
                onChange={(e) => setGuestDraft(e.target.value)}
                dir="auto"
                placeholder="Or type in any language (French, Spanish, Turkish, Chinese...)..."
                disabled={isProcessing}
                className="font-latin min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              <button
                type="submit"
                disabled={!guestDraft.trim() || isProcessing}
                aria-label="اكتشاف اللغة والترجمة"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-45 shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
