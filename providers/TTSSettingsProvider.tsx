"use client";

import React, { createContext, useContext, useEffect, ReactNode, useCallback, useSyncExternalStore } from "react";

export interface TTSSettings {
  ttsRate: number;
  ttsPitch: number;
  ttsVolume: number;
  ttsVoiceURI: string; // legacy fallback
  ttsVoiceURI_en: string;
  ttsVoiceURI_ja: string;
  ttsVoiceURI_ko: string;
  autoTTS: boolean;
  sfxVolume: number;
  isSfxMuted: boolean;
  jaUseHanjaDict: boolean; // 일본어 모드 사전 검색 시 네이버 한자사전 사용
  audioSessionMode: 'auto' | 'ambient' | 'transient';
}

interface TTSSettingsContextProps {
  settings: TTSSettings;
  updateSettings: (newSettings: Partial<TTSSettings>) => void;
  isLoaded: boolean;
}

const SETTINGS_STORAGE_KEY = "word_smart_tts_settings";
const LEGACY_MUTE_KEY = "word_smart_muted";

const defaultSettings: TTSSettings = {
  ttsRate: 1.0,
  ttsPitch: 1.0,
  ttsVolume: 1.0,
  ttsVoiceURI: "",
  ttsVoiceURI_en: "",
  ttsVoiceURI_ja: "",
  ttsVoiceURI_ko: "",
  autoTTS: false,
  sfxVolume: 0.5,
  isSfxMuted: false,
  jaUseHanjaDict: false,
  audioSessionMode: 'auto',
};

type NavigatorWithAudioSession = Navigator & {
  audioSession?: { type: string };
};

const applyAudioSessionMode = (mode: 'auto' | 'ambient' | 'transient') => {
  try {
    if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
      const nav = navigator as NavigatorWithAudioSession;
      if (nav.audioSession) {
        nav.audioSession.type = mode;
      }
    }
  } catch {}
};

const settingsListeners = new Set<() => void>();
let cachedRawSettings: string | null | undefined = undefined;
let cachedRawMute: string | null | undefined = undefined;
let cachedSettings: TTSSettings = defaultSettings;

function readTTSSettings(): TTSSettings {
  if (typeof window === "undefined") return defaultSettings;

  const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
  const legacyMute = localStorage.getItem(LEGACY_MUTE_KEY);

  if (saved === cachedRawSettings && legacyMute === cachedRawMute) {
    return cachedSettings;
  }

  let parsedSettings: TTSSettings = { ...defaultSettings };
  if (saved) {
    try {
      parsedSettings = { ...parsedSettings, ...JSON.parse(saved) };
      if (parsedSettings.ttsRate > 1.5) {
        parsedSettings.ttsRate = 1.5;
      }
    } catch (e) {
      console.error("Failed to parse TTS settings", e);
    }
  }

  if (legacyMute !== null) {
    parsedSettings.isSfxMuted = legacyMute === "true";
  }

  cachedRawSettings = saved;
  cachedRawMute = legacyMute;
  cachedSettings = parsedSettings;
  return cachedSettings;
}

function getServerTTSSettings(): TTSSettings {
  return defaultSettings;
}

function subscribeTTSSettings(listener: () => void) {
  settingsListeners.add(listener);
  const handleChange = () => listener();
  const handleStorage = (e: StorageEvent) => {
    if (e.key === SETTINGS_STORAGE_KEY || e.key === LEGACY_MUTE_KEY) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("word_smart_mute_change", handleChange);
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    settingsListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("word_smart_mute_change", handleChange);
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function notifySettingsListeners() {
  settingsListeners.forEach((listener) => listener());
}

const emptySubscribe = () => () => {};

const TTSSettingsContext = createContext<TTSSettingsContextProps | undefined>(undefined);

export function TTSSettingsProvider({ children }: { children: ReactNode }) {
  const settings = useSyncExternalStore(
    subscribeTTSSettings,
    readTTSSettings,
    getServerTTSSettings
  );
  const isLoaded = useSyncExternalStore(emptySubscribe, () => true, () => false);

  useEffect(() => {
    applyAudioSessionMode(settings.audioSessionMode || 'auto');
  }, [settings.audioSessionMode]);

  const updateSettings = useCallback((newSettings: Partial<TTSSettings>) => {
    const current = readTTSSettings();
    const updated: TTSSettings = { ...current, ...newSettings };
    if (updated.ttsRate > 1.5) {
      updated.ttsRate = 1.5;
    }

    const serialized = JSON.stringify(updated);
    localStorage.setItem(SETTINGS_STORAGE_KEY, serialized);
    cachedRawSettings = serialized;

    // Keep legacy word_smart_muted in sync if changed
    if (newSettings.isSfxMuted !== undefined) {
      const muteStr = String(newSettings.isSfxMuted);
      localStorage.setItem(LEGACY_MUTE_KEY, muteStr);
      cachedRawMute = muteStr;
      window.dispatchEvent(new Event("word_smart_mute_change"));
    }

    cachedSettings = updated;

    if (newSettings.audioSessionMode) {
      applyAudioSessionMode(newSettings.audioSessionMode);
    }

    notifySettingsListeners();
  }, []);

  return (
    <TTSSettingsContext.Provider value={{ settings, updateSettings, isLoaded }}>
      {children}
    </TTSSettingsContext.Provider>
  );
}

export function useTTSSettings() {
  const context = useContext(TTSSettingsContext);
  if (context === undefined) {
    throw new Error("useTTSSettings must be used within a TTSSettingsProvider");
  }
  return context;
}
