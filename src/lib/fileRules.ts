import { MAX_FILE_BYTES_DEMO, MAX_FILE_BYTES_SUPABASE } from './constants';

const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'txt', 'csv', 'doc', 'docx', 'xls', 'xlsx'];
const ALLOWED_MIME_PREFIX = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument', 'application/vnd.ms-excel'];

export interface FileLike { name: string; size: number; type: string }

export function validateFile(f: FileLike, mode: 'demo' | 'supabase'): string | null {
  const max = mode === 'demo' ? MAX_FILE_BYTES_DEMO : MAX_FILE_BYTES_SUPABASE;
  if (f.size <= 0) return `"${f.name}" is empty.`;
  if (f.size > max) return `"${f.name}" is larger than ${Math.round(max / 1024 / 1024)} MB.${mode === 'demo' ? ' Demo mode keeps files in your browser, so the limit is smaller.' : ''}`;
  const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXT.includes(ext)) return `"${f.name}" is not an accepted file type. Use a photo (JPG, PNG, WebP), PDF, text, CSV or Office file.`;
  if (f.type && !ALLOWED_MIME_PREFIX.some((p) => f.type.startsWith(p))) return `"${f.name}" has an unexpected file type (${f.type}).`;
  return null;
}

export function safeFileName(name: string): string {
  const cleaned = name.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-').replace(/\.{2,}/g, '.').slice(0, 100);
  return cleaned || 'file';
}

export function humanSize(n: number): string {
  if (n === 0) return 'placeholder';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
