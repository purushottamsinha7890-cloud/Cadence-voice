import { useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { UsageEventRecord, UsageStatusPayload } from '../types/studio';

interface UsageDashboardViewProps {
  user: User | null;
  authLoading: boolean;
  usage: UsageStatusPayload | null;
  nowMs: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onChangeTimezone: (tz: string) => Promise<void>;
  onRefreshUsage: () => Promise<void>;
  onGoToStudio: () => void;
  isUpdatingTimezone: boolean;
  isRefreshingUsage: boolean;
  error: string | null;
  onClearError: () => void;
}

const COMMON_TIMEZONES = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

export function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function formatInTimezone(
  epochMs: number,
  timezone: string,
  includeDate = true
): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      ...(includeDate
        ? { month: 'short', day: 'numeric' }
        : {}),
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleString();
  }
}

function describeEventType(eventType: string): string {
  switch (eventType) {
    case 'tts':
      return 'Text to Speech';
    case 'dialogue':
      return 'Dialogue Studio';
    case 'agent':
      return 'Voice Agent';
    case 'api_tts':
      return 'REST API TTS';
    case 'polish':
      return 'Script Polish';
    case 'midnight_reset':
      return '12:00 AM Auto Reset';
    case 'credit_refund':
      return 'Credit Refunded';
    case 'allowance_init':
      return 'Daily Allowance Created';
    default:
      return 'Generation';
  }
}

function renderDeltaLabel(event: UsageEventRecord): string {
  if (event.eventType === 'midnight_reset') return '100% Reset';
  if (event.eventType === 'allowance_init') return `+${event.creditsDelta}`;
  if (event.creditsDelta > 0) return `+${event.creditsDelta}`;
  return String(event.creditsDelta);
}

