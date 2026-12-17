import { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatSystemDateTime } from '../utils/dateTimeLogic';

export interface DateDuJourProps {
  variant?: 'prof' | 'hero';
  className?: string;
  dataTestId?: string;
}

export default function DateDuJour({
  variant = 'prof',
  className = '',
  dataTestId,
}: DateDuJourProps) {
  const { lang } = useLanguage();
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const syncDelay = Math.max(50, 1000 - (Date.now() % 1000));
    const syncTimeout = setTimeout(() => {
      setNow(new Date());
      intervalId = setInterval(() => {
        setNow(new Date());
      }, 1000);
    }, syncDelay);

    return () => {
      clearTimeout(syncTimeout);
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, []);

  const { formattedDate, formattedTime } = formatSystemDateTime(now, lang);

  if (variant === 'hero') {
    return (
      <div
        data-testid={dataTestId}
        className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 px-3.5 py-2 text-white shadow-2xs ${className}`}
      >
        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold">
          <Calendar className="w-4 h-4 text-white/90 shrink-0" aria-hidden="true" />
          <span>{formattedDate}</span>
        </span>
        <span aria-hidden="true" className="text-white/50 hidden sm:inline">
          ·
        </span>
        <span
          dir="ltr"
          data-testid={dataTestId ? `${dataTestId}-time` : undefined}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold tabular-nums bg-white/15 px-2.5 py-0.5 rounded-xl border border-white/20"
        >
          <Clock className="w-3.5 h-3.5 text-white/90 shrink-0" aria-hidden="true" />
          <time dateTime={now.toISOString()}>{formattedTime}</time>
        </span>
      </div>
    );
  }

  return (
    <div
      data-testid={dataTestId}
      className={`bg-white rounded-2xl shadow-sm p-4 flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
          <Calendar className="w-5 h-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-lg font-semibold text-slate-800">{formattedDate}</p>
          <p className="text-sm text-slate-500">
            C&apos;est aujourd&apos;hui ! Bonne journée d&apos;école ☀️
          </p>
        </div>
      </div>

      <div
        dir="ltr"
        data-testid={dataTestId ? `${dataTestId}-time` : undefined}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 text-sm font-extrabold tabular-nums"
      >
        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
        <time dateTime={now.toISOString()}>{formattedTime}</time>
      </div>
    </div>
  );
}
