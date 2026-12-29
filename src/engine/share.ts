import type { CarrierPresetId, ShareAuditPayload, SkuRecord, StockBox } from './types';

export const MAX_SHARE_HASH_BYTES = 8192;

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * DF-C6: Encodes ONLY non-sensitive operational packaging data (dimensions, weight, units, padding, custom box sizes).
 * Strictly excludes Pro license keys, email addresses, or any personal data.
 */
export function encodeShareAuditHash(
  carrierId: CarrierPresetId,
  fleetK: 3 | 4 | 5,
  skus: SkuRecord[],
  boxes: StockBox[]
): { ok: true; hash: string; byteLength: number } | { ok: false; error: string; byteLength: number } {
  if (skus.length === 0) {
    return {
      ok: false,
      error: 'Add at least 1 valid SKU before generating a Share Audit Link.',
      byteLength: 0,
    };
  }

  const customBoxes = boxes
    .filter((b) => b.isCustom)
    .map((b) => ({
      code: b.code,
      L: b.lengthIn,
      W: b.widthIn,
      H: b.heightIn,
      cost: b.unitCostUsd,
      tare: b.tareWeightLb,
    }));

  const payload: ShareAuditPayload = {
    v: 1,
    carrierId,
    fleetK,
    skus: skus.map((s) => ({
      sku: s.sku,
      name: s.name,
      L: s.lengthIn,
      W: s.widthIn,
      H: s.heightIn,
      wt: s.actualWeightLb,
      units: Math.round(s.monthlyUnits),
      pad: s.paddingIn,
    })),
    ...(customBoxes.length > 0 ? { customBoxes } : {}),
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  const hash = `#audit=${encoded}`;
  const byteLength = hash.length;

  if (byteLength > MAX_SHARE_HASH_BYTES) {
    return {
      ok: false,
      error: `Catalog is too large for a URL share link (${byteLength.toLocaleString()} bytes > ${MAX_SHARE_HASH_BYTES.toLocaleString()} byte limit). Export a Box-Fleet Spec CSV to share large catalogs.`,
      byteLength,
    };
  }

  return { ok: true, hash, byteLength };
}

export function decodeShareAuditHash(hash: string): {
  carrierId: CarrierPresetId;
  fleetK: 3 | 4 | 5;
  skus: SkuRecord[];
  customBoxes: StockBox[];
} | null {
  if (!hash || !hash.startsWith('#audit=')) return null;
  try {
    const raw = fromBase64Url(hash.slice('#audit='.length));
    const parsed = JSON.parse(raw) as ShareAuditPayload;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.skus) || parsed.skus.length === 0) {
      return null;
    }

    const validCarrier: CarrierPresetId =
      parsed.carrierId === 'usps' || parsed.carrierId === 'amazon_fba' ? parsed.carrierId : 'ups_fedex';
    const validK: 3 | 4 | 5 = parsed.fleetK === 3 || parsed.fleetK === 5 ? parsed.fleetK : 4;

    const skus: SkuRecord[] = parsed.skus
      .slice(0, 200)
      .map((item, idx) => ({
        id: `shared-${idx + 1}`,
        sku: String(item.sku ?? `SKU-${idx + 1}`).slice(0, 64),
        name: String(item.name ?? '').slice(0, 120),
        lengthIn: Number(item.L),
        widthIn: Number(item.W),
        heightIn: Number(item.H),
        actualWeightLb: Number(item.wt),
        monthlyUnits: Math.max(1, Math.round(Number(item.units) || 100)),
        paddingIn: Math.max(0, Number(item.pad) || 0),
      }))
      .filter(
        (s) =>
          Number.isFinite(s.lengthIn) &&
          s.lengthIn >= 0.1 &&
          Number.isFinite(s.widthIn) &&
          s.widthIn >= 0.1 &&
          Number.isFinite(s.heightIn) &&
          s.heightIn >= 0.1 &&
          Number.isFinite(s.actualWeightLb) &&
          s.actualWeightLb >= 0.01
      );

    if (skus.length === 0) return null;

    const customBoxes: StockBox[] = Array.isArray(parsed.customBoxes)
      ? parsed.customBoxes
          .slice(0, 50)
          .map((b) => ({
            code: String(b.code ?? 'CUSTOM').slice(0, 24),
            lengthIn: Number(b.L),
            widthIn: Number(b.W),
            heightIn: Number(b.H),
            unitCostUsd: Math.max(0, Number(b.cost) || 0),
            tareWeightLb: Math.max(0, Number(b.tare) || 0),
            active: true,
            isCustom: true,
            note: 'Shared custom box',
          }))
          .filter(
            (b) =>
              Number.isFinite(b.lengthIn) &&
              b.lengthIn >= 0.5 &&
              Number.isFinite(b.widthIn) &&
              b.widthIn >= 0.5 &&
              Number.isFinite(b.heightIn) &&
              b.heightIn >= 0.5
          )
      : [];

    return { carrierId: validCarrier, fleetK: validK, skus, customBoxes };
  } catch {
    return null;
  }
}
