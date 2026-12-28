const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LICENSE_SALT = 'RIGORLABS-DIMFLEET-2026';
const KEY_REGEX = /^DFPRO-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{4})$/;

function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function computeProKeyTag(g1: string, g2: string): string {
  const hash = fnv1a32(`DFPRO-V1:${g1}-${g2}:${LICENSE_SALT}`);
  const tag20 = (hash ^ (hash >>> 12)) & 0xfffff;
  return [15, 10, 5, 0]
    .map((shift) => ALPHABET[(tag20 >>> shift) & 0x1f])
    .join('');
}

export function normalizeProLicenseKey(raw: string): string {
  return raw.trim().toUpperCase();
}

export function validateProLicenseKey(raw: string): boolean {
  const normalized = normalizeProLicenseKey(raw);
  const match = KEY_REGEX.exec(normalized);
  if (!match) return false;
  const [, g1, g2, g3] = match;
  return computeProKeyTag(g1, g2) === g3;
}
