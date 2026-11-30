import { ACS_STORAGE_VERSION, INITIAL_ACS_STATE } from '../data/seedData';
import { ACSState } from '../types/acs';

const STORAGE_KEY = 'acs_enterprise_state_v1';

export function loadACSState(): ACSState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ACS_STATE));
      return INITIAL_ACS_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<ACSState>;
    if (!parsed || parsed.version !== ACS_STORAGE_VERSION) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ACS_STATE));
      return INITIAL_ACS_STATE;
    }
    return {
      ...INITIAL_ACS_STATE,
      ...parsed,
      courses: parsed.courses?.length ? parsed.courses : INITIAL_ACS_STATE.courses,
      faculty: parsed.faculty?.length ? parsed.faculty : INITIAL_ACS_STATE.faculty,
      doubts: Array.isArray(parsed.doubts) ? parsed.doubts : INITIAL_ACS_STATE.doubts,
      slots: Array.isArray(parsed.slots) ? parsed.slots : INITIAL_ACS_STATE.slots,
      digests: Array.isArray(parsed.digests) ? parsed.digests : INITIAL_ACS_STATE.digests,
      weeklyDigests: Array.isArray(parsed.weeklyDigests)
        ? parsed.weeklyDigests
        : INITIAL_ACS_STATE.weeklyDigests,
      announcements: Array.isArray(parsed.announcements)
        ? parsed.announcements
        : INITIAL_ACS_STATE.announcements,
      thankYouNotes: Array.isArray(parsed.thankYouNotes)
        ? parsed.thankYouNotes
        : INITIAL_ACS_STATE.thankYouNotes,
    };
  } catch {
    return INITIAL_ACS_STATE;
  }
}

export function saveACSState(state: ACSState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

export function resetACSState(): ACSState {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_ACS_STATE));
  } catch {
    // Ignore storage quota errors
  }
  return INITIAL_ACS_STATE;
}
