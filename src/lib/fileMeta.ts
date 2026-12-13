export interface FileMeta { n: string; t: string; s: number; kind?: "gif" }

const KEY = "#pulse-file=";

export function withFileMeta(url: string, meta: FileMeta) {
  return url + KEY + encodeURIComponent(JSON.stringify(meta));
}

export function parseFileMeta(url: string | null | undefined): FileMeta | null {
  if (!url) return null;
  const i = url.indexOf(KEY);
  if (i < 0) return null;
  try { return JSON.parse(decodeURIComponent(url.slice(i + KEY.length))); } catch { return null; }
}

export function stripFileMeta(url: string) {
  const i = url.indexOf(KEY);
  return i < 0 ? url : url.slice(0, i);
}

export function formatBytes(b: number) {
  if (!b) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0; let v = b;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i ? 1 : 0)} ${u[i]}`;
}
