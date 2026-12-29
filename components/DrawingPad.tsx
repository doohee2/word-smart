"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { X, Eraser, Eye, EyeOff } from "lucide-react";

const STORAGE_KEY_OPAQUE = "word_smart_drawing_opaque";
const STORAGE_KEY_SHOW_WORD = "word_smart_drawing_show_word";

interface DrawingPadProps {
  isOpen: boolean;
  onClose: () => void;
  word?: string;
  langMode?: "en" | "ja" | "zh";
}

export function DrawingPad({ isOpen, onClose, word, langMode = "en" }: DrawingPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isOpaque, setIsOpaque] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY_OPAQUE) === "true";
  });
  const [showWord, setShowWord] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY_SHOW_WORD) === "true";
  });
  const [padSize, setPadSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  const trimmedWord = word?.trim() ?? "";
  const isWordGuideSupported = (langMode === "ja" || langMode === "zh") && trimmedWord.length > 0;

  const toggleOpaque = useCallback(() => {
    setIsOpaque((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_OPAQUE, String(next));
      } catch {}
      return next;
    });
  }, []);

  const toggleShowWord = useCallback(() => {
    setShowWord((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_SHOW_WORD, String(next));
      } catch {}
      return next;
    });
  }, []);

  const getPos = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  }, []);

  const startDraw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    const pos = getPos(e);
    lastPos.current = pos;

    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [getPos]);

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !lastPos.current) return;

    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = pos;
  }, [isDrawing, getPos]);

  const endDraw = useCallback(() => {
    setIsDrawing(false);
    lastPos.current = null;
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  // Resize canvas to fill container and keep guide dimensions in sync
  useEffect(() => {
    if (!isOpen) return;

    const resize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      setPadSize({ width: rect.width, height: rect.height });

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.strokeStyle = "#1a1a1a";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.fillStyle = "#1a1a1a";
      }
    };

    // Delay to let the DOM settle
    const timer = setTimeout(resize, 50);
    window.addEventListener("resize", resize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", resize);
    };
  }, [isOpen]);

  // Prevent body scroll when pad is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const charCount = Math.max(1, Array.from(trimmedWord).length);
  const minSide = Math.min(padSize.width, padSize.height);
  const guideFontSize =
    padSize.width > 0 && padSize.height > 0
      ? Math.floor(Math.min(minSide * 0.9, (padSize.width * 0.9) / charCount))
      : 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/20"
      onClick={onClose}
    >
      <div
        className="relative rounded-3xl shadow-2xl flex flex-col overflow-hidden transition-colors duration-200"
        style={{ width: "min(90vw, 800px)", height: "80vh", backgroundColor: isOpaque ? "rgba(255, 255, 255, 1)" : "rgba(255, 255, 255, 0.75)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 shrink-0">
          <button
            type="button"
            onClick={clearCanvas}
            className="w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:bg-gray-200 rounded-full transition-colors"
            title="지우기"
            aria-label="지우기"
          >
            <Eraser size={18} />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleOpaque}
              className={
                isOpaque
                  ? "w-10 h-10 flex items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-400/70 transition-colors"
                  : "w-10 h-10 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:bg-gray-200 rounded-full transition-colors"
              }
              title={isOpaque ? "반투명으로 전환" : "불투명으로 전환 (십자 가이드선)"}
              aria-label={isOpaque ? "반투명으로 전환" : "불투명으로 전환"}
              aria-pressed={isOpaque}
            >
              {isOpaque ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>

            {isWordGuideSupported && (
              <button
                type="button"
                onClick={toggleShowWord}
                className={
                  showWord
                    ? "w-10 h-10 flex items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-400/70 font-serif font-bold text-lg leading-none transition-colors"
                    : "w-10 h-10 flex items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 active:bg-gray-200 font-serif font-bold text-lg leading-none transition-colors"
                }
                title={showWord ? "단어 가이드 숨기기" : "단어 가이드 보이기"}
                aria-label={showWord ? "단어 가이드 숨기기" : "단어 가이드 보이기"}
                aria-pressed={showWord}
              >
                {langMode === "zh" ? "漢" : "字"}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 active:bg-gray-200 transition-colors"
            title="닫기"
            aria-label="닫기"
          >
            <X size={22} />
          </button>
        </div>

        {/* Canvas area with separated non-interactive guide layer */}
        <div ref={containerRef} className="relative flex-1 min-h-0 cursor-crosshair touch-none">
          {/* Background Guide Layer */}
          <div className="absolute inset-0 pointer-events-none select-none z-0 overflow-hidden rounded-b-3xl">
            {isOpaque && (
              <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
                <line
                  x1="50%"
                  y1="0"
                  x2="50%"
                  y2="100%"
                  stroke="rgba(0, 0, 0, 0.14)"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <line
                  x1="0"
                  y1="50%"
                  x2="100%"
                  y2="50%"
                  stroke="rgba(0, 0, 0, 0.14)"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
              </svg>
            )}

            {isWordGuideSupported && showWord && guideFontSize > 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span
                  lang={langMode === "ja" ? "ja" : "ko"}
                  className="font-serif font-normal leading-none whitespace-nowrap"
                  style={{
                    fontSize: `${guideFontSize}px`,
                    color: "rgba(0, 0, 0, 0.13)",
                    fontFamily: '"Noto Serif KR", "Batang", "Yu Mincho", "Hiragino Mincho ProN", Georgia, serif',
                  }}
                >
                  {trimmedWord}
                </span>
              </div>
            )}
          </div>

          <canvas
            ref={canvasRef}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={endDraw}
            onTouchCancel={endDraw}
            className="relative z-10 block w-full h-full rounded-b-3xl"
          />
        </div>
      </div>
    </div>
  );
}
