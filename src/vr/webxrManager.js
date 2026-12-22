import { useStore } from '../store/useStore';

const UNSUPPORTED_MSG =
  'VR mode is not supported on this device. Please open this website using Meta Quest Browser.';

let activeXRSession = null;
let boundGL = null;
let savedQualityBeforeVR = null;

/**
 * Checks whether the current browser supports WebXR immersive-vr.
 */
export async function checkWebXRSupport() {
  if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
    useStore.getState().setVRSupported(false);
    return false;
  }
  try {
    const supported = await navigator.xr.isSessionSupported('immersive-vr');
    useStore.getState().setVRSupported(Boolean(supported));
    return Boolean(supported);
  } catch {
    useStore.getState().setVRSupported(false);
    return false;
  }
}

export function registerXRRenderer(gl) {
  boundGL = gl;
}

export function getActiveXRSession() {
  return activeXRSession;
}

/**
 * Requests a genuine WebXR immersive-vr session and binds it to the Three.js WebGLRenderer.
 * Must be called directly from a user gesture (ENTER VR button click).
 */
export async function enterVRSession(glOverride = null) {
  const store = useStore.getState();
  store.setVRError(null);

  if (activeXRSession) {
    return { ok: true, session: activeXRSession };
  }

  if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
    store.setVRSupported(false);
    store.setVRError(UNSUPPORTED_MSG);
    return { ok: false, error: UNSUPPORTED_MSG };
  }

  let supported = false;
  try {
    supported = await navigator.xr.isSessionSupported('immersive-vr');
  } catch {
    supported = false;
  }

  store.setVRSupported(supported);
  if (!supported) {
    store.setVRError(UNSUPPORTED_MSG);
    return { ok: false, error: UNSUPPORTED_MSG };
  }

  const gl = glOverride || boundGL;
  if (!gl) {
    const err = '3D WebGL renderer is still initializing. Please try ENTER VR again in a moment.';
    store.setVRError(err);
    return { ok: false, error: err };
  }

  try {
    // Exit pointer lock before entering XR so desktop cursor state is clean
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    });

    activeXRSession = session;

    // Quest standalone performance optimization: disable expensive shadow passes in VR
    savedQualityBeforeVR = store.quality;
    if (gl.shadowMap) {
      gl.shadowMap.enabled = false;
    }

    gl.xr.enabled = true;
    gl.xr.setReferenceSpaceType('local-floor');
    if (typeof gl.xr.setFramebufferScaleFactor === 'function') {
      gl.xr.setFramebufferScaleFactor(1.0);
    }

    const handleSessionEnd = () => {
      session.removeEventListener('end', handleSessionEnd);
      activeXRSession = null;

      if (gl.xr) {
        gl.xr.enabled = false;
      }
      if (gl.shadowMap && savedQualityBeforeVR !== 'low') {
        gl.shadowMap.enabled = true;
        gl.shadowMap.needsUpdate = true;
      }
      savedQualityBeforeVR = null;

      const s = useStore.getState();
      s.setVRMode(false);
      s.setVREquipmentId(null);
      s.setVRMenuOpen(true);
    };

    session.addEventListener('end', handleSessionEnd);

    await gl.xr.setSession(session);

    store.setViewMode('firstPerson');
    store.setShowCeiling(true);
    store.setActiveInteraction(null);
    store.setVRMenuOpen(true);
    store.setVRMode(true);

    return { ok: true, session };
  } catch (err) {
    activeXRSession = null;
    if (gl.xr) gl.xr.enabled = false;

    const msg =
      err?.name === 'NotAllowedError'
        ? 'VR permission was denied. Please allow immersive VR access in Meta Quest Browser and try again.'
        : err?.name === 'NotSupportedError'
          ? UNSUPPORTED_MSG
          : `Unable to start VR session: ${err?.message || 'Unknown WebXR error'}`;

    store.setVRError(msg);
    store.setVRMode(false);
    return { ok: false, error: msg };
  }
}

/**
 * Cleanly ends the active WebXR session and restores Normal Mode without reloading the page.
 */
export async function exitVRSession() {
  if (!activeXRSession) {
    useStore.getState().setVRMode(false);
    return;
  }
  try {
    await activeXRSession.end();
  } catch {
    activeXRSession = null;
    useStore.getState().setVRMode(false);
  }
}
