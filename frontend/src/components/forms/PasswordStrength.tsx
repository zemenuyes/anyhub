'use client';

import { PASSWORD_STRENGTH_RULES as RULES } from '@/lib/validations/auth';

interface PasswordStrengthProps {
  password: string;
  phone?: string;
  className?: string;
}

export default function PasswordStrength({
  password,
  phone,
  className = '',
}: PasswordStrengthProps) {
  if (!password) return null;

  const passed = RULES.filter(r => r.test(password, phone)).length;
  const total = RULES.length;
  const pct = (passed / total) * 100;

  const strengthColor =
    pct <= 20
      ? 'bg-red-500'
      : pct <= 40
      ? 'bg-orange-500'
      : pct <= 80
      ? 'bg-yellow-500'
      : 'bg-emerald-500';

  const strengthLabel =
    pct <= 20
      ? 'Weak'
      : pct <= 40
      ? 'Fair'
      : pct <= 80
      ? 'Good'
      : 'Compliant';

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-zinc-200 dark:bg-white/10 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${strengthColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span
          className={`text-[10px] font-black uppercase tracking-wider ${
            pct <= 20
              ? 'text-red-500'
              : pct <= 40
              ? 'text-orange-500'
              : pct <= 80
              ? 'text-yellow-500'
              : 'text-emerald-500'
          }`}
        >
          {strengthLabel} ({passed}/{total})
        </span>
      </div>

      {/* Rules checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
        {RULES.map(rule => {
          const ok = rule.test(password, phone);
          return (
            <div key={rule.id} className="flex items-center gap-1.5">
              <div
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  ok ? 'bg-emerald-500 text-white' : 'bg-zinc-200 dark:bg-white/10 text-zinc-400 dark:text-white/30'
                }`}
              >
                {ok ? (
                  <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                    <path
                      d="M1.5 4L3 5.5L6.5 2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-white/30" />
                )}
              </div>
              <span
                className={`text-[10px] leading-tight ${
                  ok
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-zinc-500 dark:text-white/40'
                }`}
              >
                {rule.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
