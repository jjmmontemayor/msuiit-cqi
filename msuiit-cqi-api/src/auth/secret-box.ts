import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

// Reversible encryption for the one secret the app has to show back to its
// owner: the password generated at a first Google sign-in. The key comes from
// JWT_SECRET, so the database alone does not reveal it.
const key = (secret: string) => createHash('sha256').update(secret).digest();

export function seal(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

export function open(sealed: string, secret: string): string | null {
  try {
    const [iv, tag, data] = sealed.split('.').map((p) => Buffer.from(p, 'base64'));
    const decipher = createDecipheriv('aes-256-gcm', key(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
