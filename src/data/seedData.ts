import { ACS_STORAGE_VERSION, buildInitialACSState } from './mockData';
import { ACSState } from '../types/acs';

export { ACS_STORAGE_VERSION };

export const INITIAL_ACS_STATE: ACSState = buildInitialACSState();
