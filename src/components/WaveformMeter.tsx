interface WaveformMeterProps {
  levels: number[];
  active: boolean;
  accent: 'teal' | 'indigo' | 'slate';
}

export function WaveformMeter({ levels, active, accent }: WaveformMeterProps) {
  const barColor =
    accent === 'teal'
      ? active
        ? 'bg-teal-600 dark:bg-teal-400'
        : 'bg-slate-300 dark:bg-slate-700'
      : accent === 'indigo'
        ? active
          ? 'bg-indigo-600 dark:bg-indigo-400'
          : 'bg-slate-300 dark:bg-slate-700'
        : active
          ? 'bg-slate-800 dark:bg-slate-200'
          : 'bg-slate-300 dark:bg-slate-700';

  return (
    <div
      className="flex h-10 w-full items-center justify-center gap-1 overflow-hidden px-2"
      aria-hidden="true"
    >
      {levels.map((level, idx) => {
        const scale = active ? Math.max(0.14, level) : 0.14;
        return (
          <span
            key={idx}
            className={`h-full w-1 rounded-full transition-transform duration-75 ${barColor}`}
            style={{
              transform: `scaleY(${scale})`,
            }}
          />
        );
      })}
    </div>
  );
}
