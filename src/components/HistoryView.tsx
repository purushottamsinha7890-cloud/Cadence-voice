import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import type { GeneratedAudioItem } from '../types/studio';

interface HistoryViewProps {
  items: GeneratedAudioItem[];
  activeTrackId?: string;
  onPlayItem: (item: GeneratedAudioItem) => void;
  onLoadIntoEditor: (item: GeneratedAudioItem) => void;
  onDeleteItem: (id: string) => void;
  onGoToStudio: () => void;
}

function formatDateLabel(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function HistoryView({
  items,
  activeTrackId,
  onPlayItem,
  onLoadIntoEditor,
  onDeleteItem,
  onGoToStudio,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        item.voiceName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleDownload = (item: GeneratedAudioItem) => {
    if (!item.audioBase64) return;
    const link = document.createElement('a');
    link.href = `data:${item.mimeType || 'audio/wav'};base64,${item.audioBase64}`;
    link.download = `cadence-${item.voiceName.toLowerCase()}-${item.id.slice(0, 6)}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-zinc-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              Generation History
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Replay synthesized takes, inspect settings, or export 24 kHz WAV masters.
            </p>
          </div>

          {items.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search scripts or voices..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
              />
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <div className="py-16 px-6 text-center rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800">
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              No synthesized audio yet
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-md mx-auto">
              Generate your first speech clip in Text to Speech or Dialogue Studio and it will appear here for instant replay and WAV export.
            </p>
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-5 h-10 px-4 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              Open Text to Speech
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No history entries match "{search}".
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4 w-12">Play</th>
                    <th className="py-3 px-4">Voice & Script</th>
                    <th className="py-3 px-4 hidden md:table-cell">Model</th>
                    <th className="py-3 px-4 text-right tabular-nums">Chars</th>
                    <th className="py-3 px-4 text-right tabular-nums">Duration</th>
                    <th className="py-3 px-4 text-right hidden sm:table-cell tabular-nums">Time</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                  {filtered.map((item) => {
                    const isCurrent = item.id === activeTrackId;
                    const modeLabel =
                      item.mode === 'dialogue'
                        ? 'Dialogue'
                        : item.mode === 'agent'
                          ? 'Voice Agent'
                          : 'Single';
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isCurrent
                            ? 'bg-zinc-50 dark:bg-zinc-900/70'
                            : 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onPlayItem(item)}
                            disabled={!item.audioBase64}
                            aria-label={`Play ${item.title}`}
                            className="w-8 h-8 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-950 hover:text-white dark:hover:bg-zinc-100 dark:hover:text-zinc-950 transition-colors flex items-center justify-center disabled:opacity-35"
                          >
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </button>
                        </td>

                        <td className="py-3 px-4 max-w-md">
                          <div className="font-medium text-zinc-950 dark:text-zinc-50 truncate">
                            {item.voiceName}
                            {item.secondaryVoiceName ? ` & ${item.secondaryVoiceName}` : ''}
                            <span className="text-zinc-400 font-normal"> · {modeLabel}</span>
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {item.text}
                          </div>
                        </td>

                        <td className="py-3 px-4 hidden md:table-cell text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {item.model === 'gemini-3.8-flash-tts' ? 'Flash Expressive' : 'Flash Lite'}
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {item.characterCount.toLocaleString()}
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {item.durationSeconds.toFixed(1)}s
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 hidden sm:table-cell whitespace-nowrap">
                          {formatDateLabel(item.createdAt)}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {item.mode === 'single' && (
                              <button
                                type="button"
                                onClick={() => onLoadIntoEditor(item)}
                                title="Load script into editor"
                                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <ArrowUpRight className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownload(item)}
                              disabled={!item.audioBase64}
                              title="Download WAV"
                              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-35"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              title="Delete entry"
                              className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
