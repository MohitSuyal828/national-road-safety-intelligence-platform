import { DEMO_USERS } from '../lib/demoUsers';
import { validateFile, safeFileName } from '../lib/fileRules';
import { buildDemoDb } from '../lib/seed';
import { emptyDb, type Db, type FileRecord, type Profile } from '../lib/types';
import { applyCommand, WorkflowError, type Command } from '../lib/workflow';
import { clearBlobs, getBlob, putBlob } from './blobStore';
import type { Repo, UploadScope } from './types';

const DB_KEY = 'rsad.demo.v1';
const USER_KEY = 'rsad.demo.user';

// localStorage can be missing (private mode) or full. Fall back to memory with a clear error on quota problems.
let memoryDb: string | null = null;
let memoryUser: string | null = null;
const store = {
  get(k: string): string | null {
    try { return globalThis.localStorage?.getItem(k) ?? (k === DB_KEY ? memoryDb : memoryUser); } catch { return k === DB_KEY ? memoryDb : memoryUser; }
  },
  set(k: string, v: string) {
    try { globalThis.localStorage.setItem(k, v); } catch (e) {
      if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
        throw new WorkflowError('state', 'Your browser storage is full. Reset the demo data or remove some files.');
      }
      if (k === DB_KEY) memoryDb = v; else memoryUser = v;
    }
  },
  del(k: string) { try { globalThis.localStorage?.removeItem(k); } catch { /* ignore */ } if (k === DB_KEY) memoryDb = null; else memoryUser = null; },
};

const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`);

function readDb(): Db {
  const raw = store.get(DB_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Db;
      if (parsed.version === 1) return parsed;
    } catch { /* fall through to reseed */ }
  }
  const fresh = buildDemoDb();
  store.set(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

export function createDemoRepo(): Repo {
  return {
    mode: 'demo',
    demoUsers: () => DEMO_USERS,
    async restoreSession() {
      const id = store.get(USER_KEY);
      return DEMO_USERS.find((u) => u.id === id) ?? null;
    },
    async signInDemo(userId) {
      const u = DEMO_USERS.find((x) => x.id === userId);
      if (!u) throw new WorkflowError('not_found', 'Unknown demo user.');
      store.set(USER_KEY, u.id);
      return u;
    },
    async signOut() { store.del(USER_KEY); },
    async load() { return readDb(); },
    async dispatch(actor, cmd: Command) {
      const db = readDb();
      const r = applyCommand(db, actor, cmd, { now: new Date(), newId, isDemo: true });
      if (r.db !== db) store.set(DB_KEY, JSON.stringify(r.db));
      return { id: r.id };
    },
    async uploadFile(actor: Profile, file: File, scope: UploadScope): Promise<FileRecord> {
      const err = validateFile(file, 'demo');
      if (err) throw new WorkflowError('invalid', err);
      const id = newId();
      await putBlob(id, file);
      const storagePath = `demo/${id}/${safeFileName(file.name)}`;
      const before = readDb();
      try {
        const r = applyCommand(before, actor, {
          type: 'file.add',
          file: { id, investigationId: scope.investigationId, actionId: scope.actionId, reportId: scope.reportId, siteId: scope.siteId,
            name: file.name, mime: file.type, size: file.size, purpose: scope.purpose, storagePath },
        }, { now: new Date(), newId, isDemo: true });
        store.set(DB_KEY, JSON.stringify(r.db));
        return r.db.files.find((f) => f.id === id)!;
      } catch (e) {
        // Do not leave an orphan blob if the record was refused
        throw e;
      }
    },
    async fileUrl(rec) {
      if (rec.placeholder) return null;
      const b = await getBlob(rec.id);
      return b ? URL.createObjectURL(b) : null;
    },
    async resetDemo(kind) {
      await clearBlobs();
      store.set(DB_KEY, JSON.stringify(kind === 'sample' ? buildDemoDb() : emptyDb(DEMO_USERS)));
    },
  };
}
