export type SpeakerRole = 'host' | 'guest';
export type SpeakerMode = 'host' | 'guest' | 'auto';
export type VoicePreset = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
export type EngineMode = 'auto' | 'turbo-local' | 'studio-ai';

export interface LanguageOption {
  code: string;
  speechTag: string;
  nameAr: string;
  nameEn: string;
  dir: 'rtl' | 'ltr';
}

export interface ConversationTurn {
  id: string;
  speaker: SpeakerRole;
  detectedLanguageCode: string;
  detectedLanguageNameAr: string;
  detectedLanguageNameEn: string;
  originalText: string;
  translatedText: string;
  targetLanguageCode: string;
  targetLanguageNameAr: string;
  targetLanguageNameEn: string;
  ttsStyleDirection: string;
  timestamp: number;
  latencyMs?: number;
  sourceEngine?: 'cloud-ai' | 'offline-cache' | 'offline-lexicon';
  audioUrl?: string;
}

export interface InterpretRequestPayload {
  audioBase64?: string;
  mimeType?: string;
  textInput?: string;
  speakerMode: SpeakerMode;
  hostLanguage: LanguageOption;
  guestLanguage: LanguageOption;
  voiceName: VoicePreset;
  speakOutput: boolean;
  ttsEngine?: 'instant' | 'studio';
  recentTurns?: Array<{
    speaker: SpeakerRole;
    originalText: string;
    translatedText: string;
  }>;
}

export interface InterpretResponsePayload {
  silent?: boolean;
  turn?: Omit<ConversationTurn, 'id' | 'timestamp' | 'audioUrl'> & {
    audioBase64: string | null;
    audioMimeType: string | null;
  };
  error?: string;
}
