export interface ACSFeatureConfig {
  fx: {
    landing3D: boolean;
    landingParticles: boolean;
    landingCenterpiece: boolean;
    landingPostProcessing: boolean;
    landingIntroSequence: boolean;
    login3D: boolean;
    loginParticles: boolean;
    loginGlassObject: boolean;
    workspaceAmbient3D: boolean;
    cardTilt3D: boolean;
    bell3D: boolean;
    pageTransition3D: boolean;
  };
  notify: {
    realtimeSSE: boolean;
    goldHighlight: boolean;
    goldToast: boolean;
    triageGoldCard: boolean;
    tabBadge: boolean;
    soundChimeDefault: boolean;
    liveDemoModeDefault: boolean;
    studentDeliveryStatus: boolean;
  };
}

export const DEFAULT_ACS_CONFIG: ACSFeatureConfig = {
  fx: {
    landing3D: true,
    landingParticles: true,
    landingCenterpiece: true,
    landingPostProcessing: true,
    landingIntroSequence: true,
    login3D: true,
    loginParticles: true,
    loginGlassObject: true,
    workspaceAmbient3D: true,
    cardTilt3D: true,
    bell3D: true,
    pageTransition3D: true,
  },
  notify: {
    realtimeSSE: true,
    goldHighlight: true,
    goldToast: true,
    triageGoldCard: true,
    tabBadge: true,
    soundChimeDefault: true,
    liveDemoModeDefault: false,
    studentDeliveryStatus: true,
  },
};

const CONFIG_OVERRIDE_STORAGE_KEY = 'acs_feature_flags_v1';

declare global {
  interface Window {
    __ACS_CONFIG__?: Partial<{
      fx: Partial<ACSFeatureConfig['fx']>;
      notify: Partial<ACSFeatureConfig['notify']>;
    }>;
  }
}

function readLocalOverrides(): Partial<ACSFeatureConfig> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CONFIG_OVERRIDE_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<ACSFeatureConfig>;
  } catch {
    return {};
  }
}

export function getACSConfig(): ACSFeatureConfig {
  const stored = readLocalOverrides();
  const runtime = typeof window !== 'undefined' ? window.__ACS_CONFIG__ : undefined;

  return {
    fx: {
      ...DEFAULT_ACS_CONFIG.fx,
      ...(stored.fx ?? {}),
      ...(runtime?.fx ?? {}),
    },
    notify: {
      ...DEFAULT_ACS_CONFIG.notify,
      ...(stored.notify ?? {}),
      ...(runtime?.notify ?? {}),
    },
  };
}

export const config: ACSFeatureConfig = getACSConfig();
