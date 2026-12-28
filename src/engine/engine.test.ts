import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PRESETS,
  DEFAULT_STOCK_BOXES,
  SAMPLE_CATALOGS,
  cloneDefaultBoxes,
  cloneDefaultPresets,
} from './constants';
import {
  evaluateAmazonFba,
  evaluateSku,
  evaluateUpsFedex,
  evaluateUsps,
  runCliffRadar,
  solveOptimalBoxFleet,
  testSixAxisFit,
  validateSku,
} from './calculator';
import {
  buildBoxFleetSpecCsv,
  buildShopifyDimWeightCsv,
  importSkusFromCsv,
  sanitizeCsvCell,
} from './csv';
import { computeProKeyTag, validateProLicenseKey } from './license';
import { decodeShareAuditHash, encodeShareAuditHash } from './share';
import type { SkuRecord, StockBox } from './types';

function makeSkusFromSample(id: 'candle_home' | 'apparel_cushion' | 'amazon_fba'): SkuRecord[] {
  const cat = SAMPLE_CATALOGS.find((c) => c.id === id)!;
  return cat.skus.map((s, idx) => ({ ...s, id: `${id}-${idx + 1}` }));
}

describe('AC-01 & AC-02: Sample Catalogs Exact Verified Math', () => {
  it('Catalog 1 (DTC Candle & Home Goods) matches verified UPS/FedEx monthly spend & $73,152/yr Cliff Radar', () => {
    const skus = makeSkusFromSample('candle_home');
    const boxes = cloneDefaultBoxes();
    const presets = cloneDefaultPresets();

    const evals = skus.map((s) => evaluateSku(s, boxes, 'ups_fedex', presets));
    const totalMonthly = Math.round(evals.reduce((sum, e) => sum + e.monthlyTotalUsd, 0) * 100) / 100;
    expect(totalMonthly).toBe(28215.7);

    // Check per-SKU box assignments and unit landed costs
    expect(evals[0].box.code).toBe('BX-02');
    expect(evals[0].cost.totalLandedParcelCostUsd).toBe(7.25);

    expect(evals[1].box.code).toBe('BX-03');
    expect(evals[1].cost.totalLandedParcelCostUsd).toBe(7.28);

    expect(evals[2].box.code).toBe('BX-15');
    expect(evals[2].cost.billableWeightLb).toBe(14);

    expect(evals[3].box.code).toBe('BX-19');
    expect(evals[3].cost.totalLandedParcelCostUsd).toBe(25.85);

    expect(evals[4].box.code).toBe('BX-25');
    expect(evals[4].cost.flags).toContain('AHS');
    expect(evals[4].cost.totalLandedParcelCostUsd).toBe(67.1);

    // Cliff Radar single-axis totals
    const cliffs = skus.map((s, i) => runCliffRadar(s, evals[i], boxes, 'ups_fedex', presets));
    const byCode = Object.fromEntries(cliffs.map((c) => [c.skuCode, c]));

    expect(byCode['HOM-DIFF-TRIO'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(3672);
    expect(byCode['HOM-VASE-CER'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(18288);
    expect(byCode['HOM-MIR-ARCH'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(51192);

    const totalCliffAnnual =
      Math.round(cliffs.reduce((sum, c) => sum + (c.bestSingleAxis?.estimatedAnnualSavingsUsd ?? 0), 0) * 100) / 100;
    expect(totalCliffAnnual).toBe(73152);
  });

  it('Catalog 2 (Apparel & Cushion DTC) matches verified UPS/FedEx monthly spend & $104,512.80/yr Cliff Radar', () => {
    const skus = makeSkusFromSample('apparel_cushion');
    const boxes = cloneDefaultBoxes();
    const presets = cloneDefaultPresets();

    const evals = skus.map((s) => evaluateSku(s, boxes, 'ups_fedex', presets));
    const totalMonthly = Math.round(evals.reduce((sum, e) => sum + e.monthlyTotalUsd, 0) * 100) / 100;
    expect(totalMonthly).toBe(42982);

    const cliffs = skus.map((s, i) => runCliffRadar(s, evals[i], boxes, 'ups_fedex', presets));
    const byCode = Object.fromEntries(cliffs.map((c) => [c.skuCode, c]));

    expect(byCode['APP-HDY-HVY'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(9460.8);
    expect(byCode['CSH-LUM-20'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(31242);
    expect(byCode['CSH-LUM-20'].bestAnyAxis?.estimatedAnnualSavingsUsd).toBe(51561.6);
    expect(byCode['BED-DUV-KNG'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(63810);

    const totalSingleAxis =
      Math.round(cliffs.reduce((sum, c) => sum + (c.bestSingleAxis?.estimatedAnnualSavingsUsd ?? 0), 0) * 100) / 100;
    expect(totalSingleAxis).toBe(104512.8);
  });

  it('Catalog 3 (Amazon FBA Multi-SKU) matches verified FBA tiers & $40,537.20/yr Cliff Radar', () => {
    const skus = makeSkusFromSample('amazon_fba');
    const boxes = cloneDefaultBoxes();
    const presets = cloneDefaultPresets();

    const evals = skus.map((s) => evaluateSku(s, boxes, 'amazon_fba', presets));
    expect(evals[0].cost.fbaTierName).toBe('Small Standard');
    expect(evals[0].cost.shippingCostUsd).toBe(3.22);

    expect(evals[1].cost.fbaTierName).toBe('Large Standard');
    expect(evals[1].cost.shippingCostUsd).toBe(4.75);

    expect(evals[2].cost.fbaTierName).toBe('Large Standard');
    expect(evals[2].cost.shippingCostUsd).toBe(4.75);

    expect(evals[3].cost.fbaTierName).toBe('Small Bulky');
    expect(evals[3].cost.shippingCostUsd).toBe(9.44);

    expect(evals[4].cost.fbaTierName).toBe('Large Bulky');
    expect(evals[4].cost.shippingCostUsd).toBe(14.93);

    const cliffs = skus.map((s, i) => runCliffRadar(s, evals[i], boxes, 'amazon_fba', presets));
    const byCode = Object.fromEntries(cliffs.map((c) => [c.skuCode, c]));

    expect(byCode['FBA-SIL-MAT'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(17442);
    expect(byCode['FBA-YOG-BLK'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(15624);
    expect(byCode['FBA-PET-GATE'].bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(7471.2);

    const totalFbaCliff =
      Math.round(cliffs.reduce((sum, c) => sum + (c.bestSingleAxis?.estimatedAnnualSavingsUsd ?? 0), 0) * 100) / 100;
    expect(totalFbaCliff).toBe(40537.2);
  });
});

describe('AC-06: 6-Axis 3D Orientation Fit & Padding', () => {
  it('fits (4, 10, 6) inside (10, 6, 4) across all 6 input dimension permutations with 0% void', () => {
    const box: StockBox = {
      code: 'TEST-1064',
      lengthIn: 10,
      widthIn: 6,
      heightIn: 4,
      unitCostUsd: 0.5,
      tareWeightLb: 0.3,
      active: true,
    };

    const perms: Array<[number, number, number]> = [
      [4, 10, 6],
      [4, 6, 10],
      [6, 4, 10],
      [6, 10, 4],
      [10, 4, 6],
      [10, 6, 4],
    ];

    for (const [l, w, h] of perms) {
      const fit = testSixAxisFit(l, w, h, 0, box);
      expect(fit.fits).toBe(true);
      expect(fit.orientedPadded).toEqual([10, 6, 4]);
      expect(fit.airVoidPct).toBeCloseTo(0, 6);
    }

    // Adding 0.5" per-side padding expands required envelope to (11, 7, 5), no longer fits (10, 6, 4)
    const paddedFit = testSixAxisFit(4, 10, 6, 0.5, box);
    expect(paddedFit.fits).toBe(false);
  });
});

describe('AC-07: UPS/FedEx Math, Math.ceil Toggle, AHS & Oversize', () => {
  it('respects Math.ceil per-side toggle on fractional box dimensions', () => {
    const box: StockBox = {
      code: 'FRAC-10',
      lengthIn: 10.1,
      widthIn: 10.1,
      heightIn: 10.1,
      unitCostUsd: 1.0,
      tareWeightLb: 0.5,
      active: true,
    };
    const presetOn = { ...DEFAULT_PRESETS.ups_fedex, roundSidesUp: true };
    const presetOff = { ...DEFAULT_PRESETS.ups_fedex, roundSidesUp: false };

    const resOn = evaluateUpsFedex(1.0, box, presetOn);
    const resOff = evaluateUpsFedex(1.0, box, presetOff);
    // 11^3 = 1331 / 139 = 9.57 -> 10 lb vs 10.1^3 = 1030.301 / 139 = 7.41 -> 8 lb
    expect(resOn.dimWeightLb).toBe(10);
    expect(resOff.dimWeightLb).toBe(8);
  });

  it('triggers AHS (+$24, 40 lb floor) and Oversize (+$160 superseding AHS, 90 lb floor)', () => {
    const ahsBox: StockBox = {
      code: 'AHS-BOX',
      lengthIn: 49,
      widthIn: 10,
      heightIn: 6,
      unitCostUsd: 2.0,
      tareWeightLb: 1.0,
      active: true,
    };
    const ahsRes = evaluateUpsFedex(5, ahsBox, DEFAULT_PRESETS.ups_fedex);
    expect(ahsRes.flags).toContain('AHS');
    expect(ahsRes.surchargeUsd).toBe(24);
    expect(ahsRes.billableWeightLb).toBe(40); // floor enforced over 22 lb DIM

    const oversizeBox: StockBox = {
      code: 'OVS-BOX',
      lengthIn: 40,
      widthIn: 24,
      heightIn: 20, // 19,200 cu in > 17,280
      unitCostUsd: 5.0,
      tareWeightLb: 2.0,
      active: true,
    };
    const ovsRes = evaluateUpsFedex(10, oversizeBox, DEFAULT_PRESETS.ups_fedex);
    expect(ovsRes.flags).toContain('OVERSIZE');
    expect(ovsRes.flags).not.toContain('AHS');
    expect(ovsRes.surchargeUsd).toBe(160); // NOT 184
    expect(ovsRes.billableWeightLb).toBe(139); // 19200/139 = 139 > 90 floor

    // Test 90 lb floor when volume triggers L+G > 130 with smaller volume
    const longThinOversize: StockBox = {
      code: 'LONG-OVS',
      lengthIn: 97,
      widthIn: 6,
      heightIn: 6,
      unitCostUsd: 4.0,
      tareWeightLb: 2.0,
      active: true,
    };
    const longRes = evaluateUpsFedex(5, longThinOversize, DEFAULT_PRESETS.ups_fedex);
    expect(longRes.flags).toContain('OVERSIZE');
    expect(longRes.billableWeightLb).toBe(90);
    expect(longRes.surchargeUsd).toBe(160);
  });
});

describe('AC-08: USPS 1,728 cu in Cliff', () => {
  it('applies no DIM <= 1,728 cu in and triggers 166 DIM above 1,728 cu in; HOM-DIFF-TRIO saves $19,872/yr', () => {
    const bx13 = DEFAULT_STOCK_BOXES.find((b) => b.code === 'BX-13')!;
    const bx15 = DEFAULT_STOCK_BOXES.find((b) => b.code === 'BX-15')!;

    const res13 = evaluateUsps(2.4, bx13, DEFAULT_PRESETS.usps);
    const res15 = evaluateUsps(2.4, bx15, DEFAULT_PRESETS.usps);

    expect(res13.dimWeightLb).toBe(0);
    expect(res13.billableWeightLb).toBe(4); // ceil(2.4 + 0.86) = 4
    expect(res15.dimWeightLb).toBe(12); // ceil(1920 / 166) = 12
    expect(res15.billableWeightLb).toBe(12);

    const skus = makeSkusFromSample('candle_home');
    const diffSku = skus.find((s) => s.sku === 'HOM-DIFF-TRIO')!;
    const baseEval = evaluateSku(diffSku, DEFAULT_STOCK_BOXES, 'usps', DEFAULT_PRESETS);
    const cliff = runCliffRadar(diffSku, baseEval, DEFAULT_STOCK_BOXES, 'usps', DEFAULT_PRESETS);
    expect(cliff.bestSingleAxis?.estimatedAnnualSavingsUsd).toBe(19872);
    expect(cliff.bestSingleAxis?.cliffTypes).toContain('USPS_DIM_EXITED');
  });
});

describe('AC-09: Amazon FBA 5-Tier Engine', () => {
  it('classifies Extra-Large fallback cleanly when >59 in', () => {
    const xlSku: SkuRecord = {
      id: 'xl-1',
      sku: 'FBA-XL-ITEM',
      name: 'Oversize Surfboard',
      lengthIn: 62,
      widthIn: 20,
      heightIn: 5,
      actualWeightLb: 15,
      monthlyUnits: 50,
      paddingIn: 0,
    };
    const res = evaluateAmazonFba(xlSku, DEFAULT_PRESETS.amazon_fba);
    expect(res.fbaTierName).toBe('Extra-Large');
    expect(res.billableWeightLb).toBe(45); // ceil(6200 / 139) = 45
  });
});

describe('AC-10 & AC-11: 25-Box Library & No-Fit Oversize Graceful Fallback', () => {
  it('contains exact 25 stock boxes BX-01..BX-25', () => {
    expect(DEFAULT_STOCK_BOXES).toHaveLength(25);
    expect(DEFAULT_STOCK_BOXES[0].code).toBe('BX-01');
    expect(DEFAULT_STOCK_BOXES[24].code).toBe('BX-25');
  });

  it('handles 65x20x15 SKU with NO_FIT_IN_STOCK_LIBRARY fallback without crashing', () => {
    const hugeSku: SkuRecord = {
      id: 'huge-1',
      sku: 'HUGE-01',
      name: 'Giant Frame',
      lengthIn: 65,
      widthIn: 20,
      heightIn: 15,
      actualWeightLb: 18,
      monthlyUnits: 10,
      paddingIn: 0.5,
    };
    const ev = evaluateSku(hugeSku, DEFAULT_STOCK_BOXES, 'ups_fedex', DEFAULT_PRESETS);
    expect(ev.noStockBoxFit).toBe(true);
    expect(ev.cost.flags).toContain('NO_FIT_IN_STOCK_LIBRARY');
    expect(Number.isFinite(ev.cost.totalLandedParcelCostUsd)).toBe(true);
    expect(ev.cost.totalLandedParcelCostUsd).toBeGreaterThan(0);
  });
});

describe('AC-12: Optimal K in {3, 4, 5} Box Fleet Solver', () => {
  it('returns exact verified Catalog 1 totals for K=3 ($32,613.30), K=4 ($29,060.10), K=5 ($28,215.70)', () => {
    const skus = makeSkusFromSample('candle_home');
    const boxes = cloneDefaultBoxes();
    const presets = cloneDefaultPresets();

    const r3 = solveOptimalBoxFleet(skus, boxes, 'ups_fedex', presets, 3);
    const r4 = solveOptimalBoxFleet(skus, boxes, 'ups_fedex', presets, 4);
    const r5 = solveOptimalBoxFleet(skus, boxes, 'ups_fedex', presets, 5);

    expect(r3.fleetMonthlyTotalUsd).toBe(32613.3);
    expect(r4.fleetMonthlyTotalUsd).toBe(29060.1);
    expect(r5.fleetMonthlyTotalUsd).toBe(28215.7);
    expect(r5.monthlyDeltaVsUnconstrainedUsd).toBe(0);
    expect(r3.selectedBoxes.length).toBeLessThanOrEqual(3);
    expect(r4.selectedBoxes.length).toBeLessThanOrEqual(4);
    expect(r5.selectedBoxes.length).toBeLessThanOrEqual(5);
  });

  it('completes cleanly in <150ms on a 200-SKU Pro catalog', () => {
    const base = makeSkusFromSample('candle_home');
    const largeCatalog: SkuRecord[] = Array.from({ length: 200 }, (_, i) => {
      const tpl = base[i % base.length];
      return {
        ...tpl,
        id: `pro-${i}`,
        sku: `PRO-SKU-${String(i + 1).padStart(3, '0')}`,
        lengthIn: Math.min(47, tpl.lengthIn + (i % 5) * 0.25),
      };
    });
    const t0 = performance.now();
    const res = solveOptimalBoxFleet(largeCatalog, DEFAULT_STOCK_BOXES, 'ups_fedex', DEFAULT_PRESETS, 4);
    const elapsed = performance.now() - t0;
    expect(res.coveredSkuCount).toBe(200);
    expect(res.selectedBoxes.length).toBeLessThanOrEqual(4);
    expect(elapsed).toBeLessThan(150);
  });
});

describe('AC-03 & AC-04: Validation & RFC-4180 CSV Import', () => {
  it('rejects 0, negative, NaN, and out-of-range inline SKU values', () => {
    const bad: SkuRecord = {
      id: 'bad-1',
      sku: '',
      name: 'Invalid',
      lengthIn: 0,
      widthIn: -5,
      heightIn: Number.NaN,
      actualWeightLb: 999,
      monthlyUnits: 0,
      paddingIn: -1,
    };
    const res = validateSku(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.sku).toBeDefined();
    expect(res.errors.lengthIn).toBeDefined();
    expect(res.errors.widthIn).toBeDefined();
    expect(res.errors.heightIn).toBeDefined();
    expect(res.errors.actualWeightLb).toBeDefined();
    expect(res.errors.monthlyUnits).toBeDefined();
    expect(res.errors.paddingIn).toBeDefined();
  });

  it('parses BOM, CRLF, quoted commas, alias headers, and reports malformed row numbers', () => {
    const csv =
      '\uFEFFVariant SKU,Title,Length,Width,Height,Weight,Units,Padding\r\n' +
      'SKU-1,"Candle, 8oz ""Luxury""",4,4,4.5,0.95,500,0.5\r\n' +
      'SKU-BAD,Bad Row,0,-2,abc,1.0,100,0.5\r\n' +
      'SKU-2,Valid Mug,5,5,5,1.2,200,0.25\r\n';

    const res = importSkusFromCsv(csv);
    expect(res.ok).toBe(true);
    expect(res.validSkus).toHaveLength(2);
    expect(res.validSkus[0].name).toBe('Candle, 8oz "Luxury"');
    expect(res.skippedRows).toHaveLength(1);
    expect(res.skippedRows[0].rowNumber).toBe(3);
    expect(res.skippedRows[0].rawSku).toBe('SKU-BAD');
  });
});

describe('AC-15 & DF-C7: Shopify CSV, Box-Fleet CSV & Formula-Injection Sanitization', () => {
  it('neutralizes =, +, -, @, tab, and CR prefixes in both CSV exporters', () => {
    const dangerous: SkuRecord[] = [
      { id: 'd1', sku: '=SUM(1,1)', name: '+1+1', lengthIn: 6, widthIn: 4, heightIn: 4, actualWeightLb: 1, monthlyUnits: 10, paddingIn: 0 },
      { id: 'd2', sku: '-2+3', name: '@cmd', lengthIn: 6, widthIn: 4, heightIn: 4, actualWeightLb: 1, monthlyUnits: 10, paddingIn: 0 },
      { id: 'd3', sku: '\t=1', name: '\r=1', lengthIn: 6, widthIn: 4, heightIn: 4, actualWeightLb: 1, monthlyUnits: 10, paddingIn: 0 },
    ];

    expect(sanitizeCsvCell('=SUM(1,1)')).toBe(`"'=SUM(1,1)"`);
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@cmd')).toBe("'@cmd");
    expect(sanitizeCsvCell('\t=1')).toBe(`"'\t=1"`);
    expect(sanitizeCsvCell('\r=1')).toBe(`"'\r=1"`);

    const evals = dangerous.map((s) => evaluateSku(s, DEFAULT_STOCK_BOXES, 'ups_fedex', DEFAULT_PRESETS));
    const shopifyCsv = buildShopifyDimWeightCsv(evals, true);
    const lines = shopifyCsv.split('\r\n');
    expect(lines[0]).toBe('Handle,Title,Variant SKU,Variant Grams,Variant Weight Unit');
    expect(shopifyCsv).toContain("'+1+1");
    expect(shopifyCsv).toContain(`"'=SUM(1,1)"`);
    expect(shopifyCsv).toContain("'-2+3");
    expect(shopifyCsv).toContain("'@cmd");

    const fleetCsv = buildBoxFleetSpecCsv(evals, {}, 'UPS / FedEx Ground');
    expect(fleetCsv).toContain(`"'=SUM(1,1)"`);
    expect(fleetCsv).toContain("'+1+1");
    expect(fleetCsv).toContain("'-2+3");
    expect(fleetCsv).toContain("'@cmd");
  });

  it('computes exact Shopify Variant Grams = Math.round(billableLb * 453.59237) and unique handles', () => {
    const skus = makeSkusFromSample('candle_home');
    const evals = skus.map((s) => evaluateSku(s, DEFAULT_STOCK_BOXES, 'ups_fedex', DEFAULT_PRESETS));
    const csv = buildShopifyDimWeightCsv(evals, true);
    const rows = csv.split('\r\n');
    expect(rows).toHaveLength(6); // header + 5 SKUs
    // HOM-VASE-CER has 28 lb billable -> Math.round(28 * 453.59237) = 12701
    expect(rows[4]).toContain(',12701,lb');
  });
});

describe('AC-14: Pro License Key Deterministic Checksum', () => {
  it('validates official test keys, trims/uppercases input, and rejects typos or invalid Crockford chars', () => {
    expect(computeProKeyTag('01QA', 'TEST')).toBe('7YPZ');
    expect(validateProLicenseKey('DFPRO-01QA-TEST-7YPZ')).toBe(true);
    expect(validateProLicenseKey('DFPRO-01PR-2026-AP75')).toBe(true);
    expect(validateProLicenseKey('DFPRO-01DM-9K7R-49M0')).toBe(true);
    expect(validateProLicenseKey('  dfpro-01qa-test-7ypz  ')).toBe(true);

    expect(validateProLicenseKey('DFPRO-01QA-TEST-7YPY')).toBe(false);
    expect(validateProLicenseKey('DFPRO-01AL-PHA1-0000')).toBe(false);
    expect(validateProLicenseKey('INVALID')).toBe(false);
  });
});

describe('DF-C6: URL-Hash Share Audit Link Encoding', () => {
  it('round-trips SKUs and custom boxes while excluding license keys or PII', () => {
    const skus = makeSkusFromSample('candle_home');
    const customBox: StockBox = {
      code: 'CUST-121206',
      lengthIn: 12,
      widthIn: 12,
      heightIn: 6,
      unitCostUsd: 1.05,
      tareWeightLb: 0.65,
      active: true,
      isCustom: true,
    };
    const encoded = encodeShareAuditHash('ups_fedex', 4, skus, [...DEFAULT_STOCK_BOXES, customBox]);
    expect(encoded.ok).toBe(true);
    if (encoded.ok) {
      expect(encoded.hash).not.toContain('DFPRO');
      const decoded = decodeShareAuditHash(encoded.hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.carrierId).toBe('ups_fedex');
      expect(decoded!.fleetK).toBe(4);
      expect(decoded!.skus).toHaveLength(5);
      expect(decoded!.customBoxes).toHaveLength(1);
      expect(decoded!.customBoxes[0].code).toBe('CUST-121206');
    }
  });
});
