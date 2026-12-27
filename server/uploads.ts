import express, { type RequestHandler } from 'express';
import { mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

// Swap this object for object storage later.
export const diskStorage = (dir: string) => ({
  put: (name: string, data: Buffer) => writeFile(resolve(dir, name), data),
  serve: () => { mkdirSync(dir, { recursive: true }); return express.static(resolve(dir), { index: false, setHeaders: (r) => r.setHeader('X-Content-Type-Options', 'nosniff') }); },
});
/** Trust the file's bytes, not the declared type. */
export function imageExt(b: Buffer) {
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}
export const rawImage: RequestHandler = express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '2mb' });
export const newName = (ext: string) => `${randomUUID()}.${ext}`;
