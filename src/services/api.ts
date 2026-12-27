export interface User { id: number; email: string; role: 'user' | 'partner' | 'admin'; email_verified?: boolean }
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || json === null) throw new ApiError(res.status, json?.error ?? 'The server is unavailable.');
  return json as T;
}
