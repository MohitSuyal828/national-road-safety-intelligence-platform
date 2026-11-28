import { useRef, useState } from 'react';
import { ACCEPTED_FILE_TYPES } from '../lib/constants';
import { humanSize, validateFile } from '../lib/fileRules';
import { formatDate } from '../lib/dates';
import type { FilePurpose, FileRecord } from '../lib/types';
import { errorText, useApp } from '../store/AppContext';
import type { UploadScope } from '../repo/types';
import { Badge, Button } from './ui';

export function FileList({ files, empty = 'No files yet.' }: { files: FileRecord[]; empty?: string }) {
  const { repo, db, notify } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  if (files.length === 0) return <p className="text-sm text-ink-soft">{empty}</p>;
  const open = async (f: FileRecord) => {
    setBusy(f.id);
    try {
      const url = await repo.fileUrl(f);
      if (!url) notify('error', f.placeholder ? 'This is a demonstration placeholder with no file content.' : 'This file has no content in this browser.');
      else window.open(url, '_blank', 'noopener');
    } catch (e) { notify('error', errorText(e)); } finally { setBusy(null); }
  };
  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{f.name}</p>
            <p className="text-xs text-ink-soft">{humanSize(f.size)} · added {formatDate(f.uploadedAt)} by {db?.profiles.find((p) => p.id === f.uploadedBy)?.name ?? 'unknown'} {f.placeholder && <Badge tone="amber">placeholder</Badge>}</p>
          </div>
          <Button size="sm" variant="ghost" loading={busy === f.id} onClick={() => open(f)}>Open</Button>
        </li>
      ))}
    </ul>
  );
}

/** Pick files, upload each, report the first problem clearly. */
export function FileUploader({ scope, label = 'Add files', purpose, onUploaded, accept = ACCEPTED_FILE_TYPES }:
  { scope: Omit<UploadScope, 'purpose'>; label?: string; purpose: FilePurpose; onUploaded?: (rec: FileRecord) => void; accept?: string }) {
  const { repo, user, refresh } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (list: FileList | null) => {
    if (!list || !user) return;
    setError(''); setBusy(true);
    try {
      for (const f of Array.from(list)) {
        const err = validateFile(f, repo.mode);
        if (err) { setError(err); break; }
        const rec = await repo.uploadFile(user, f, { ...scope, purpose });
        onUploaded?.(rec);
      }
      await refresh();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div>
      <input ref={input} type="file" multiple accept={accept} className="sr-only" id={`up-${purpose}-${scope.actionId ?? scope.investigationId ?? scope.siteId ?? scope.reportId}`} onChange={(e) => pick(e.target.files)} />
      <Button size="sm" loading={busy} onClick={() => input.current?.click()}>{label}</Button>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
