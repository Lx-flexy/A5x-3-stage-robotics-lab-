import React from 'react';
import { Move, RotateCcw } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { chairRegistry } from '../../objects/chairRegistry';

export function ChairHUD() {
  const viewMode = useStore((s) => s.viewMode);
  const hoveredChairId = useStore((s) => s.hoveredChairId);
  const heldChairId = useStore((s) => s.heldChairId);
  const movedChairCount = useStore((s) => s.movedChairCount);
  const activeInteraction = useStore((s) => s.activeInteraction);

  const handleResetAll = (e) => {
    e.stopPropagation();
    chairRegistry.resetAll();
    useStore.getState().setChairUIState(chairRegistry.hoveredId, null, 0);
  };

  if (activeInteraction) return null;

  return (
    <>
      {/* Top-center/right Reset Chairs button whenever any chair has been moved */}
      {movedChairCount > 0 && (
        <button
          type="button"
          onClick={handleResetAll}
          title="Reset all moved chairs to their original positions (Shift + R)"
          className="absolute top-20 right-6 z-20 neu-panel px-3.5 py-2 rounded-full flex items-center space-x-2 text-xs font-medium text-[#0B2A5B] hover:text-[#1677FF] shadow-neu-raised-sm transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#1677FF]" />
          <span>Reset Chairs ({movedChairCount})</span>
        </button>
      )}

      {/* Bottom Chair Grab / Move prompt in Walk mode */}
      {viewMode === 'firstPerson' && (heldChairId || hoveredChairId) && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="neu-panel px-4 py-2 rounded-full flex items-center space-x-2.5 text-xs text-[#071B3A] shadow-neu-raised-sm">
            <Move className="w-3.5 h-3.5 text-[#1677FF]" />
            {heldChairId ? (
              <span>
                <strong>Moving Chair</strong> · Walk to slide ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Q</kbd>/
                <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">R</kbd> Rotate ·{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Place
              </span>
            ) : (
              <span>
                Chair Selected · Press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> to Grab &amp; Move
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
