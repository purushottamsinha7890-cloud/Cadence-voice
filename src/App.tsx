import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { ApiDocsView } from './components/ApiDocsView';
import { CustomVoiceModal } from './components/CustomVoiceModal';
import { DialogueStudioView } from './components/DialogueStudioView';
import { HistoryView } from './components/HistoryView';
import { Sidebar } from './components/Sidebar';
import { TextToSpeechView } from './components/TextToSpeechView';
import { TopBar } from './components/TopBar';
import { UsageDashboardView } from './components/UsageDashboardView';
import { VoiceAgentsView } from './components/VoiceAgentsView';
import { VoiceLibraryView } from './components/VoiceLibraryView';
import { VoicePickerModal } from './components/VoicePickerModal';
import { SCRIPT_STARTERS, STUDIO_VOICES } from './data/voices';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  subscribeToUserProfile,
  syncUserToFirestore,
} from './firebase';
import type {
  DialogueLine,
  DialogueSpeakerConfig,
  GeneratedAudioItem,
  StudioView,
  StudioVoice,
  TtsGenerationSettings,
  UsageStatusPayload,
} from './types/studio';

const HISTORY_STORAGE_KEY = 'cadence_studio_history_v1';
const THEME_STORAGE_KEY = 'cadence_studio_theme_v1';
const CUSTOM_VOICES_STORAGE_KEY = 'cadence_custom_voices_v1';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [isDark]);

  // Firebase Auth + Daily Usage state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [usage, setUsage] = useState<UsageStatusPayload | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [isRefreshingUsage, setIsRefreshingUsage] = useState(false);
  const [isUpdatingTimezone, setIsUpdatingTimezone] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const midnightTriggerRef = useRef<number>(0);

  const [activeView, setActiveView] = useState<StudioView>('tts');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [customVoiceModalOpen, setCustomVoiceModalOpen] = useState(false);

  // Unlimited user-created custom AI voices persisted in localStorage
  const [customVoices, setCustomVoices] = useState<StudioVoice[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_VOICES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StudioVoice[]) : [];
    } catch {
      return [];
    }
  });

  const allVoices = useMemo<StudioVoice[]>(
    () => [...customVoices, ...STUDIO_VOICES],
    [customVoices]
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOM_VOICES_STORAGE_KEY,
        JSON.stringify(customVoices)
      );
    } catch {
      // Ignore storage failures
    }
  }, [customVoices]);

  // Register any stored custom voices with the backend on mount
  useEffect(() => {
    for (const v of customVoices) {
      fetch('/api/voices/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: v.id,
          name: v.name,
          geminiVoice: v.geminiVoice,
          defaultStyle: v.defaultStyle,
          accent: v.accent,
          category: v.category,
        }),
      }).catch(() => {
        // Best-effort sync
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const activeUser = auth.currentUser;
    if (!activeUser) {
      return {};
    }
    const token = await activeUser.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  const applyUsageUpdate = useCallback(
    (nextUsage: UsageStatusPayload, activeUser?: User | null) => {
      setUsage(nextUsage);
      const userObj = activeUser ?? auth.currentUser;
      if (userObj) {
        syncUserToFirestore(userObj, nextUsage).catch((err) => {
          console.error('Firestore usage sync warning:', err);
        });
      }
    },
    []
  );

  const refreshUsage = useCallback(
    async (activeUserOverride?: User | null) => {
      const activeUser = activeUserOverride ?? auth.currentUser;
      if (!activeUser) return;
      setIsRefreshingUsage(true);
      try {
        const token = await activeUser.getIdToken();
        const detectedTz =
          Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const res = await fetch(
          `/api/usage?tz=${encodeURIComponent(detectedTz)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to sync daily usage.');
        }
        if (data.usage) {
          setUsageError(null);
          applyUsageUpdate(data.usage as UsageStatusPayload, activeUser);
        }
      } catch (err) {
        setUsageError(
          err instanceof Error ? err.message : 'Unable to sync daily credits.'
        );
      } finally {
        setIsRefreshingUsage(false);
      }
    },
    [applyUsageUpdate]
  );

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);

      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }

      if (user) {
        void refreshUsage(user);
        unsubscribeProfile = subscribeToUserProfile(
          user.uid,
          () => {
            // Live Firestore listener attached for authenticated profile state
          },
          (err) => {
            console.error('Profile listener error:', err);
          }
        );
      } else {
        setUsage(null);
        setUsageError(null);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [refreshUsage]);

  // Live 1-second countdown tick + automatic 12:00 AM reset sync without page reload
  useEffect(() => {
    if (!firebaseUser) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [firebaseUser]);

  useEffect(() => {
    if (!firebaseUser || !usage) return;
    if (
      nowMs >= usage.nextResetAtMs &&
      midnightTriggerRef.current !== usage.nextResetAtMs
    ) {
      midnightTriggerRef.current = usage.nextResetAtMs;
      void refreshUsage(firebaseUser);
    }
  }, [firebaseUser, usage, nowMs, refreshUsage]);

  // Re-sync usage when returning to the browser tab or window gains focus
  useEffect(() => {
    if (!firebaseUser) return;
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
        void refreshUsage(firebaseUser);
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [firebaseUser, refreshUsage]);

  const handleSignIn = async () => {
    setUsageError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setUsageError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    setUsageError(null);
    await signOutUser();
  };

  const handleChangeTimezone = async (timezone: string) => {
    if (!firebaseUser) return;
    setIsUpdatingTimezone(true);
    setUsageError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/usage/timezone', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ timezone }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update timezone.');
      }
      if (data.usage) {
        applyUsageUpdate(data.usage as UsageStatusPayload);
      }
    } catch (err) {
      setUsageError(
        err instanceof Error ? err.message : 'Failed to update timezone.'
      );
    } finally {
      setIsUpdatingTimezone(false);
    }
  };

  const isLimitReached = Boolean(firebaseUser && usage && usage.remainingCredits <= 0);

  // Single-speaker TTS state (defaulting to Roger - Laid-Back, Casual, Resonant)
  const [ttsText, setTtsText] = useState<string>(SCRIPT_STARTERS[0].text);
  const [ttsSettings, setTtsSettings] = useState<TtsGenerationSettings>({
    voiceId: STUDIO_VOICES[0].id,
    model: 'gemini-3.8-flash-tts',
    language: 'Auto-detect',
    accent: 'Voice Default',
    emotion: 'Laid-Back & Casual',
    style: STUDIO_VOICES[0].defaultStyle,
    pace: 1.0,
    stability: 55,
    similarity: 75,
    expressiveness: 55,
  });
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  // Dual-speaker Dialogue state
  const [speakerA, setSpeakerA] = useState<DialogueSpeakerConfig>({
    label: 'Roger',
    voiceId: 'roger',
    language: 'English',
    accent: 'American',
    emotion: 'Laid-Back & Casual',
    style: 'Laid-back, casual, resonant podcast host',
  });
  const [speakerB, setSpeakerB] = useState<DialogueSpeakerConfig>({
    label: 'Aria',
    voiceId: 'aria',
    language: 'English',
    accent: 'American',
    emotion: 'Warm & Friendly',
    style: 'Curious, articulate co-host',
  });
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>([
    {
      id: 'd-1',
      speaker: 'A',
      text: 'Welcome back to Soundstage! <breath> Today we are testing real-time dual-speaker synthesis right inside the studio.',
    },
    {
      id: 'd-2',
      speaker: 'B',
      text: '|Yeah|, and what really stands out is how relaxed and natural the pacing feels between turns <laugh>.',
    },
  ]);
  const [isGeneratingDialogue, setIsGeneratingDialogue] = useState(false);
  const [dialogueError, setDialogueError] = useState<string | null>(null);

  // History & Active Player state
  const [history, setHistory] = useState<GeneratedAudioItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GeneratedAudioItem[]) : [];
    } catch {
      return [];
    }
  });
  const [activeTrack, setActiveTrack] = useState<GeneratedAudioItem | null>(
    () => history[0] ?? null
  );
  const [autoPlaySignal, setAutoPlaySignal] = useState<number>(0);

  useEffect(() => {
    try {
      const trimmed = history.slice(0, 8);
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      try {
        const metaOnly = history.slice(0, 15).map((item) => ({
          ...item,
          audioBase64: undefined,
        }));
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(metaOnly));
      } catch {
        // Ignore
      }
    }
  }, [history]);

  // Voice sample preview player (with in-memory cache)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Record<string, string>>({});
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [playingPreviewVoiceId, setPlayingPreviewVoiceId] = useState<string | null>(
    null
  );

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    setPlayingPreviewVoiceId(null);
  };

  const handlePreviewVoice = async (voice: StudioVoice) => {
    if (playingPreviewVoiceId === voice.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();

    const playBase64 = (b64: string) => {
      const audio = new Audio(`data:audio/wav;base64,${b64}`);
      previewAudioRef.current = audio;
      setPlayingPreviewVoiceId(voice.id);
      audio.onended = () => setPlayingPreviewVoiceId(null);
      audio.onerror = () => setPlayingPreviewVoiceId(null);
      audio.play().catch(() => setPlayingPreviewVoiceId(null));
    };

    if (previewCacheRef.current[voice.id]) {
      playBase64(previewCacheRef.current[voice.id]);
      return;
    }

    if (!firebaseUser) {
      await handleSignIn();
      return;
    }

    if (isLimitReached) {
      setTtsError(
        'Daily AI credit limit reached. Credits reset automatically at 12:00 AM.'
      );
      return;
    }

    setPreviewingVoiceId(voice.id);
    setTtsError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          text: voice.sampleText,
          voiceId: voice.id,
          geminiVoice: voice.geminiVoice,
          model: 'gemini-3.8-flash-tts',
          style: voice.defaultStyle,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const data = await res.json();
      if (data.usage) {
        applyUsageUpdate(data.usage as UsageStatusPayload);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Voice preview failed.');
      }
      if (data.audioBase64) {
        previewCacheRef.current[voice.id] = data.audioBase64;
        playBase64(data.audioBase64);
      }
    } catch (err) {
      setTtsError(
        err instanceof Error ? err.message : 'Unable to preview voice.'
      );
    } finally {
      setPreviewingVoiceId(null);
    }
  };

  const pushGeneratedTrack = (item: GeneratedAudioItem) => {
    setHistory((prev) => [item, ...prev]);
    setActiveTrack(item);
    setAutoPlaySignal((n) => n + 1);
  };

  const handleGenerateTts = async () => {
    const trimmed = ttsText.trim();
    if (!trimmed || isGeneratingTts) return;

    if (!firebaseUser) {
      await handleSignIn();
      return;
    }

    if (isLimitReached) {
      setTtsError(
        'Daily AI credit limit reached. Credits reset automatically at 12:00 AM.'
      );
      return;
    }

    const currentVoice =
      allVoices.find((v) => v.id === ttsSettings.voiceId) || allVoices[0];

    stopPreviewAudio();
    setIsGeneratingTts(true);
    setTtsError(null);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          text: trimmed,
          voiceId: ttsSettings.voiceId,
          geminiVoice: currentVoice?.geminiVoice,
          model: ttsSettings.model,
          language: ttsSettings.language,
          accent: ttsSettings.accent,
          emotion: ttsSettings.emotion,
          style: ttsSettings.style,
          pace: ttsSettings.pace,
          stability: ttsSettings.stability,
          similarity: ttsSettings.similarity,
          expressiveness: ttsSettings.expressiveness,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const data = await res.json();
      if (data.usage) {
        applyUsageUpdate(data.usage as UsageStatusPayload);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Speech generation failed.');
      }

      const item: GeneratedAudioItem = {
        id: `gen-${Date.now()}`,
        mode: 'single',
        title:
          trimmed.slice(0, 48) + (trimmed.length > 48 ? '...' : ''),
        text: trimmed,
        voiceId: data.voiceId || ttsSettings.voiceId,
        voiceName: data.voiceName || currentVoice?.name || 'Roger',
        model: data.model || ttsSettings.model,
        style: data.style || ttsSettings.style,
        characterCount: data.characterCount || trimmed.length,
        durationSeconds: data.durationSeconds || 0,
        createdAt: new Date().toISOString(),
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
      };

      pushGeneratedTrack(item);
    } catch (err) {
      setTtsError(
        err instanceof Error ? err.message : 'Failed to synthesize speech.'
      );
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const handleGenerateDialogue = async () => {
    const validLines = dialogueLines.filter((l) => l.text.trim().length > 0);
    if (validLines.length === 0 || isGeneratingDialogue) return;

    if (!firebaseUser) {
      await handleSignIn();
      return;
    }

    if (isLimitReached) {
      setDialogueError(
        'Daily AI credit limit reached. Credits reset automatically at 12:00 AM.'
      );
      return;
    }

    const voiceObjA = allVoices.find((v) => v.id === speakerA.voiceId);
    const voiceObjB = allVoices.find((v) => v.id === speakerB.voiceId);

    stopPreviewAudio();
    setIsGeneratingDialogue(true);
    setDialogueError(null);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/tts/dialogue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          speakerA: {
            ...speakerA,
            geminiVoice: voiceObjA?.geminiVoice,
          },
          speakerB: {
            ...speakerB,
            geminiVoice: voiceObjB?.geminiVoice,
          },
          lines: validLines.map((l) => ({ speaker: l.speaker, text: l.text })),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const data = await res.json();
      if (data.usage) {
        applyUsageUpdate(data.usage as UsageStatusPayload);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Dialogue synthesis failed.');
      }

      const combinedScript = validLines
        .map((l) => {
          const name = l.speaker === 'A' ? speakerA.label : speakerB.label;
          return `${name}: ${l.text.trim()}`;
        })
        .join('\n');

      const item: GeneratedAudioItem = {
        id: `dlg-${Date.now()}`,
        mode: 'dialogue',
        title: `${speakerA.label} & ${speakerB.label} Dialogue`,
        text: combinedScript,
        voiceId: speakerA.voiceId,
        voiceName: speakerA.label,
        secondaryVoiceName: speakerB.label,
        model: 'gemini-3.8-flash-tts',
        style: `${speakerA.style} / ${speakerB.style}`,
        characterCount: data.characterCount || combinedScript.length,
        durationSeconds: data.durationSeconds || 0,
        createdAt: new Date().toISOString(),
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
      };

      pushGeneratedTrack(item);
    } catch (err) {
      setDialogueError(
        err instanceof Error ? err.message : 'Failed to synthesize dialogue.'
      );
    } finally {
      setIsGeneratingDialogue(false);
    }
  };

  const handleSelectVoice = (voice: StudioVoice) => {
    setTtsError(null);
    setTtsSettings((prev) => ({
      ...prev,
      voiceId: voice.id,
      style: voice.defaultStyle,
      accent:
        voice.isCustom && voice.accent
          ? voice.accent
          : prev.accent,
      language:
        voice.accent.includes('Hindi') && prev.language === 'Auto-detect'
          ? 'Hindi (हिन्दी)'
          : prev.language,
    }));
  };

  const handleUseVoiceFromLibrary = (voice: StudioVoice) => {
    handleSelectVoice(voice);
    const trimmed = ttsText.trim();
    const isStarterOrSample =
      trimmed.length === 0 ||
      SCRIPT_STARTERS.some((s) => s.text.trim() === trimmed) ||
      allVoices.some((v) => v.sampleText.trim() === trimmed);

    if (isStarterOrSample && voice.sampleText) {
      setTtsText(voice.sampleText);
    }
    setActiveView('tts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateCustomVoice = (newVoice: StudioVoice) => {
    setCustomVoices((prev) => [newVoice, ...prev]);
    handleSelectVoice(newVoice);

    fetch('/api/voices/custom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: newVoice.id,
        name: newVoice.name,
        geminiVoice: newVoice.geminiVoice,
        defaultStyle: newVoice.defaultStyle,
        accent: newVoice.accent,
        category: newVoice.category,
      }),
    }).catch(() => {
      // Handled via local state + geminiVoice fallback
    });
  };

  const handleDeleteCustomVoice = (id: string) => {
    setCustomVoices((prev) => prev.filter((v) => v.id !== id));
    if (ttsSettings.voiceId === id) {
      handleSelectVoice(STUDIO_VOICES[0]);
    }
    fetch(`/api/voices/custom/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }).catch(() => {
      // Ignore
    });
  };

  const sessionCharsUsed = history.reduce(
    (sum, item) => sum + item.characterCount,
    0
  );

  return (
    <div className="min-h-screen lg:h-screen w-full flex overflow-x-hidden lg:overflow-hidden bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        sessionCharsUsed={sessionCharsUsed}
        historyCount={history.length}
        totalVoicesCount={allVoices.length}
        user={firebaseUser}
        usage={usage}
        nowMs={nowMs}
        onSignIn={handleSignIn}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen lg:min-h-0 lg:h-full lg:overflow-hidden">
        <TopBar
          activeView={activeView}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onNavigateApi={() => setActiveView('api')}
          onNavigateUsage={() => setActiveView('usage')}
          user={firebaseUser}
          usage={usage}
          nowMs={nowMs}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 flex flex-col min-h-0 lg:overflow-hidden">
          {activeView === 'tts' && (
            <TextToSpeechView
              voices={allVoices}
              text={ttsText}
              onChangeText={setTtsText}
              settings={ttsSettings}
              onChangeSettings={setTtsSettings}
              onOpenVoicePicker={() => setVoicePickerOpen(true)}
              onSelectVoice={handleSelectVoice}
              previewingVoiceId={previewingVoiceId}
              playingPreviewVoiceId={playingPreviewVoiceId}
              onPreviewVoice={handlePreviewVoice}
              onGenerate={handleGenerateTts}
              isGenerating={isGeneratingTts}
              error={ttsError}
              onClearError={() => setTtsError(null)}
              isSignedIn={Boolean(firebaseUser)}
              isLimitReached={isLimitReached}
              usage={usage}
              nowMs={nowMs}
              getAuthHeaders={getAuthHeaders}
              onUsageUpdate={applyUsageUpdate}
              onPromptSignIn={handleSignIn}
              onGoToUsage={() => setActiveView('usage')}
            />
          )}

          {activeView === 'dialogue' && (
            <DialogueStudioView
              voices={allVoices}
              speakerA={speakerA}
              speakerB={speakerB}
              lines={dialogueLines}
              onChangeSpeakerA={setSpeakerA}
              onChangeSpeakerB={setSpeakerB}
              onChangeLines={setDialogueLines}
              onGenerateDialogue={handleGenerateDialogue}
              isGenerating={isGeneratingDialogue}
              error={dialogueError}
              onClearError={() => setDialogueError(null)}
              isSignedIn={Boolean(firebaseUser)}
              isLimitReached={isLimitReached}
              usage={usage}
              nowMs={nowMs}
              onPromptSignIn={handleSignIn}
              onGoToUsage={() => setActiveView('usage')}
            />
          )}

          {activeView === 'agents' && (
            <VoiceAgentsView
              voices={allVoices}
              onPlayGeneratedAudio={pushGeneratedTrack}
              isSignedIn={Boolean(firebaseUser)}
              isLimitReached={isLimitReached}
              usage={usage}
              nowMs={nowMs}
              getAuthHeaders={getAuthHeaders}
              onUsageUpdate={applyUsageUpdate}
              onPromptSignIn={handleSignIn}
              onGoToUsage={() => setActiveView('usage')}
            />
          )}

          {activeView === 'voices' && (
            <VoiceLibraryView
              voices={allVoices}
              selectedVoiceId={ttsSettings.voiceId}
              onUseVoice={handleUseVoiceFromLibrary}
              previewingVoiceId={previewingVoiceId}
              playingPreviewVoiceId={playingPreviewVoiceId}
              onPreviewVoice={handlePreviewVoice}
              onOpenCreateCustomVoice={() => setCustomVoiceModalOpen(true)}
              onDeleteCustomVoice={handleDeleteCustomVoice}
              error={ttsError}
              onClearError={() => setTtsError(null)}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              items={history}
              activeTrackId={activeTrack?.id}
              onPlayItem={(item) => {
                setActiveTrack(item);
                setAutoPlaySignal((n) => n + 1);
              }}
              onLoadIntoEditor={(item) => {
                setTtsText(item.text);
                setTtsSettings((prev) => ({
                  ...prev,
                  voiceId: item.voiceId,
                  model: item.model,
                  style: item.style,
                }));
                setTtsError(null);
                setActiveView('tts');
              }}
              onDeleteItem={(id) => {
                setHistory((prev) => prev.filter((item) => item.id !== id));
                if (activeTrack?.id === id) {
                  setActiveTrack(null);
                }
              }}
              onGoToStudio={() => setActiveView('tts')}
            />
          )}

          {activeView === 'usage' && (
            <UsageDashboardView
              user={firebaseUser}
              authLoading={authLoading}
              usage={usage}
              nowMs={nowMs}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onChangeTimezone={handleChangeTimezone}
              onRefreshUsage={() => refreshUsage()}
              onGoToStudio={() => setActiveView('tts')}
              isUpdatingTimezone={isUpdatingTimezone}
              isRefreshingUsage={isRefreshingUsage}
              error={usageError}
              onClearError={() => setUsageError(null)}
            />
          )}

          {activeView === 'api' && (
            <ApiDocsView
              voices={allVoices}
              onReceiveAudio={pushGeneratedTrack}
              isSignedIn={Boolean(firebaseUser)}
              isLimitReached={isLimitReached}
              getAuthHeaders={getAuthHeaders}
              onUsageUpdate={applyUsageUpdate}
              onPromptSignIn={handleSignIn}
            />
          )}
        </main>

        <AudioPlayerBar track={activeTrack} autoPlaySignal={autoPlaySignal} />
      </div>

      <VoicePickerModal
        open={voicePickerOpen}
        voices={allVoices}
        selectedVoiceId={ttsSettings.voiceId}
        onSelectVoice={handleSelectVoice}
        onClose={() => setVoicePickerOpen(false)}
        previewingVoiceId={previewingVoiceId}
        playingPreviewVoiceId={playingPreviewVoiceId}
        onPreviewVoice={handlePreviewVoice}
        onOpenCreateCustomVoice={() => setCustomVoiceModalOpen(true)}
        error={ttsError}
        onClearError={() => setTtsError(null)}
      />

      <CustomVoiceModal
        open={customVoiceModalOpen}
        onClose={() => setCustomVoiceModalOpen(false)}
        onCreateVoice={handleCreateCustomVoice}
      />
    </div>
  );
}
