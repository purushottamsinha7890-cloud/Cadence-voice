export type GeminiVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type TtsModelId = 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';

export type StudioView =
  | 'tts'
  | 'dialogue'
  | 'agents'
  | 'voices'
  | 'history'
  | 'usage'
  | 'api';

export interface UsageEventRecord {
  id: number;
  eventType: string;
  creditsDelta: number;
  remainingAfter: number;
  detail: string;
  createdAtMs: number;
}

export interface UsageStatusPayload {
  uid: string;
  email: string;
  displayName: string;
  dailyLimit: number;
  usedCredits: number;
  remainingCredits: number;
  dateKey: string;
  timezone: string;
  lastResetAtMs: number;
  nextResetAtMs: number;
  serverNowMs: number;
  recentEvents: UsageEventRecord[];
}

export type VoiceCategory =
  | 'Narrative'
  | 'Conversational'
  | 'Broadcast'
  | 'Character'
  | 'Wellness';

export interface StudioVoice {
  id: string;
  name: string;
  geminiVoice: GeminiVoiceName;
  category: VoiceCategory;
  accent: string;
  gender: 'Female' | 'Male' | 'Neutral';
  ageRange: string;
  toneSummary: string;
  defaultStyle: string;
  description: string;
  sampleText: string;
  avatarUrl?: string;
  monogramBg: string;
  isCustom?: boolean;
}

export interface TtsGenerationSettings {
  voiceId: string;
  model: TtsModelId;
  language: string;
  accent: string;
  emotion: string;
  style: string;
  pace: number; // 0.70 to 1.40
  stability: number; // 0 to 100
  similarity: number; // 0 to 100
  expressiveness: number; // 0 to 100
}

export interface GeneratedAudioItem {
  id: string;
  mode: 'single' | 'dialogue' | 'agent';
  title: string;
  text: string;
  voiceId: string;
  voiceName: string;
  secondaryVoiceName?: string;
  model: TtsModelId;
  style: string;
  characterCount: number;
  durationSeconds: number;
  createdAt: string;
  audioBase64?: string;
  mimeType: string;
}

export interface DialogueLine {
  id: string;
  speaker: 'A' | 'B';
  text: string;
}

export interface DialogueSpeakerConfig {
  label: string;
  voiceId: string;
  language: string;
  accent: string;
  emotion: string;
  style: string;
}

export interface VoiceAgentPreset {
  id: string;
  name: string;
  role: string;
  voiceId: string;
  language: string;
  greeting: string;
  systemPrompt: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  audioBase64?: string;
  durationSeconds?: number;
  createdAt: string;
}
