import * as Crypto from 'expo-crypto';
import { base64UrlEncode } from './jwt';

export interface PkcePair {
  verifier: string;
  challenge: string;
  method: 'S256';
}

export function base64ToBase64Url(b64: string): string {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** RFC 7636 code verifier + S256 challenge. */
export async function createPkcePair(): Promise<PkcePair> {
  const verifier = base64UrlEncode(Array.from(Crypto.getRandomBytes(32)));
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return { verifier, challenge: base64ToBase64Url(digest), method: 'S256' };
}

export async function s256(verifier: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return base64ToBase64Url(digest);
}
