"use client";

import React, { createContext, useCallback, useContext, useSyncExternalStore } from "react";

type LangMode = 'en' | 'ja' | 'zh';

const STORAGE_KEY = 'word_smart_lang_mode';
const langListeners = new Set<() => void>();

function readLangMode(): LangMode {
  if (typeof window === 'undefined') return 'en';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'ja' || saved === 'zh') {
    return saved;
  }
  return 'en';
}

function subscribeLangMode(listener: () => void) {
  langListeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    langListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getServerLangMode(): LangMode {
  return 'en';
}

interface LanguageModeContextType {
  langMode: LangMode;
  setLangMode: (mode: LangMode) => void;
}

const LanguageModeContext = createContext<LanguageModeContextType>({
  langMode: 'en',
  setLangMode: () => {},
});

export function LanguageModeProvider({ children }: { children: React.ReactNode }) {
  const langMode = useSyncExternalStore(subscribeLangMode, readLangMode, getServerLangMode);

  const setLangMode = useCallback((mode: LangMode) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, mode);
    }
    langListeners.forEach((listener) => listener());
  }, []);

  return (
    <LanguageModeContext.Provider value={{ langMode, setLangMode }}>
      {children}
    </LanguageModeContext.Provider>
  );
}

export function useLanguageMode() {
  return useContext(LanguageModeContext);
}
