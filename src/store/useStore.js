import { create } from 'zustand';
import { CAMPUS_CONFIG } from '../data/config';

function detectDefaultQuality() {
  if (typeof window === 'undefined') return 'medium';
  const saved = localStorage.getItem('a5x_quality');
  if (saved) return saved;
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth < 768;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
  return (isMobile || lowCores || lowMem) ? 'low' : 'medium';
}

export const useStore = create((set, get) => ({
  // View mode: 'firstPerson', 'topDown', 'isometric'
  viewMode: 'firstPerson',
  setViewMode: (mode) => set({ viewMode: mode }),

  // Quality settings: 'low', 'medium', 'high' (defaults to 'low' on mobile/weak devices)
  quality: detectDefaultQuality(),
  setQuality: (quality) => {
    if (typeof window !== 'undefined') localStorage.setItem('a5x_quality', quality);
    set({ quality });
  },

  // Player position & state
  playerPosition: [...CAMPUS_CONFIG.spawn.position],
  playerRotation: 0,
  teleportNonce: 0,
  setPlayerPosition: (pos) => set({ playerPosition: pos }),
  setPlayerRotation: (rot) => set({ playerRotation: rot }),
  // Non-reactive fast-path for 10Hz minimap/interaction polling (zero React re-renders)
  syncPlayerPose: (x, y, z, rot) => {
    const s = get();
    s.playerPosition[0] = x;
    s.playerPosition[1] = y;
    s.playerPosition[2] = z;
    s.playerRotation = rot;
  },
  teleportPlayer: (pos, rot = null) => set((state) => ({
    playerPosition: [...pos],
    playerRotation: rot !== null ? rot : state.playerRotation,
    teleportNonce: state.teleportNonce + 1
  })),

  // Current Lab & Zone tracking (starts at exterior spawn)
  activeLabId: 'exterior',
  activeZoneId: null,
  setActiveLabId: (labId) => set({ activeLabId: labId }),
  setActiveZoneId: (zoneId) => set({ activeZoneId: zoneId }),

  // Sliding Door states: 'open' | 'closed'
  doorStates: {
    'door-main-entrance': false,
    'door-alpha-beta': false,
    'door-beta-gamma': false,
    'door-gamma-arena': false,
  },
  setDoorOpen: (doorId, isOpen) => set((state) => ({
    doorStates: { ...state.doorStates, [doorId]: isOpen }
  })),

  // UI state
  isPaused: false,
  setIsPaused: (isPaused) => set({ isPaused }),
  showMinimap: true,
  setShowMinimap: (show) => set({ showMinimap: show }),
  showControlsHelp: true,
  setShowControlsHelp: (show) => set({ showControlsHelp: show }),
  showCeiling: true,
  setShowCeiling: (showCeiling) => set({ showCeiling }),

  // WebXR / Meta Quest VR state
  isVRMode: false,
  vrSupported: null, // null = unchecked, true/false
  vrError: null,
  vrMenuOpen: true,
  vrEquipmentId: null,
  setVRMode: (isVRMode) => set({ isVRMode }),
  setVRSupported: (vrSupported) => set({ vrSupported }),
  setVRError: (vrError) => set({ vrError }),
  setVRMenuOpen: (vrMenuOpen) => set({ vrMenuOpen }),
  setVREquipmentId: (vrEquipmentId) => set({ vrEquipmentId }),

  // Active interaction modal / info
  activeInteraction: null,
  setActiveInteraction: (item) => set({ activeInteraction: item }),

  // Interactive Laptop (Lid Open/Close + Move) HUD state
  hoveredLaptopId: null,
  heldLaptopId: null,
  hoveredLaptopOpen: true,
  laptopCanPlace: false,
  setLaptopUIState: (hoveredLaptopId, heldLaptopId, hoveredLaptopOpen = true, laptopCanPlace = false) =>
    set((state) => {
      if (
        state.hoveredLaptopId === hoveredLaptopId &&
        state.heldLaptopId === heldLaptopId &&
        state.hoveredLaptopOpen === hoveredLaptopOpen &&
        state.laptopCanPlace === laptopCanPlace
      ) {
        return state;
      }
      return { hoveredLaptopId, heldLaptopId, hoveredLaptopOpen, laptopCanPlace };
    }),

  // Interactive Sliding Drawer HUD state
  hoveredDrawerId: null,
  hoveredDrawerOpen: false,
  hoveredDrawerLabel: '',
  setDrawerUIState: (hoveredDrawerId, hoveredDrawerOpen, hoveredDrawerLabel = '') =>
    set((state) => {
      if (
        state.hoveredDrawerId === hoveredDrawerId &&
        state.hoveredDrawerOpen === hoveredDrawerOpen &&
        state.hoveredDrawerLabel === hoveredDrawerLabel
      ) {
        return state;
      }
      return { hoveredDrawerId, hoveredDrawerOpen, hoveredDrawerLabel };
    }),

  // Interactive Pegboard Tool / Marker / Duster Pickup HUD state
  hoveredToolId: null,
  heldToolId: null,
  hoveredToolLabel: '',
  heldToolLabel: '',
  heldToolKind: '',
  setToolUIState: (
    hoveredToolId,
    heldToolId,
    hoveredToolLabel = '',
    heldToolLabel = '',
    heldToolKind = ''
  ) =>
    set((state) => {
      if (
        state.hoveredToolId === hoveredToolId &&
        state.heldToolId === heldToolId &&
        state.hoveredToolLabel === hoveredToolLabel &&
        state.heldToolLabel === heldToolLabel &&
        state.heldToolKind === heldToolKind
      ) {
        return state;
      }
      return { hoveredToolId, heldToolId, hoveredToolLabel, heldToolLabel, heldToolKind };
    }),

  // Interactive Chair Grab / Move / Sit / Reset HUD state
  hoveredChairId: null,
  heldChairId: null,
  seatedChairId: null,
  movedChairCount: 0,
  setSeatedChairId: (seatedChairId) => set({ seatedChairId }),
  setChairUIState: (hoveredChairId, heldChairId, movedChairCount) =>
    set((state) => {
      if (
        state.hoveredChairId === hoveredChairId &&
        state.heldChairId === heldChairId &&
        state.movedChairCount === movedChairCount
      ) {
        return state;
      }
      return { hoveredChairId, heldChairId, movedChairCount };
    }),

  // Guided Automated Tour state (works in both PC and VR)
  isTourActive: false,
  tourCaption: '',
  tourRigPos: null,
  tourRigYaw: 0,
  startTour: () => set({ isTourActive: true, viewMode: 'firstPerson', seatedChairId: null, vrMenuOpen: false }),
  stopTour: () => set({ isTourActive: false, tourCaption: '', tourRigPos: null, tourRigYaw: 0 }),
  setTourCaption: (tourCaption) => set((state) => (state.tourCaption === tourCaption ? state : { tourCaption })),
  setTourRigPos: (x, z, yaw = 0) => {
    const s = get();
    if (!s.tourRigPos) s.tourRigPos = [x, z];
    else { s.tourRigPos[0] = x; s.tourRigPos[1] = z; }
    s.tourRigYaw = yaw;
  },

  // Reset player to spawn
  resetPlayer: () => set((state) => ({
    playerPosition: [...CAMPUS_CONFIG.spawn.position],
    playerRotation: 0,
    activeLabId: 'alpha',
    activeZoneId: null,
    isPaused: false,
    teleportNonce: state.teleportNonce + 1
  }))
}));

if (typeof window !== 'undefined') {
  window.__useStore = useStore;
}
