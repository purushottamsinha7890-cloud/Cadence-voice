import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Play,
} from 'lucide-react';
import {
  ACCENT_OPTIONS,
  EMOTION_OPTIONS,
  LANGUAGE_OPTIONS,
  STUDIO_MODELS,
} from '../data/voices';
import type {
  GeneratedAudioItem,
  StudioVoice,
  TtsModelId,
  UsageStatusPayload,
} from '../types/studio';

interface ApiDocsViewProps {
  voices: StudioVoice[];
  onReceiveAudio: (item: GeneratedAudioItem) => void;
  isSignedIn: boolean;
  isLimitReached: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onUsageUpdate: (usage: UsageStatusPayload) => void;
  onPromptSignIn: () => void;
}

type CodeLang = 'curl' | 'typescript' | 'python';

export function ApiDocsView({
  voices,
  onReceiveAudio,
  isSignedIn,
  isLimitReached,
  getAuthHeaders,
  onUsageUpdate,
  onPromptSignIn,
}: ApiDocsViewProps) {
  const [voiceId, setVoiceId] = useState('roger');
  const [modelId, setModelId] = useState<TtsModelId>('gemini-3.8-flash-tts');
  const [language, setLanguage] = useState('Auto-detect');
  const [text, setText] = useState(
    'Hey, this is Roger speaking through the Cadence REST API. Everything is calibrated in 24 kilohertz studio WAV.'
  );
  const [accent, setAccent] = useState('Voice Default');
  const [emotion, setEmotion] = useState('Laid-Back & Casual');
  const [style, setStyle] = useState('Laid-back, casual, resonant');
  const [stability, setStability] = useState(55);
  const [similarity, setSimilarity] = useState(75);
  const [speed, setSpeed] = useState(1.0);
  const [expressiveness, setExpressiveness] = useState(55);

  const [lang, setLang] = useState<CodeLang>('curl');
  const [copied, setCopied] = useState(false);

  const [isTesting, setIsTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [lastResponseMeta, setLastResponseMeta] = useState<{
    status: number;
    latencyMs: number;
    bytes: number;
    durationSeconds: number;
  } | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url';

  const endpointUrl = `${origin}/api/v1/text-to-speech/${voiceId}`;

  const codeSnippet = useMemo(() => {
    const payload = JSON.stringify(
      {
        text,
        model_id: modelId,
        voice_settings: {
          style,
          language,
          accent,
          emotion,
          stability,
          similarity_boost: similarity,
          speed,
          expressiveness,
        },
      },
      null,
      2
    );

    if (lang === 'curl') {
      return `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_ID_TOKEN" \\
  -d '${payload.replace(/'/g, "\\'")}' \\
  --output speech.wav`;
    }

    if (lang === 'typescript') {
      return `const response = await fetch("${endpointUrl}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer YOUR_ID_TOKEN",
  },
  body: JSON.stringify(${payload}),
});

if (!response.ok) {
  throw new Error(await response.text());
}

const audioBuffer = await response.arrayBuffer();
// Save or play audio/wav buffer directly`;
    }

    return `import requests

url = "${endpointUrl}"
headers = {"Authorization": "Bearer YOUR_ID_TOKEN"}
payload = ${payload}

res = requests.post(url, json=payload, headers=headers)
res.raise_for_status()

with open("speech.wav", "wb") as f:
    f.write(res.content)`;
  }, [endpointUrl, text, modelId, style, language, accent, emotion, stability, similarity, speed, expressiveness, lang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleRunLiveTest = async () => {
    if (!text.trim() || isTesting) return;
    if (!isSignedIn) {
      onPromptSignIn();
      return;
    }
    if (isLimitReached) {
      setTestError('Daily AI credit limit reached. Credits reset automatically at 12:00 AM.');
      return;
    }
    setIsTesting(true);
    setTestError(null);
    const t0 = performance.now();

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/v1/text-to-speech/${voiceId}?format=json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: {
            style,
            language,
            accent,
            emotion,
            stability,
            similarity_boost: similarity,
            speed,
            expressiveness,
          },
        }),
      });
      const latencyMs = Math.round(performance.now() - t0);
      const data = await res.json();
      if (data.usage) {
        onUsageUpdate(data.usage as UsageStatusPayload);
      }
      if (!res.ok) {
        throw new Error(
          data?.detail?.message || data?.error || `HTTP ${res.status}`
        );
      }

      const audioBase64 = data.audio_base64 as string;
      const byteLength = Math.round((audioBase64.length * 3) / 4);
      setLastResponseMeta({
        status: res.status,
        latencyMs,
        bytes: byteLength,
        durationSeconds: data.duration_seconds,
      });

      const voiceObj = voices.find((v) => v.id === voiceId);
      onReceiveAudio({
        id: `api-${Date.now()}`,
        mode: 'single',
        title: `API Test · ${voiceObj?.name || voiceId}`,
        text,
        voiceId,
        voiceName: voiceObj?.name || voiceId,
        model: modelId,
        style,
        characterCount: text.length,
        durationSeconds: data.duration_seconds || 0,
        createdAt: new Date().toISOString(),
        audioBase64,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      setTestError(
        err instanceof Error ? err.message : 'REST API request failed.'
      );
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-zinc-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="pb-6 border-b border-zinc-200 dark:border-zinc-800">
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Text-to-Speech REST API
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl">
            Synthesize speech programmatically in English, Hindi, and multilingual voices via a Cadence HTTP endpoint returning{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900">
              audio/wav
            </code>{' '}
            or base64 JSON payloads.
          </p>
        </div>

        {/* Endpoint Summary */}
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100 px-2 py-1 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0">
              POST
            </span>
            <code className="font-mono text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 truncate">
              /api/v1/text-to-speech/:voiceId
            </code>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Returns 24 kHz mono 16-bit WAV
          </span>
        </div>

        {/* Interactive Request Builder + Code Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Request Parameters */}
          <div className="lg:col-span-5 space-y-4 p-5 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Interactive Request Builder
            </h2>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                voiceId path parameter
              </label>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} — {v.name} ({v.toneSummary}){v.isCustom ? ' · Custom' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  model_id
                </label>
                <select
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value as TtsModelId)}
                  className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                >
                  {STUDIO_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  accent
                </label>
                <select
                  value={accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                >
                  {ACCENT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  emotion
                </label>
                <select
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                >
                  {EMOTION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                voice_settings.style
              </label>
              <input
                type="text"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span>stability</span>
                  <span className="font-mono tabular-nums">{stability}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={stability}
                  onChange={(e) => setStability(Number(e.target.value))}
                  className="w-full studio-slider bg-zinc-200 dark:bg-zinc-800"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span>similarity</span>
                  <span className="font-mono tabular-nums">{similarity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={similarity}
                  onChange={(e) => setSimilarity(Number(e.target.value))}
                  className="w-full studio-slider bg-zinc-200 dark:bg-zinc-800"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span>speed</span>
                  <span className="font-mono tabular-nums">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full studio-slider bg-zinc-200 dark:bg-zinc-800"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span>expressiveness</span>
                  <span className="font-mono tabular-nums">{expressiveness}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={expressiveness}
                  onChange={(e) => setExpressiveness(Number(e.target.value))}
                  className="w-full studio-slider bg-zinc-200 dark:bg-zinc-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                text
              </label>
              <textarea
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs leading-relaxed text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100 resize-y"
              />
            </div>

            {testError && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{testError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunLiveTest}
              disabled={isTesting || (isSignedIn && isLimitReached) || !text.trim()}
              className="w-full h-10 px-4 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-45 transition-colors font-display text-xs font-semibold flex items-center justify-center gap-2"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Calling Endpoint...</span>
                </>
              ) : !isSignedIn ? (
                <span>Sign In to Send Test Request</span>
              ) : isLimitReached ? (
                <span>Daily Limit Reached</span>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Send Test Request</span>
                </>
              )}
            </button>

            {lastResponseMeta && (
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                <span>HTTP {lastResponseMeta.status} OK</span>
                <span>{lastResponseMeta.latencyMs} ms</span>
                <span>{Math.round(lastResponseMeta.bytes / 1024)} KB</span>
              </div>
            )}
          </div>

          {/* Code Snippet Panel */}
          <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-950 text-zinc-100">
            <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                {(['curl', 'typescript', 'python'] as CodeLang[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setLang(item)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      lang === item
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item === 'curl' ? 'cURL' : item === 'typescript' ? 'TypeScript' : 'Python'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="h-7 px-2.5 rounded-md border border-zinc-700 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto text-zinc-200">
              <code>{codeSnippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
