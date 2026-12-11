export type AppViewMode = 'home' | 'translator' | 'map';

interface TopBarProps {
  activeView: AppViewMode;
  onSelectView: (view: AppViewMode) => void;
  onNewSession: () => void;
  hasTurns: boolean;
}

export function TopBar({
  activeView,
  onSelectView,
  onNewSession,
  hasTurns,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectView('home')}
          className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
        >
          ترجمان
        </button>

        <nav className="flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => onSelectView('home')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'home'
                ? 'font-semibold text-slate-900 underline underline-offset-8 dark:text-white'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            الرئيسية
          </button>
          <button
            type="button"
            onClick={() => onSelectView('translator')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'translator'
                ? 'font-semibold text-teal-700 underline underline-offset-8 dark:text-teal-300'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            الترجمة الفورية
          </button>
          <button
            type="button"
            onClick={() => onSelectView('map')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'map'
                ? 'font-semibold text-indigo-700 underline underline-offset-8 dark:text-indigo-300'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            خريطة مصر
          </button>
        </nav>

        <div className="hidden sm:flex items-center shrink-0">
          {activeView === 'translator' ? (
            <button
              type="button"
              onClick={onNewSession}
              disabled={!hasTurns}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              جلسة جديدة
            </button>
          ) : activeView === 'map' ? (
            <button
              type="button"
              onClick={() => onSelectView('translator')}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              المترجم الفوري
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectView('translator')}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              ابدأ الترجمة
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
