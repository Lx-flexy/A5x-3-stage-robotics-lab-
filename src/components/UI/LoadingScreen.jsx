import React, { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';

export function LoadingScreen() {
  const { active, progress, loaded, total } = useProgress();
  const [dismissed, setDismissed] = useState(false);
  const sawActiveRef = useRef(false);

  useEffect(() => {
    if (dismissed) return;
    if (active || total > 0) {
      sawActiveRef.current = true;
    }

    // Dismiss cleanly once initial load reaches 100% and settles
    if (sawActiveRef.current && !active && progress >= 100) {
      const t = setTimeout(() => setDismissed(true), 250);
      return () => clearTimeout(t);
    }
  }, [active, progress, total, dismissed]);

  // Safety fallback: only dismiss if no loader ever starts within 8s, or hard cap at 35s
  useEffect(() => {
    if (dismissed) return;
    const t = setTimeout(() => {
      if (!sawActiveRef.current) setDismissed(true);
    }, 8000);
    const hardTimeout = setTimeout(() => setDismissed(true), 35000);
    return () => {
      clearTimeout(t);
      clearTimeout(hardTimeout);
    };
  }, [dismissed]);

  useEffect(() => {
    if (!dismissed) return;
    if (typeof window !== 'undefined') {
      window.__a5xInitialLoaded = true;
      window.dispatchEvent(new Event('a5x-initial-loaded'));
    }
  }, [dismissed]);

  if (dismissed) return null;

  const pct = Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <div
      data-testid="loading-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#071B3A]/95 backdrop-blur-md text-white transition-opacity duration-300"
    >
      <div className="w-full max-w-sm px-6 text-center">
        <div className="text-xs font-semibold tracking-[0.28em] text-[#60A5FA] uppercase mb-2">
          A5X Industries
        </div>
        <h2 className="text-xl font-bold tracking-tight mb-5">
          Initializing Innovation Lab
        </h2>
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mb-3">
          <div
            className="h-full bg-[#1677FF] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>Loading 3D campus assets…</span>
          <span>{pct}% {total > 0 ? `(${loaded}/${total})` : ''}</span>
        </div>
      </div>
    </div>
  );
}
