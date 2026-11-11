import type { Role } from '@/types/domain';

export interface JwtClaims {
  sub: string;
  role: Role;
  name: string;
  email: string;
  exp: number;
  iat: number;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function utf8Encode(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

function utf8Decode(bytes: number[]): string {
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export function base64UrlEncode(input: string | number[]): string {
  const bytes = typeof input === 'string' ? utf8Encode(input) : input;
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '';
    out += i + 2 < bytes.length ? B64[n & 63] : '';
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

export function base64UrlDecode(input: string): string {
  const clean = input.replace(/-/g, '+').replace(/_/g, '/');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    const v = B64.indexOf(ch);
    if (v < 0) continue;
    buffer = (buffer << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return utf8Decode(bytes);
}

export function decodeJwt(token: string): JwtClaims {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Token inválido');
  return JSON.parse(base64UrlDecode(parts[1])) as JwtClaims;
}

export function isExpired(claims: Pick<JwtClaims, 'exp'>, nowMs = Date.now(), skewSeconds = 30): boolean {
  return claims.exp * 1000 <= nowMs + skewSeconds * 1000;
}
