import type { Db, FileRecord, FilePurpose, Profile } from '../lib/types';
import type { Command } from '../lib/workflow';

export interface UploadScope {
  investigationId?: string | null;
  actionId?: string | null;
  reportId?: string | null;
  siteId?: string | null;
  purpose: FilePurpose;
}

/** One interface, two implementations: browser-only DEMO MODE and Supabase. The UI never knows which. */
export interface Repo {
  mode: 'demo' | 'supabase';
  restoreSession(): Promise<Profile | null>;
  /** DEMO MODE only: sign in as one of the fictional people. */
  demoUsers?(): Profile[];
  signInDemo?(userId: string): Promise<Profile>;
  /** Supabase only. */
  signIn?(email: string, password: string): Promise<Profile>;
  signUp?(email: string, password: string, fullName: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  load(): Promise<Db>;
  dispatch(actor: Profile, cmd: Command): Promise<{ id?: string }>;
  uploadFile(actor: Profile, file: File, scope: UploadScope): Promise<FileRecord>;
  /** Returns a URL the browser can open, or null when the file has no content (demonstration placeholder). */
  fileUrl(rec: FileRecord): Promise<string | null>;
  resetDemo?(kind: 'sample' | 'empty'): Promise<void>;
}
