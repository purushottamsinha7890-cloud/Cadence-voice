import type { User } from 'firebase/auth';
import { Gauge, LogIn, LogOut, Menu, Moon, Sun } from 'lucide-react';
import type { StudioView, UsageStatusPayload } from '../types/studio';
import { formatCountdown } from './UsageDashboardView';

interface TopBarProps {
  activeView: StudioView;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  onNavigateApi: () => void;
  onNavigateUsage: () => void;
  user: User | null;
  usage: UsageStatusPayload | null;
  nowMs: number;
  onSignIn: () => void;
  onSignOut: () => void;
}

const BREADCRUMBS: Record<StudioView, { group: string; page: string }> = {
  tts: { group: 'Speech Synthesis', page: 'Text to Speech' },
  dialogue: { group: 'Speech Synthesis', page: 'Dialogue Studio' },
  agents: { group: 'Conversational AI', page: 'Voice Agents' },
  voices: { group: 'Voices', page: 'Voice Library' },
  history: { group: 'Workspace', page: 'Generation History' },
  usage: { group: 'Account', page: 'Daily Credits & Limits' },
  api: { group: 'Developers', page: 'REST API Reference' },
};

export function TopBar({
  activeView,
  isDark,
  onToggleTheme,
  onOpenMobileNav,
  onNavigateApi,
  onNavigateUsage,
  user,
  usage,
  nowMs,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  const crumb = BREADCRUMBS[activeView];

  return (
    <header className="h-14 px-4 sm:px-6 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap hidden sm:inline">
            {crumb.group}
          </span>
          <span className="text-zinc-300 dark:text-zinc-700 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-zinc-950 dark:text-zinc-50 truncate">
            {crumb.page}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {user && usage ? (
          <button
            type="button"
            onClick={onNavigateUsage}
            title="View Daily Usage & Automatic Reset Dashboard"
            className={`h-9 px-3 rounded-lg border transition-colors flex items-center gap-2 text-xs font-mono tabular-nums whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
              usage.remainingCredits === 0
                ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>
              {usage.remainingCredits}/{usage.dailyLimit}
            </span>
            <span className="text-zinc-400 dark:text-zinc-500 hidden md:inline">
              · {formatCountdown(usage.nextResetAtMs, nowMs)}
            </span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light studio theme' : 'Switch to dark studio theme'}
          className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100"
        >
          {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
        </button>

        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`Signed in as ${user.email || 'user'}`}
            className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="h-9 px-3.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}

        {activeView !== 'api' && user && (
          <button
            type="button"
            onClick={onNavigateApi}
            className="hidden sm:inline-flex h-9 px-3.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-xs font-medium items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100"
          >
            API Reference
          </button>
        )}
      </div>
    </header>
  );
}
