/**
 * The admin "password" unlocks a GitHub fine-grained token that is stored
 * encrypted in /admin-key.json (AES-256-GCM, key from PBKDF2-SHA256).
 * GitHub itself is what authorizes the writes, so nobody can edit the repo
 * without the password, even though the encrypted blob is public.
 *
 * Same code runs in the browser and in tools/setup-admin.mjs (Node >= 20).
 */

export type Vault = { v: 1; kdf: 'PBKDF2-SHA256'; iterations: number; salt: string; iv: string; data: string };

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealToken(token: string, password: string, iterations = 900_000): Promise<Vault> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(token));
  return { v: 1, kdf: 'PBKDF2-SHA256', iterations, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

/** Throws if the password is wrong (GCM authentication fails). */
export async function openVault(vault: Vault, password: string): Promise<string> {
  const key = await deriveKey(password, unb64(vault.salt), vault.iterations);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.data));
  return dec.decode(plain);
}
