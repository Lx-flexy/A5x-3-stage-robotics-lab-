import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { checkWebXRSupport, enterVRSession, exitVRSession } from '../../vr/webxrManager';

function VRHeadsetIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-2.4a1.5 1.5 0 0 1-1.26-.69l-.67-1.01a.8.8 0 0 0-1.34 0l-.67 1.01A1.5 1.5 0 0 1 9.4 17H7a3 3 0 0 1-3-3V8Z" />
      <circle cx="8.5" cy="11" r="1.5" />
      <circle cx="15.5" cy="11" r="1.5" />
    </svg>
  );
}

/**
 * Dedicated ENTER VR / EXIT VR button for the navigation header.
 * Performs genuine WebXR feature detection and launches an immersive-vr session.
 */
export function EnterVRButton({ onBeforeEnter = null, className = '' }) {
  const isVRMode = useStore((s) => s.isVRMode);
  const vrSupported = useStore((s) => s.vrSupported);
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    if (vrSupported === null) {
      checkWebXRSupport();
    }
  }, [vrSupported]);

  const handleClick = async (e) => {
    e.stopPropagation();
    if (isLaunching) return;

    if (isVRMode) {
      await exitVRSession();
      return;
    }

    setIsLaunching(true);
    try {
      if (onBeforeEnter) {
        await onBeforeEnter();
      } else {
        await enterVRSession();
      }
    } finally {
      setIsLaunching(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isLaunching}
      aria-label={isVRMode ? 'Exit VR Mode' : 'Enter Immersive VR'}
      title={
        isVRMode
          ? 'Exit Immersive VR Mode'
          : vrSupported === false
            ? 'Requires Meta Quest Browser / WebXR headset'
            : 'Launch Immersive WebXR VR Session'
      }
      className={`group relative inline-flex items-center space-x-2 px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-all duration-200 cursor-pointer select-none shadow-md active:scale-95 ${
        isVRMode
          ? 'bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white hover:brightness-110'
          : 'bg-gradient-to-r from-[#0B2A5B] via-[#1677FF] to-[#0EA5E9] text-white hover:shadow-lg hover:scale-[1.03] ring-2 ring-[#1677FF]/30'
      } ${isLaunching ? 'opacity-75 cursor-wait' : ''} ${className}`}
    >
      <VRHeadsetIcon className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
      <span>{isLaunching ? 'STARTING VR...' : isVRMode ? 'EXIT VR' : 'ENTER VR'}</span>
      {!isVRMode && vrSupported && (
        <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
      )}
    </button>
  );
}

/**
 * Clear, non-blocking modal/banner for WebXR availability or session errors.
 */
export function VRErrorBanner() {
  const vrError = useStore((s) => s.vrError);
  const setVRError = useStore((s) => s.setVRError);

  if (!vrError) return null;

  return (
    <div
      role="alert"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw] pointer-events-auto"
    >
      <div className="neu-panel bg-white/95 backdrop-blur-md border border-[#EF4444]/25 rounded-2xl p-4 shadow-xl flex items-start space-x-3">
        <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
        <div className="flex-1 text-xs text-[#071B3A] leading-relaxed">
          <div className="font-bold text-[#991B1B] mb-1">WebXR / VR Notice</div>
          <p className="text-[#475569]">{vrError}</p>
        </div>
        <button
          type="button"
          onClick={() => setVRError(null)}
          aria-label="Dismiss VR error"
          className="text-[#64748B] hover:text-[#071B3A] p-1 rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function VRStatusChip() {
  const isVRMode = useStore((s) => s.isVRMode);
  if (!isVRMode) return null;
  return (
    <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[11px] font-semibold text-[#065F46]">
      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
      <span>WebXR Active</span>
    </div>
  );
}
