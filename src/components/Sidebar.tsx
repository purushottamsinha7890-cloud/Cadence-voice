import type { User } from 'firebase/auth';
import {
  AudioLines,
  Bot,
  Code2,
  Gauge,
  History,
  Library,
  LogIn,
  MessageSquareText,
  X,
} from 'lucide-react';
import type { StudioView, UsageStatusPayload } from '../types/studio';
import { formatCountdown } from './UsageDashboardView';

interface SidebarProps {
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
  sessionCharsUsed: number;
  historyCount: number;
  totalVoicesCount: number;
  user: User | null;
  usage: UsageStatusPayload | null;
  nowMs: number;
  onSignIn: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: StudioView;
  label: string;
  icon: typeof AudioLines;
}> = [
  { id: 'tts', label: 'Text to Speech', icon: AudioLines },
  { id: 'dialogue', label: 'Dialogue Studio', icon: MessageSquareText },
  { id: 'agents', label: 'Voice Agents', icon: Bot },
  { id: 'voices', label: 'Voice Library', icon: Library },
  { id: 'history', label: 'History', icon: History },
  { id: 'usage', label: 'Daily Credits', icon: Gauge },
  { id: 'api', label: 'API & Docs', icon: Code2 },
];

export function Sidebar({
  activeView,
  onSelectView,
  sessionCharsUsed,
  historyCount,
  totalVoicesCount,
  user,
  usage,
  nowMs,
  onSignIn,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-zinc-50 dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 select-none">
      {/* Brand header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('tts');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 rounded-md"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            className="text-zinc-950 dark:text-zinc-50 shrink-0"
            aria-hidden="true"
          >
            <rect x="3" y="8" width="2.5" height="8" rx="1.25" fill="currentColor" />
            <rect x="8.25" y="4" width="2.5" height="16" rx="1.25" fill="currentColor" />
            <rect x="13.5" y="6" width="2.5" height="12" rx="1.25" fill="currentColor" />
            <rect x="18.75" y="9.5" width="2.5" height="5" rx="1.25" fill="currentColor" />
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0">
            Cadence
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Nav */}
      <div className="px-3 py-4 flex-1 overflow-y-auto">
        <div className="px-2.5 pb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Speech Synthesis
        </div>
        <nav className="space-y-1" aria-label="Studio navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                  isActive
                    ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'history' && historyCount > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive
                        ? 'text-zinc-300 dark:text-zinc-600'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {historyCount}
                  </span>
                )}
                {item.id === 'usage' && usage && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive
                        ? 'text-zinc-300 dark:text-zinc-600'
                        : usage.remainingCredits === 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {usage.remainingCredits}/{usage.dailyLimit}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Daily Credits & Unlimited Voices Readout */}
      <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0 space-y-3">
        {user && usage ? (
          <button
            type="button"
            onClick={() => {
              onSelectView('usage');
              onCloseMobile();
            }}
            className="w-full text-left space-y-1.5 group"
          >
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium text-zinc-800 dark:text-zinc-200 group-hover:underline">
                Daily Credits
              </span>
              <span
                className={`font-mono tabular-nums font-medium ${
                  usage.remainingCredits === 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {usage.remainingCredits}/{usage.dailyLimit} left
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  usage.remainingCredits === 0
                    ? 'bg-red-600 dark:bg-red-500'
                    : 'bg-zinc-950 dark:bg-zinc-100'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((usage.usedCredits / Math.max(1, usage.dailyLimit)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              Resets in {formatCountdown(usage.nextResetAtMs, nowMs)}
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onSignIn();
            }}
            className="w-full h-9 px-3 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign in for 15 daily credits</span>
          </button>
        )}

        <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-1">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Voices
            </span>
            <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              {totalVoicesCount} active
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            <span>{sessionCharsUsed.toLocaleString()} chars</span>
            <span>
              {historyCount} {historyCount === 1 ? 'clip' : 'clips'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 h-full">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full z-10 shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
