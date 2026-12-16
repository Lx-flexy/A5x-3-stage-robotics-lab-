import React from 'react';
import { Armchair, Box, Laptop, Move, RotateCcw, Wrench } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { chairRegistry } from '../../objects/chairRegistry';

export function ChairHUD() {
  const viewMode = useStore((s) => s.viewMode);
  const hoveredChairId = useStore((s) => s.hoveredChairId);
  const heldChairId = useStore((s) => s.heldChairId);
  const seatedChairId = useStore((s) => s.seatedChairId);
  const hoveredToolId = useStore((s) => s.hoveredToolId);
  const heldToolId = useStore((s) => s.heldToolId);
  const hoveredToolLabel = useStore((s) => s.hoveredToolLabel);
  const heldToolLabel = useStore((s) => s.heldToolLabel);
  const heldToolKind = useStore((s) => s.heldToolKind);
  const hoveredDrawerId = useStore((s) => s.hoveredDrawerId);
  const hoveredDrawerOpen = useStore((s) => s.hoveredDrawerOpen);
  const hoveredDrawerLabel = useStore((s) => s.hoveredDrawerLabel);
  const hoveredLaptopId = useStore((s) => s.hoveredLaptopId);
  const heldLaptopId = useStore((s) => s.heldLaptopId);
  const hoveredLaptopOpen = useStore((s) => s.hoveredLaptopOpen);
  const laptopCanPlace = useStore((s) => s.laptopCanPlace);
  const movedChairCount = useStore((s) => s.movedChairCount);
  const activeInteraction = useStore((s) => s.activeInteraction);

  const handleResetAll = (e) => {
    e.stopPropagation();
    if (useStore.getState().seatedChairId) {
      useStore.getState().setSeatedChairId(null);
    }
    chairRegistry.resetAll();
    useStore.getState().setChairUIState(chairRegistry.hoveredId, null, 0);
  };

  if (activeInteraction) return null;

  return (
    <>
      {/* Top-right Reset Chairs button whenever any chair has been moved */}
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

      {/* Bottom Tool / Laptop / Drawer / Chair Sit / Grab / Move prompt in Walk mode */}
      {viewMode === 'firstPerson' && (heldLaptopId || hoveredLaptopId || hoveredDrawerId || heldToolId || hoveredToolId || seatedChairId || heldChairId || hoveredChairId) && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="neu-panel px-4 py-2 rounded-full flex items-center space-x-2.5 text-xs text-[#071B3A] shadow-neu-raised-sm">
            {heldLaptopId ? (
              <>
                <Laptop className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>Moving MacBook Pro</strong> ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Q</kbd>/
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">R</kbd> Rotate ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">G</kbd> Lid ·{' '}
                  {laptopCanPlace ? (
                    <span className="text-[#059669] font-semibold">
                      <kbd className="px-1.5 py-0.5 rounded bg-[#D1FAE5] font-semibold">F</kbd> Place on Table
                    </span>
                  ) : (
                    <span className="text-[#B45309] font-medium">Move over a Table / Desk to Place</span>
                  )}
                </span>
              </>
            ) : hoveredLaptopId ? (
              <>
                <Laptop className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>MacBook Pro</strong> ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">G</kbd>{' '}
                  {hoveredLaptopOpen ? 'Close Lid' : 'Open Lid'} ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Move
                </span>
              </>
            ) : hoveredDrawerId ? (
              <>
                <Box className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>{hoveredDrawerLabel || 'Storage Drawer'}</strong> · Press{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> to{' '}
                  {hoveredDrawerOpen ? 'Close' : 'Open'}
                </span>
              </>
            ) : hoveredToolId ? (
              <>
                <Wrench className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>{hoveredToolLabel || 'Workshop Tool'}</strong> · Press{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> to{' '}
                  {heldToolId ? 'Swap' : 'Pick Up'}
                </span>
              </>
            ) : heldToolId ? (
              <>
                <Wrench className="w-3.5 h-3.5 text-[#1677FF]" />
                {heldToolKind === 'marker' ? (
                  <span>
                    <strong>{heldToolLabel}</strong> · Hold{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Left Click</kbd>{' '}
                    on Board to Write ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">X</kbd> Clear ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Put Back
                  </span>
                ) : heldToolKind === 'eraser' ? (
                  <span>
                    <strong>{heldToolLabel}</strong> · Hold{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Left Click</kbd>{' '}
                    on Board to Erase ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">X</kbd> Clear All ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Put Back
                  </span>
                ) : (
                  <span>
                    <strong>Holding {heldToolLabel || 'Tool'}</strong> · Press{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> to Put Back
                  </span>
                )}
              </>
            ) : seatedChairId ? (
              <>
                <Armchair className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>Sitting in Chair</strong> · Look around ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">G</kbd> or{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Space</kbd> Stand Up
                </span>
              </>
            ) : heldChairId ? (
              <>
                <Move className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  <strong>Moving Chair</strong> · Walk to slide ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">Q</kbd>/
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">R</kbd> Rotate ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Place
                </span>
              </>
            ) : (
              <>
                <Armchair className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>
                  Chair ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">G</kbd> Sit ·{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-[#E2E8F0] font-semibold">F</kbd> Move
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
