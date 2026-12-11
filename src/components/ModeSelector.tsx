import { motion } from 'motion/react';
import { ArrowLeft, Compass, Languages, MapPin, Mic, Sparkles, WifiOff } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface ModeSelectorProps {
  onSelectMode: (mode: 'translator' | 'map') => void;
  isOnline: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function ModeSelector({
  onSelectMode,
  isOnline,
  darkMode,
  onToggleDarkMode,
}: ModeSelectorProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-65px)] max-w-6xl flex-col justify-center px-4 py-10 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
            منصة ترجمان الذكية · تعمل بالإنترنت وبدونه
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100 [text-wrap:balance]">
            اختر المساحة المخصصة التي تريد فتحها
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
            انتقل مباشرة إلى منصة الترجمة الصوتية الفورية متعددة اللغات أو إلى خريطة مصر
            التفاعلية مع مرشد المواصلات ومواقف المشاريع وأسعار الأجرة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
          </button>
        </div>
      </motion.div>

      {!isOnline && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-100">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>أنت الآن بدون اتصال بالإنترنت — كلا القسمين (الترجمة المحلية وخريطة مصر) يعملان فوراً.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
        {/* Choice 1: Dedicated Translator Experience */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          transition={{ duration: 0.16 }}
          onClick={() => onSelectMode('translator')}
          className="group flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 text-right transition-colors hover:border-teal-600/70 hover:shadow-lg sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                <Languages className="h-6 w-6" />
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                ٣٤ لغة · صوت فوري · يعمل بدون نت
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                المترجم الصوتي الفوري
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                تحدث بالعربية ليترجمها وينطقها بالإنجليزية أو أي لغة أخرى، وعندما يتحدث الطرف
                الآخر يكتشف لغته تلقائياً ويترجمها للعربية ويحفظ لغته لردودك القادمة.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Mic className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>محادثة ثنائية الاتجاه + قاموس محلي</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-teal-800 whitespace-nowrap dark:bg-teal-600">
              <span>فتح المترجم</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </span>
          </div>
        </motion.button>

        {/* Choice 2: Dedicated Enhanced Egypt Map Experience */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          transition={{ duration: 0.16 }}
          onClick={() => onSelectMode('map')}
          className="group flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 text-right transition-colors hover:border-indigo-600/70 hover:shadow-lg sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                <Compass className="h-6 w-6" />
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                خريطة شوارع وقمر صناعي · شات مواصلات ذكي
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                خريطة مصر الذكية ودليل المواصلات
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                خريطة تفاعلية كاملة لشوارع مصر مع وضع القمر الصناعي وتحديد الموقع، ومساعد شات
                مضيء يخبرك بأقرب موقف مشاريع وماذا تركب وسعر الأجرة التقديري.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>دليل المشاريع والأجرة + يعمل بدون نت</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-indigo-800 whitespace-nowrap dark:bg-indigo-600">
              <span>فتح خريطة مصر</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </span>
          </div>
        </motion.button>
      </div>
    </main>
  );
}
