import { useState, useEffect } from "react";

const ONLINE_CHECK_INTERVAL_MS = 15000;
const OFFLINE_CHECK_INTERVAL_MS = 5000;
const PING_TIMEOUT_MS = 1200;

let currentOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
const listeners = new Set<(online: boolean) => void>();
let timerId: ReturnType<typeof setTimeout> | null = null;
let isListening = false;
let inFlightCheck: Promise<boolean> | null = null;

function notify(nextOnline: boolean) {
  if (currentOnline !== nextOnline) {
    currentOnline = nextOnline;
    listeners.forEach((listener) => listener(nextOnline));
  }
}

function scheduleNextCheck() {
  if (timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }

  if (listeners.size === 0 || typeof window === "undefined") {
    return;
  }

  const delay = currentOnline ? ONLINE_CHECK_INTERVAL_MS : OFFLINE_CHECK_INTERVAL_MS;
  timerId = setTimeout(() => {
    timerId = null;
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      void verifyNetwork(false);
    } else {
      scheduleNextCheck();
    }
  }, delay);
}

async function verifyNetwork(forcePing: boolean = false): Promise<boolean> {
  if (inFlightCheck) {
    return inFlightCheck;
  }

  if (!forcePing && typeof navigator !== "undefined" && !navigator.onLine) {
    notify(false);
    scheduleNextCheck();
    return false;
  }

  inFlightCheck = (async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);

      const response = await fetch(`/manifest.json?_t=${Date.now()}`, {
        method: "HEAD",
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "Pragma": "no-cache",
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const nextOnline = response.ok || response.status === 304;
      notify(nextOnline);
      return nextOnline;
    } catch {
      // 타임아웃 또는 회선 끊김으로 통신 실패 시 가짜 온라인 판독 -> false 전환
      notify(false);
      return false;
    } finally {
      inFlightCheck = null;
      scheduleNextCheck();
    }
  })();

  return inFlightCheck;
}

const handleOnline = () => {
  void verifyNetwork(false);
};

const handleOffline = () => {
  notify(false);
  scheduleNextCheck();
};

const handleVisibilityOrFocus = () => {
  if (typeof document !== "undefined" && document.visibilityState === "visible") {
    void verifyNetwork(false);
  }
};

function startMonitoring() {
  if (typeof window === "undefined" || isListening) return;

  isListening = true;
  currentOnline = navigator.onLine;

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);
  window.addEventListener("focus", handleVisibilityOrFocus);
  document.addEventListener("visibilitychange", handleVisibilityOrFocus);

  void verifyNetwork(false);
}

function stopMonitoring() {
  if (typeof window === "undefined" || !isListening) return;

  isListening = false;
  if (timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }

  window.removeEventListener("online", handleOnline);
  window.removeEventListener("offline", handleOffline);
  window.removeEventListener("focus", handleVisibilityOrFocus);
  document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
}

/**
 * 사용자가 수동으로 네트워크 연결 상태를 즉시 재점검할 때 호출합니다.
 */
export function checkNetworkNow(): Promise<boolean> {
  return verifyNetwork(true);
}

export function useNetworkStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? currentOnline : true
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    listeners.add(setIsOnline);
    startMonitoring();
    setIsOnline(currentOnline);

    return () => {
      listeners.delete(setIsOnline);
      if (listeners.size === 0) {
        stopMonitoring();
      }
    };
  }, []);

  return isOnline;
}
