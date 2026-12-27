import { randomUUID } from 'node:crypto';
import { imageExt } from './uploads';

export const STORAGE_BUCKETS = {
  posters: 'opportunity-posters',       // public
  organizations: 'organization-assets', // public
  evidence: 'private-member-evidence',  // private (signed URLs only)
  committee: 'private-committee-docs',  // private (signed URLs only)
} as const;

export type BucketKind = keyof typeof STORAGE_BUCKETS;

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
}

export function getSupabaseConfig(): SupabaseStorageConfig | null {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey || serviceRoleKey.includes('YOUR_SUPABASE')) return null;
  return { url, serviceRoleKey };
}

/**
 * Zero-dependency Supabase Storage REST adapter using Node built-in fetch.
 * Keeps SUPABASE_SERVICE_ROLE_KEY strictly server-side.
 * Private buckets NEVER return public URLs; use createSignedUrl().
 */
export function createSupabaseStorage(cfg: SupabaseStorageConfig) {
  const headers = (extra: Record<string, string> = {}) => ({
    Authorization: `Bearer ${cfg.serviceRoleKey}`,
    apikey: cfg.serviceRoleKey,
    ...extra,
  });

  const safeObjectPath = (ext: string, ownerId: number) =>
    `${ownerId}/${randomUUID()}.${ext}`;

  return {
    async uploadImage(bucket: BucketKind, data: Buffer, ownerId: number, maxBytes = 2 * 1024 * 1024) {
      if (data.length > maxBytes) throw new Error('File exceeds maximum allowed size (2 MB).');
      const ext = imageExt(data);
      if (!ext) throw new Error('Only PNG, JPEG, or WebP images are permitted.');
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const bucketName = STORAGE_BUCKETS[bucket];
      const objectPath = safeObjectPath(ext, ownerId);

      const res = await fetch(`${cfg.url}/storage/v1/object/${bucketName}/${objectPath}`, {
        method: 'POST',
        headers: headers({ 'Content-Type': mime, 'x-upsert': 'false' }),
        body: new Uint8Array(data),
      });
      if (!res.ok) {
        throw new Error(`Supabase upload failed (HTTP ${res.status}).`);
      }

      const isPublic = bucket === 'posters' || bucket === 'organizations';
      return {
        bucket: bucketName,
        path: objectPath,
        url: isPublic ? `${cfg.url}/storage/v1/object/public/${bucketName}/${objectPath}` : null,
      };
    },

    async createSignedUrl(bucket: 'evidence' | 'committee', objectPath: string, expiresInSeconds = 300) {
      if (objectPath.includes('..')) throw new Error('Invalid object path.');
      const bucketName = STORAGE_BUCKETS[bucket];
      const res = await fetch(`${cfg.url}/storage/v1/object/sign/${bucketName}/${objectPath}`, {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      });
      if (!res.ok) {
        throw new Error(`Unable to generate signed URL (HTTP ${res.status}).`);
      }
      const json = (await res.json()) as { signedURL?: string };
      if (!json.signedURL) throw new Error('Supabase did not return a signed URL.');
      return `${cfg.url}/storage/v1${json.signedURL}`;
    },

    async remove(bucket: BucketKind, objectPath: string) {
      if (objectPath.includes('..')) throw new Error('Invalid object path.');
      const bucketName = STORAGE_BUCKETS[bucket];
      const res = await fetch(`${cfg.url}/storage/v1/object/${bucketName}/${objectPath}`, {
        method: 'DELETE',
        headers: headers(),
      });
      if (!res.ok && res.status !== 404) {
        throw new Error(`Supabase delete failed (HTTP ${res.status}).`);
      }
      return { ok: true };
    },
  };
}
