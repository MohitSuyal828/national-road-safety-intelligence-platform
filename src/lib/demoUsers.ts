import type { Profile } from './types';

// Fictional people for DEMO MODE only. They are not real officials and have no real accounts.
export const DEMO_USERS: Profile[] = [
  { id: 'u-admin', name: 'Asha Verma (demo)', email: 'asha.demo@example.invalid', role: 'admin', organisation: 'Demo Programme Office' },
  { id: 'u-coord', name: 'Rohan Mehta (demo)', email: 'rohan.demo@example.invalid', role: 'coordinator', organisation: 'Demo Programme Office' },
  { id: 'u-insp', name: 'Imran Qureshi (demo)', email: 'imran.demo@example.invalid', role: 'inspector', organisation: 'Demo Field Team' },
  { id: 'u-owner1', name: 'Neha Kapoor (demo)', email: 'neha.demo@example.invalid', role: 'action_owner', organisation: 'Demo State Unit' },
  { id: 'u-owner2', name: 'Vikram Rao (demo)', email: 'vikram.demo@example.invalid', role: 'action_owner', organisation: 'Demo District Unit' },
  { id: 'u-verif', name: 'Meera Nair (demo)', email: 'meera.demo@example.invalid', role: 'verifier', organisation: 'Demo Independent Review' },
];