export function UsageDashboardView({
  user,
  authLoading,
  usage,
  nowMs,
  onSignIn,
  onSignOut,
  onChangeTimezone,
  onRefreshUsage,
  onGoToStudio,
  isUpdatingTimezone,
  isRefreshingUsage,
  error,
  onClearError,
}: UsageDashboardViewProps) {
  const timezoneOptions = useMemo(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const set = new Set<string>(COMMON_TIMEZONES);
    if (detected) set.add(detected);
    if (usage?.timezone) set.add(usage.timezone);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [usage?.timezone]);

  if (authLoading) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center bg-white dark:bg-zinc-950 p-8">
        <div className="flex items-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Verifying account session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-zinc-950">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-6">
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <ShieldCheck className="w-4 h-4" />
                <span>Server-Enforced Daily Allowance</span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                Sign in to track your daily AI credits
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                Every registered user receives 15 daily AI speech generation credits that automatically restore to 100% every day at 12:00 AM in your configured timezone—even while offline.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Daily Allowance
                </div>
                <div className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-1 tabular-nums">
                  15 Credits
                </div>
              </div>
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Automatic Reset
                </div>
                <div className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-1">
                  12:00 AM
                </div>
              </div>
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Cross-Device Sync
                </div>
                <div className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-1">
                  Server-Backed
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              className="h-11 px-5 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors font-display text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Continue with Google</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const dailyLimit = usage?.dailyLimit ?? 15;
  const usedCredits = usage?.usedCredits ?? 0;
  const remainingCredits = usage?.remainingCredits ?? dailyLimit;
  const pctUsed =
    dailyLimit > 0 ? Math.min(100, Math.round((usedCredits / dailyLimit) * 100)) : 0;
  const isLimitReached = usage ? usage.remainingCredits <= 0 : false;
  const activeTimezone =
    usage?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const countdownText = usage
    ? formatCountdown(usage.nextResetAtMs, nowMs)
    : '--:--:--';
  const nextResetLabel = usage
    ? formatInTimezone(usage.nextResetAtMs, activeTimezone, true)
    : '12:00 AM';
  const lastResetLabel = usage
    ? formatInTimezone(usage.lastResetAtMs, activeTimezone, true)
    : '—';

  const barTone =
    pctUsed >= 100
      ? 'bg-red-600 dark:bg-red-500'
      : pctUsed >= 80
        ? 'bg-amber-600 dark:bg-amber-500'
        : 'bg-zinc-950 dark:bg-zinc-100';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-zinc-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              Daily Usage & Reset Dashboard
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 truncate">
              Signed in as {user.displayName || user.email} ({user.email})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshUsage}
              disabled={isRefreshingUsage}
              className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshingUsage ? 'animate-spin' : ''}`}
              />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={onGoToStudio}
              className="h-9 px-3.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onClearError}
              className="text-xs font-medium underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Limit Reached Notice */}
        {isLimitReached && (
          <div
            role="status"
            className="p-4 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-display text-sm font-semibold">
                  Daily AI Generation Limit Reached ({dailyLimit}/{dailyLimit} credits used)
                </div>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  New AI generations are temporarily paused. Your full {dailyLimit} daily credits will be restored automatically at 12:00 AM ({activeTimezone}) without refreshing or manually claiming.
                </p>
              </div>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <div className="text-[11px] uppercase tracking-wider text-amber-800 dark:text-amber-300 font-medium">
                Auto-Restore In
              </div>
              <div className="font-mono text-lg font-bold tabular-nums">
                {countdownText}
              </div>
            </div>
          </div>
        )}

        {/* 4 Live Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Daily Total Credits
            </div>
            <div className="font-display text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-2 tabular-nums">
              {dailyLimit}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
              100% restored daily at 12:00 AM
            </div>
          </div>

          <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Used Credits
            </div>
            <div className="font-display text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-2 tabular-nums">
              {usedCredits}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 font-mono tabular-nums">
              Cycle: {usage?.dateKey || '—'}
            </div>
          </div>

          <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Remaining Credits
            </div>
            <div
              className={`font-display text-3xl font-bold tracking-tight mt-2 tabular-nums ${
                isLimitReached
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-950 dark:text-zinc-50'
              }`}
            >
              {remainingCredits}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
              {isLimitReached
                ? 'Paused until midnight reset'
                : 'Ready for TTS, Dialogue & Agents'}
            </div>
          </div>

          <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>Next Reset Countdown</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="font-mono text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-2 tabular-nums">
              {countdownText}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 truncate">
              {nextResetLabel}
            </div>
          </div>
        </div>

        {/* Daily Usage Progress Bar & Timezone Config */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-7 p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Daily Usage Progress
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Automatically resets to 0 used ({dailyLimit} remaining) at 12:00 AM, even while offline.
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums shrink-0">
                {pctUsed}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={dailyLimit}
              aria-valuenow={usedCredits}
              aria-label="Daily AI credits used"
              className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden border border-zinc-200/70 dark:border-zinc-800"
            >
              <div
                className={`h-full transition-all duration-300 ${barTone}`}
                style={{ width: `${pctUsed}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
              <span>
                {usedCredits} / {dailyLimit} credits consumed
              </span>
              <span>Last reset: {lastResetLabel}</span>
            </div>
          </section>

          <section className="lg:col-span-5 p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-zinc-600 dark:text-zinc-300 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Reset Timezone
              </h2>
            </div>

            <label htmlFor="usage-timezone-select" className="sr-only">
              Configured timezone for 12:00 AM automatic reset
            </label>
            <select
              id="usage-timezone-select"
              value={activeTimezone}
              disabled={isUpdatingTimezone}
              onChange={(e) => onChangeTimezone(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100 disabled:opacity-50"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Your daily reset triggers at 12:00 AM in{' '}
              <span className="font-mono text-zinc-800 dark:text-zinc-200">
                {activeTimezone}
              </span>
              . Changing timezones updates your next midnight boundary without clearing today&apos;s used credits.
            </p>
          </section>
        </div>

        {/* Recent Usage & Reset Ledger */}
        <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Usage & Automatic Reset Log
              </h2>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              Server-verified ledger
            </span>
          </div>

          {!usage || usage.recentEvents.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No credit events recorded yet for this account.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {usage.recentEvents.map((ev) => {
                const isReset = ev.eventType === 'midnight_reset';
                const isCreditBack = ev.creditsDelta > 0;
                return (
                  <div
                    key={ev.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-semibold text-zinc-950 dark:text-zinc-50">
                          {describeEventType(ev.eventType)}
                        </span>
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            isReset || isCreditBack
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {renderDeltaLabel(ev)}
                        </span>
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400 truncate">
                        {ev.detail}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-zinc-500 dark:text-zinc-400 font-mono tabular-nums shrink-0">
                      <span>{ev.remainingAfter} left</span>
                      <span>
                        {formatInTimezone(ev.createdAtMs, activeTimezone, true)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
