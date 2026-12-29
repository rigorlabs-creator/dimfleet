import type {
  AllPresets,
  AmazonFbaPreset,
  CarrierCostBreakdown,
  CarrierPresetId,
  CliffCandidate,
  CliffType,
  FleetBoxAssignment,
  FleetSolverResult,
  OrientationFitResult,
  SkuCliffResult,
  SkuEvaluation,
  SkuFieldErrors,
  SkuRecord,
  SkuValidationResult,
  StockBox,
  SurchargeFlag,
  TrimAxis,
  UpsFedexPreset,
  UspsPreset,
} from './types';

const EPS = 1e-9;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function sortDimsDesc(a: number, b: number, c: number): [number, number, number] {
  const arr = [a, b, c].sort((x, y) => y - x);
  return [arr[0], arr[1], arr[2]];
}

export function normalizeBoxDims(box: StockBox): StockBox {
  const [lengthIn, widthIn, heightIn] = sortDimsDesc(box.lengthIn, box.widthIn, box.heightIn);
  return { ...box, lengthIn, widthIn, heightIn };
}

export function validateSku(sku: SkuRecord, allSkus?: SkuRecord[]): SkuValidationResult {
  const errors: SkuFieldErrors = {};
  const warnings: string[] = [];

  const trimmedSku = sku.sku.trim();
  if (trimmedSku.length < 1 || trimmedSku.length > 64) {
    errors.sku = 'SKU must be 1–64 characters';
  }
  if (sku.name.trim().length > 120) {
    errors.name = 'Name max 120 characters';
  }
  if (!Number.isFinite(sku.lengthIn) || sku.lengthIn < 0.1 || sku.lengthIn > 120) {
    errors.lengthIn = 'Length must be between 0.1 and 120 in';
  }
  if (!Number.isFinite(sku.widthIn) || sku.widthIn < 0.1 || sku.widthIn > 120) {
    errors.widthIn = 'Width must be between 0.1 and 120 in';
  }
  if (!Number.isFinite(sku.heightIn) || sku.heightIn < 0.1 || sku.heightIn > 120) {
    errors.heightIn = 'Height must be between 0.1 and 120 in';
  }
  if (!Number.isFinite(sku.actualWeightLb) || sku.actualWeightLb < 0.01 || sku.actualWeightLb > 500) {
    errors.actualWeightLb = 'Weight must be between 0.01 and 500 lb';
  }
  if (!Number.isFinite(sku.monthlyUnits) || sku.monthlyUnits < 1 || sku.monthlyUnits > 1_000_000) {
    errors.monthlyUnits = 'Monthly units must be 1–1,000,000';
  }
  if (!Number.isFinite(sku.paddingIn) || sku.paddingIn < 0 || sku.paddingIn > 12) {
    errors.paddingIn = 'Padding must be between 0 and 12 in';
  }

  if (allSkus && trimmedSku.length > 0) {
    const dupCount = allSkus.filter((item) => item.sku.trim().toLowerCase() === trimmedSku.toLowerCase()).length;
    if (dupCount > 1) {
      warnings.push('Duplicate SKU code');
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

interface PermSpec {
  idx: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2];
  label: string;
}

const SIX_PERMUTATIONS: PermSpec[] = [
  { idx: [0, 1, 2], label: 'L×W×H (0°)' },
  { idx: [0, 2, 1], label: 'L×H×W (90° X)' },
  { idx: [1, 0, 2], label: 'W×L×H (90° Z)' },
  { idx: [1, 2, 0], label: 'W×H×L (90° Y/Z)' },
  { idx: [2, 0, 1], label: 'H×L×W (90° X/Z)' },
  { idx: [2, 1, 0], label: 'H×W×L (90° Y)' },
];

export function testSixAxisFit(
  productL: number,
  productW: number,
  productH: number,
  paddingIn: number,
  rawBox: StockBox
): OrientationFitResult {
  const box = normalizeBoxDims(rawBox);
  const req: [number, number, number] = [
    productL + 2 * paddingIn,
    productW + 2 * paddingIn,
    productH + 2 * paddingIn,
  ];
  const prod: [number, number, number] = [productL, productW, productH];

  const boxVolIn3 = box.lengthIn * box.widthIn * box.heightIn;
  const productVolIn3 = productL * productW * productH;
  const paddedVolIn3 = req[0] * req[1] * req[2];

  const fitting: Array<{
    perm: PermSpec;
    orientedPadded: [number, number, number];
    orientedProduct: [number, number, number];
    isSortedDesc: boolean;
  }> = [];

  for (const perm of SIX_PERMUTATIONS) {
    const [i0, i1, i2] = perm.idx;
    const oL = req[i0];
    const oW = req[i1];
    const oH = req[i2];
    if (oL <= box.lengthIn + EPS && oW <= box.widthIn + EPS && oH <= box.heightIn + EPS) {
      const isSortedDesc = oL >= oW - EPS && oW >= oH - EPS;
      fitting.push({
        perm,
        orientedPadded: [oL, oW, oH],
        orientedProduct: [prod[i0], prod[i1], prod[i2]],
        isSortedDesc,
      });
    }
  }

  if (fitting.length === 0) {
    return {
      fits: false,
      orientedPadded: sortDimsDesc(req[0], req[1], req[2]),
      orientedProduct: sortDimsDesc(productL, productW, productH),
      rotationLabel: 'No Fit',
      boxVolIn3,
      productVolIn3,
      paddedVolIn3,
      airVoidPct: 0,
      slackVoidPct: 0,
      clearances: [box.lengthIn - req[0], box.widthIn - req[1], box.heightIn - req[2]],
    };
  }

  // Deterministic preference: sorted-axis alignment (oL >= oW >= oH) first
  fitting.sort((a, b) => {
    if (a.isSortedDesc !== b.isSortedDesc) return a.isSortedDesc ? -1 : 1;
    // Secondary: largest oL first, then oW
    if (Math.abs(a.orientedPadded[0] - b.orientedPadded[0]) > EPS) {
      return b.orientedPadded[0] - a.orientedPadded[0];
    }
    return b.orientedPadded[1] - a.orientedPadded[1];
  });

  const best = fitting[0];
  const airVoidPct = boxVolIn3 > 0 ? Math.max(0, (1 - productVolIn3 / boxVolIn3) * 100) : 0;
  const slackVoidPct = boxVolIn3 > 0 ? Math.max(0, (1 - paddedVolIn3 / boxVolIn3) * 100) : 0;

  return {
    fits: true,
    orientedPadded: best.orientedPadded,
    orientedProduct: best.orientedProduct,
    rotationLabel: best.perm.label,
    boxVolIn3,
    productVolIn3,
    paddedVolIn3,
    airVoidPct,
    slackVoidPct,
    clearances: [
      Math.max(0, box.lengthIn - best.orientedPadded[0]),
      Math.max(0, box.widthIn - best.orientedPadded[1]),
      Math.max(0, box.heightIn - best.orientedPadded[2]),
    ],
  };
}

export function evaluateUpsFedex(
  actualWeightLb: number,
  box: StockBox,
  preset: UpsFedexPreset
): CarrierCostBreakdown {
  const rawDims = preset.roundSidesUp
    ? [Math.ceil(box.lengthIn - EPS), Math.ceil(box.widthIn - EPS), Math.ceil(box.heightIn - EPS)]
    : [box.lengthIn, box.widthIn, box.heightIn];
  const [d1, d2, d3] = sortDimsDesc(rawDims[0], rawDims[1], rawDims[2]);

  const billedVolIn3 = d1 * d2 * d3;
  const lengthPlusGirthIn = d1 + 2 * (d2 + d3);

  const grossWeightLb = Math.ceil(actualWeightLb + box.tareWeightLb - EPS);
  const safeDivisor = Math.max(1, preset.dimDivisor);
  const dimWeightLb = Math.ceil(billedVolIn3 / safeDivisor - EPS);
  let billableWeightLb = Math.max(grossWeightLb, dimWeightLb);

  const flags: SurchargeFlag[] = [];
  const flagDetails: string[] = [];

  const isOversize =
    lengthPlusGirthIn > preset.oversizeMaxLengthPlusGirthIn + EPS ||
    d1 > preset.oversizeMaxLongestIn + EPS ||
    billedVolIn3 > preset.oversizeMaxCubicVolIn3 + EPS;

  const isAhs =
    !isOversize &&
    (d1 > preset.ahsMaxLongestIn + EPS ||
      d2 > preset.ahsMaxSecondIn + EPS ||
      lengthPlusGirthIn > preset.ahsMaxLengthPlusGirthIn + EPS ||
      billedVolIn3 > preset.ahsMaxCubicVolIn3 + EPS);

  let surchargeUsd = 0;

  if (isOversize) {
    surchargeUsd = preset.oversizeSurchargeUsd;
    billableWeightLb = Math.max(billableWeightLb, preset.oversizeMinBillableLb);
    flags.push('OVERSIZE');
    if (d1 > preset.oversizeMaxLongestIn + EPS) flagDetails.push(`>${preset.oversizeMaxLongestIn}" L`);
    if (lengthPlusGirthIn > preset.oversizeMaxLengthPlusGirthIn + EPS) {
      flagDetails.push(`>${preset.oversizeMaxLengthPlusGirthIn}" L+G`);
    }
    if (billedVolIn3 > preset.oversizeMaxCubicVolIn3 + EPS) {
      flagDetails.push(`>${preset.oversizeMaxCubicVolIn3.toLocaleString()} cu in`);
    }
  } else if (isAhs) {
    surchargeUsd = preset.ahsSurchargeUsd;
    billableWeightLb = Math.max(billableWeightLb, preset.ahsMinBillableLb);
    flags.push('AHS');
    if (d1 > preset.ahsMaxLongestIn + EPS) flagDetails.push(`>${preset.ahsMaxLongestIn}" L`);
    if (d2 > preset.ahsMaxSecondIn + EPS) flagDetails.push(`>${preset.ahsMaxSecondIn}" 2nd`);
    if (lengthPlusGirthIn > preset.ahsMaxLengthPlusGirthIn + EPS) {
      flagDetails.push(`>${preset.ahsMaxLengthPlusGirthIn}" L+G`);
    }
    if (billedVolIn3 > preset.ahsMaxCubicVolIn3 + EPS) {
      flagDetails.push(`>${preset.ahsMaxCubicVolIn3.toLocaleString()} cu in`);
    }
  }

  const shippingCostUsd = round2(preset.baseFeeUsd + billableWeightLb * preset.ratePerLbUsd + surchargeUsd);
  const boxCostUsd = round2(box.unitCostUsd);
  const totalLandedParcelCostUsd = round2(shippingCostUsd + boxCostUsd);

  return {
    carrierId: 'ups_fedex',
    billedDims: [d1, d2, d3],
    billedVolIn3,
    lengthPlusGirthIn,
    grossWeightLb,
    dimWeightLb,
    billableWeightLb,
    isDimDriven: billableWeightLb > grossWeightLb,
    surchargeUsd,
    shippingCostUsd,
    boxCostUsd,
    totalLandedParcelCostUsd,
    flags,
    flagDetails,
  };
}

export function evaluateUsps(
  actualWeightLb: number,
  box: StockBox,
  preset: UspsPreset
): CarrierCostBreakdown {
  const rawDims = preset.roundSidesUp
    ? [Math.ceil(box.lengthIn - EPS), Math.ceil(box.widthIn - EPS), Math.ceil(box.heightIn - EPS)]
    : [box.lengthIn, box.widthIn, box.heightIn];
  const [d1, d2, d3] = sortDimsDesc(rawDims[0], rawDims[1], rawDims[2]);

  const billedVolIn3 = d1 * d2 * d3;
  const lengthPlusGirthIn = d1 + 2 * (d2 + d3);

  const dimApplies = billedVolIn3 > preset.dimMinVolumeIn3 + EPS;
  const safeDivisor = Math.max(1, preset.dimDivisor);
  const dimWeightLb = dimApplies ? Math.ceil(billedVolIn3 / safeDivisor - EPS) : 0;
  const grossWeightLb = Math.ceil(actualWeightLb + box.tareWeightLb - EPS);
  const billableWeightLb = Math.max(grossWeightLb, dimWeightLb);

  const flags: SurchargeFlag[] = [];
  const flagDetails: string[] = [];

  if (dimApplies) {
    flags.push('USPS_DIM');
    flagDetails.push(`>${preset.dimMinVolumeIn3.toLocaleString()} cu in DIM`);
  }

  let lenFee = 0;
  if (d1 > preset.nonstandardLen2In + EPS) {
    lenFee = preset.nonstandardLen2FeeUsd;
    flags.push('USPS_LEN_30');
    flagDetails.push(`>${preset.nonstandardLen2In}" L`);
  } else if (d1 > preset.nonstandardLen1In + EPS) {
    lenFee = preset.nonstandardLen1FeeUsd;
    flags.push('USPS_LEN_22');
    flagDetails.push(`>${preset.nonstandardLen1In}" L`);
  }

  let volFee = 0;
  if (billedVolIn3 > preset.nonstandardVolIn3 + EPS) {
    volFee = preset.nonstandardVolFeeUsd;
    flags.push('USPS_VOL_2CUFT');
    flagDetails.push(`>${preset.nonstandardVolIn3.toLocaleString()} cu in`);
  }

  const surchargeUsd = round2(lenFee + volFee);
  const shippingCostUsd = round2(preset.baseFeeUsd + billableWeightLb * preset.ratePerLbUsd + surchargeUsd);
  const boxCostUsd = round2(box.unitCostUsd);
  const totalLandedParcelCostUsd = round2(shippingCostUsd + boxCostUsd);

  return {
    carrierId: 'usps',
    billedDims: [d1, d2, d3],
    billedVolIn3,
    lengthPlusGirthIn,
    grossWeightLb,
    dimWeightLb,
    billableWeightLb,
    isDimDriven: dimApplies && dimWeightLb > grossWeightLb,
    surchargeUsd,
    shippingCostUsd,
    boxCostUsd,
    totalLandedParcelCostUsd,
    flags,
    flagDetails,
  };
}

export function evaluateAmazonFba(
  sku: SkuRecord,
  preset: AmazonFbaPreset,
  boxOverride?: StockBox
): CarrierCostBreakdown {
  const sourceDims = boxOverride
    ? [boxOverride.lengthIn, boxOverride.widthIn, boxOverride.heightIn]
    : [sku.lengthIn + 2 * sku.paddingIn, sku.widthIn + 2 * sku.paddingIn, sku.heightIn + 2 * sku.paddingIn];

  const evalDims = preset.fbaRoundSidesUp
    ? [Math.ceil(sourceDims[0] - EPS), Math.ceil(sourceDims[1] - EPS), Math.ceil(sourceDims[2] - EPS)]
    : sourceDims;

  const [d1, d2, d3] = sortDimsDesc(evalDims[0], evalDims[1], evalDims[2]);
  const billedVolIn3 = d1 * d2 * d3;
  const lengthPlusGirthIn = d1 + 2 * (d2 + d3);
  const safeDivisor = Math.max(1, preset.fbaDimDivisor);
  const rawDimLb = billedVolIn3 / safeDivisor;
  const actualWeightLb = sku.actualWeightLb + (boxOverride ? boxOverride.tareWeightLb : 0);
  const maxRawWt = Math.max(actualWeightLb, rawDimLb);

  const [smallStd, largeStd, smallBulky, largeBulky, extraLarge] = preset.tiers;

  let tierName = extraLarge.name;
  let billableWeightLb = Math.ceil((actualWeightLb >= 150 ? actualWeightLb : maxRawWt) - EPS);
  let shippingCostUsd = round2(extraLarge.baseFeeUsd + Math.max(0, billableWeightLb - 1) * extraLarge.incrementalPerLbUsd);

  if (
    d1 <= (smallStd.maxLongestIn ?? 15) + EPS &&
    d2 <= (smallStd.maxMedianIn ?? 12) + EPS &&
    d3 <= (smallStd.maxShortestIn ?? 0.75) + EPS &&
    actualWeightLb <= (smallStd.maxWeightLb ?? 1.0) + EPS
  ) {
    tierName = smallStd.name;
    billableWeightLb = round2(actualWeightLb);
    shippingCostUsd = round2(smallStd.baseFeeUsd + Math.max(0, billableWeightLb - 1) * smallStd.incrementalPerLbUsd);
  } else if (
    d1 <= (largeStd.maxLongestIn ?? 18) + EPS &&
    d2 <= (largeStd.maxMedianIn ?? 14) + EPS &&
    d3 <= (largeStd.maxShortestIn ?? 8) + EPS &&
    maxRawWt <= (largeStd.maxWeightLb ?? 20) + EPS
  ) {
    tierName = largeStd.name;
    const rawBill = actualWeightLb <= 1 + EPS && rawDimLb <= 1 + EPS ? actualWeightLb : maxRawWt;
    billableWeightLb =
      rawBill <= 3.0 + EPS ? Math.ceil(rawBill * 4 - EPS) / 4 : Math.ceil(rawBill - EPS);
    shippingCostUsd = round2(largeStd.baseFeeUsd + Math.max(0, billableWeightLb - 1) * largeStd.incrementalPerLbUsd);
  } else if (
    d1 <= (smallBulky.maxLongestIn ?? 37) + EPS &&
    d2 <= (smallBulky.maxMedianIn ?? 28) + EPS &&
    d3 <= (smallBulky.maxShortestIn ?? 20) + EPS &&
    lengthPlusGirthIn <= (smallBulky.maxLengthPlusGirthIn ?? 130) + EPS &&
    maxRawWt <= (smallBulky.maxWeightLb ?? 50) + EPS
  ) {
    tierName = smallBulky.name;
    billableWeightLb = Math.ceil(maxRawWt - EPS);
    shippingCostUsd = round2(smallBulky.baseFeeUsd + Math.max(0, billableWeightLb - 1) * smallBulky.incrementalPerLbUsd);
  } else if (
    d1 <= (largeBulky.maxLongestIn ?? 59) + EPS &&
    d2 <= (largeBulky.maxMedianIn ?? 33) + EPS &&
    d3 <= (largeBulky.maxShortestIn ?? 33) + EPS &&
    lengthPlusGirthIn <= (largeBulky.maxLengthPlusGirthIn ?? 130) + EPS &&
    maxRawWt <= (largeBulky.maxWeightLb ?? 50) + EPS
  ) {
    tierName = largeBulky.name;
    billableWeightLb = Math.ceil(maxRawWt - EPS);
    shippingCostUsd = round2(largeBulky.baseFeeUsd + Math.max(0, billableWeightLb - 1) * largeBulky.incrementalPerLbUsd);
  }

  const boxCostUsd = boxOverride ? round2(boxOverride.unitCostUsd) : 0;
  const totalLandedParcelCostUsd = round2(shippingCostUsd + boxCostUsd);

  return {
    carrierId: 'amazon_fba',
    billedDims: [d1, d2, d3],
    billedVolIn3,
    lengthPlusGirthIn,
    grossWeightLb: round2(actualWeightLb),
    dimWeightLb: round2(rawDimLb),
    billableWeightLb,
    isDimDriven: tierName !== smallStd.name && rawDimLb > actualWeightLb + EPS,
    surchargeUsd: 0,
    shippingCostUsd,
    boxCostUsd,
    totalLandedParcelCostUsd,
    flags: [],
    flagDetails: [tierName],
    fbaTierName: tierName,
  };
}

function ceil2(n: number): number {
  return Math.ceil((n - EPS) * 100) / 100;
}

export function createVirtualCartonForSku(sku: SkuRecord): StockBox {
  const [lengthIn, widthIn, heightIn] = sortDimsDesc(
    sku.lengthIn + 2 * sku.paddingIn,
    sku.widthIn + 2 * sku.paddingIn,
    sku.heightIn + 2 * sku.paddingIn
  );
  return {
    code: 'CUSTOM-FIT',
    lengthIn: ceil2(lengthIn),
    widthIn: ceil2(widthIn),
    heightIn: ceil2(heightIn),
    unitCostUsd: 0,
    tareWeightLb: 0,
    note: 'Virtual custom carton fallback',
    active: true,
    isCustom: true,
  };
}

export function evaluateSkuInBox(
  sku: SkuRecord,
  box: StockBox,
  carrierId: CarrierPresetId,
  presets: AllPresets,
  noStockBoxFit = false
): SkuEvaluation {
  const normalizedBox = normalizeBoxDims(box);
  const fit = testSixAxisFit(sku.lengthIn, sku.widthIn, sku.heightIn, sku.paddingIn, normalizedBox);

  let cost: CarrierCostBreakdown;
  if (carrierId === 'ups_fedex') {
    cost = evaluateUpsFedex(sku.actualWeightLb, normalizedBox, presets.ups_fedex);
  } else if (carrierId === 'usps') {
    cost = evaluateUsps(sku.actualWeightLb, normalizedBox, presets.usps);
  } else {
    cost = evaluateAmazonFba(
      sku,
      presets.amazon_fba,
      presets.amazon_fba.evaluateInsideStockBox ? normalizedBox : undefined
    );
  }

  if (noStockBoxFit) {
    cost = {
      ...cost,
      flags: [...cost.flags, 'NO_FIT_IN_STOCK_LIBRARY'],
      flagDetails: [...cost.flagDetails, 'No Stock Box Fit'],
    };
  }

  const units = Math.round(sku.monthlyUnits);
  return {
    sku,
    paddedEnvelope: [
      round2(sku.lengthIn + 2 * sku.paddingIn),
      round2(sku.widthIn + 2 * sku.paddingIn),
      round2(sku.heightIn + 2 * sku.paddingIn),
    ],
    box: normalizedBox,
    noStockBoxFit,
    fit,
    cost,
    monthlyShippingUsd: round2(cost.shippingCostUsd * units),
    monthlyBoxUsd: round2(cost.boxCostUsd * units),
    monthlyTotalUsd: round2(cost.totalLandedParcelCostUsd * units),
  };
}

export function evaluateSku(
  sku: SkuRecord,
  boxes: StockBox[],
  carrierId: CarrierPresetId,
  presets: AllPresets
): SkuEvaluation {
  if (carrierId === 'amazon_fba' && !presets.amazon_fba.evaluateInsideStockBox) {
    const packagedUnitBox = createVirtualCartonForSku(sku);
    packagedUnitBox.code = 'FBA-UNIT';
    packagedUnitBox.note = 'Packaged FBA Unit';
    return evaluateSkuInBox(sku, packagedUnitBox, carrierId, presets, false);
  }

  const activeBoxes = boxes.filter((b) => b.active).map(normalizeBoxDims);
  const candidates: SkuEvaluation[] = [];

  for (const box of activeBoxes) {
    const fit = testSixAxisFit(sku.lengthIn, sku.widthIn, sku.heightIn, sku.paddingIn, box);
    if (fit.fits) {
      candidates.push(evaluateSkuInBox(sku, box, carrierId, presets, false));
    }
  }

  if (candidates.length === 0) {
    const virtualBox = createVirtualCartonForSku(sku);
    return evaluateSkuInBox(sku, virtualBox, carrierId, presets, true);
  }

  // Tie-break tuple: (totalLandedParcelCostUsd, boxVol, unitCostUsd, code)
  candidates.sort((a, b) => {
    if (Math.abs(a.cost.totalLandedParcelCostUsd - b.cost.totalLandedParcelCostUsd) > EPS) {
      return a.cost.totalLandedParcelCostUsd - b.cost.totalLandedParcelCostUsd;
    }
    if (Math.abs(a.fit.boxVolIn3 - b.fit.boxVolIn3) > EPS) {
      return a.fit.boxVolIn3 - b.fit.boxVolIn3;
    }
    if (Math.abs(a.box.unitCostUsd - b.box.unitCostUsd) > EPS) {
      return a.box.unitCostUsd - b.box.unitCostUsd;
    }
    return a.box.code.localeCompare(b.box.code);
  });

  return candidates[0];
}

const TRIM_MAGNITUDES: Array<0.25 | 0.5 | 1.0> = [0.25, 0.5, 1.0];
const TRIM_VECTORS: Array<{ axis: TrimAxis; dx: number; dy: number; dz: number }> = [
  { axis: 'L', dx: -1, dy: 0, dz: 0 },
  { axis: 'W', dx: 0, dy: -1, dz: 0 },
  { axis: 'H', dx: 0, dy: 0, dz: -1 },
  { axis: 'All', dx: -1, dy: -1, dz: -1 },
];

function classifyCliffs(baseEval: SkuEvaluation, trimmedEval: SkuEvaluation): CliffType[] {
  const types: CliffType[] = [];
  if (baseEval.cost.flags.includes('OVERSIZE') && !trimmedEval.cost.flags.includes('OVERSIZE')) {
    types.push('OVERSIZE_REMOVED');
  }
  if (baseEval.cost.flags.includes('AHS') && !trimmedEval.cost.flags.includes('AHS')) {
    types.push('AHS_REMOVED');
  }
  if (
    baseEval.cost.fbaTierName &&
    trimmedEval.cost.fbaTierName &&
    baseEval.cost.fbaTierName !== trimmedEval.cost.fbaTierName
  ) {
    types.push('FBA_TIER_DROP');
  }
  if (baseEval.cost.flags.includes('USPS_DIM') && !trimmedEval.cost.flags.includes('USPS_DIM')) {
    types.push('USPS_DIM_EXITED');
  }
  if (baseEval.box.code !== trimmedEval.box.code && trimmedEval.fit.boxVolIn3 < baseEval.fit.boxVolIn3) {
    types.push('BOX_DOWNSIZED');
  }
  if (trimmedEval.cost.billableWeightLb < baseEval.cost.billableWeightLb - EPS) {
    types.push('DIM_WEIGHT_DROP');
  }
  return types;
}

function buildCliffSummaryLabel(
  axis: TrimAxis,
  trimIn: number,
  baseEval: SkuEvaluation,
  trimmedEval: SkuEvaluation,
  cliffTypes: CliffType[]
): string {
  const axisLabel = axis === 'All' ? 'All axes' : axis;
  if (cliffTypes.includes('FBA_TIER_DROP') && trimmedEval.cost.fbaTierName) {
    return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → ${trimmedEval.cost.fbaTierName}`;
  }
  if (cliffTypes.includes('OVERSIZE_REMOVED')) {
    return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → Exits Oversize (${trimmedEval.box.code})`;
  }
  if (cliffTypes.includes('AHS_REMOVED')) {
    return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → Exits AHS (${trimmedEval.box.code})`;
  }
  if (cliffTypes.includes('USPS_DIM_EXITED')) {
    return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → Exits USPS >1 cu ft DIM (${trimmedEval.box.code})`;
  }
  if (baseEval.box.code !== trimmedEval.box.code) {
    return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → ${trimmedEval.box.code} (${trimmedEval.box.lengthIn}×${trimmedEval.box.widthIn}×${trimmedEval.box.heightIn})`;
  }
  return `Trim -${trimIn.toFixed(2)}" on ${axisLabel} → ${trimmedEval.cost.billableWeightLb} lb billable`;
}

function pickBestCandidate(list: CliffCandidate[]): CliffCandidate | null {
  if (list.length === 0) return null;
  const sorted = [...list].sort((a, b) => {
    const unitDiff = b.unitSavingsUsd - a.unitSavingsUsd;
    // Break ties within $0.01/unit by smallest trim magnitude
    if (Math.abs(unitDiff) > 0.01 + EPS) {
      return unitDiff;
    }
    if (a.trimIn !== b.trimIn) return a.trimIn - b.trimIn;
    // Prefer single-axis over All if tied
    if ((a.axis === 'All') !== (b.axis === 'All')) return a.axis === 'All' ? 1 : -1;
    // Prefer L, then W, then H
    const order: Record<TrimAxis, number> = { L: 0, W: 1, H: 2, All: 3 };
    return order[a.axis] - order[b.axis];
  });
  return sorted[0];
}

export function runCliffRadar(
  sku: SkuRecord,
  baseEval: SkuEvaluation,
  boxes: StockBox[],
  carrierId: CarrierPresetId,
  presets: AllPresets
): SkuCliffResult {
  const allCandidates: CliffCandidate[] = [];

  for (const trimIn of TRIM_MAGNITUDES) {
    for (const vec of TRIM_VECTORS) {
      const nextL = round2(sku.lengthIn + vec.dx * trimIn);
      const nextW = round2(sku.widthIn + vec.dy * trimIn);
      const nextH = round2(sku.heightIn + vec.dz * trimIn);
      if (nextL < 0.1 || nextW < 0.1 || nextH < 0.1) continue;

      const trimmedSku: SkuRecord = {
        ...sku,
        lengthIn: nextL,
        widthIn: nextW,
        heightIn: nextH,
      };
      const trimmedEval = evaluateSku(trimmedSku, boxes, carrierId, presets);
      const unitSavingsUsd = round2(baseEval.cost.totalLandedParcelCostUsd - trimmedEval.cost.totalLandedParcelCostUsd);
      if (unitSavingsUsd <= 0.001) continue;

      const estimatedAnnualSavingsUsd = round2(unitSavingsUsd * Math.round(sku.monthlyUnits) * 12);
      const cliffTypes = classifyCliffs(baseEval, trimmedEval);
      const summaryLabel = buildCliffSummaryLabel(vec.axis, trimIn, baseEval, trimmedEval, cliffTypes);

      allCandidates.push({
        axis: vec.axis,
        trimIn,
        trimmedSku,
        trimmedEval,
        unitSavingsUsd,
        estimatedAnnualSavingsUsd,
        cliffTypes,
        summaryLabel,
      });
    }
  }

  const singleAxisCandidates = allCandidates.filter((c) => c.axis !== 'All');
  const bestSingleAxis = pickBestCandidate(singleAxisCandidates);
  const bestAnyAxis = pickBestCandidate(allCandidates);

  const primary = bestSingleAxis ?? bestAnyAxis;
  let severity: 'critical' | 'near' | 'optimal' = 'optimal';
  if (
    baseEval.cost.flags.includes('OVERSIZE') ||
    baseEval.cost.flags.includes('AHS') ||
    baseEval.noStockBoxFit ||
    (primary &&
      (primary.cliffTypes.includes('AHS_REMOVED') ||
        primary.cliffTypes.includes('OVERSIZE_REMOVED') ||
        primary.cliffTypes.includes('FBA_TIER_DROP') ||
        primary.cliffTypes.includes('USPS_DIM_EXITED') ||
        primary.estimatedAnnualSavingsUsd >= 5000))
  ) {
    severity = 'critical';
  } else if (primary && primary.estimatedAnnualSavingsUsd > 0) {
    severity = 'near';
  }

  return {
    skuId: sku.id,
    skuCode: sku.sku,
    skuName: sku.name || sku.sku,
    baseEval,
    allCandidates,
    bestSingleAxis,
    bestAnyAxis,
    severity,
  };
}

function nChooseK(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= r; i++) {
    res = (res * (n - r + i)) / i;
  }
  return res;
}

export function solveOptimalBoxFleet(
  skus: SkuRecord[],
  boxes: StockBox[],
  carrierId: CarrierPresetId,
  presets: AllPresets,
  k: 3 | 4 | 5
): FleetSolverResult {
  const activeBoxes = boxes.filter((b) => b.active).map(normalizeBoxDims);
  const unconstrainedEvals = skus.map((sku) => evaluateSku(sku, activeBoxes, carrierId, presets));

  const fittableIndices: number[] = [];
  const unfittedSkuCodes: string[] = [];

  unconstrainedEvals.forEach((ev, idx) => {
    if (ev.noStockBoxFit) {
      unfittedSkuCodes.push(ev.sku.sku);
    } else {
      fittableIndices.push(idx);
    }
  });

  const unconstrainedMonthlyTotalUsd = round2(
    fittableIndices.reduce((sum, i) => sum + unconstrainedEvals[i].monthlyTotalUsd, 0)
  );

  // If Amazon FBA in packaged-unit mode or no fittable SKUs
  if (fittableIndices.length === 0 || (carrierId === 'amazon_fba' && !presets.amazon_fba.evaluateInsideStockBox)) {
    const map: Record<string, SkuEvaluation> = {};
    unconstrainedEvals.forEach((ev) => {
      map[ev.sku.id] = ev;
    });
    return {
      k,
      method: 'optimal_within_k',
      selectedBoxes: [],
      fleetMonthlyTotalUsd: unconstrainedMonthlyTotalUsd,
      unconstrainedMonthlyTotalUsd,
      monthlyDeltaVsUnconstrainedUsd: 0,
      annualDeltaVsUnconstrainedUsd: 0,
      unconstrainedBoxCount: 0,
      coveredSkuCount: fittableIndices.length,
      totalSkuCount: skus.length,
      unfittedSkuCodes,
      assignmentsBySkuId: map,
    };
  }

  const fittableSkus = fittableIndices.map((i) => skus[i]);
  const N = fittableSkus.length;

  // Build N x M cost & eval matrix across boxes that fit at least 1 SKU
  const evalMatrixFull: Array<Array<SkuEvaluation | null>> = [];
  const usefulBoxIndices: number[] = [];

  for (let j = 0; j < activeBoxes.length; j++) {
    const box = activeBoxes[j];
    let fitsAny = false;
    const col: Array<SkuEvaluation | null> = [];
    for (let i = 0; i < N; i++) {
      const sku = fittableSkus[i];
      const fit = testSixAxisFit(sku.lengthIn, sku.widthIn, sku.heightIn, sku.paddingIn, box);
      if (fit.fits) {
        fitsAny = true;
        col.push(evaluateSkuInBox(sku, box, carrierId, presets, false));
      } else {
        col.push(null);
      }
    }
    if (fitsAny) {
      usefulBoxIndices.push(j);
      evalMatrixFull.push(col);
    }
  }

  const usefulBoxes = usefulBoxIndices.map((j) => activeBoxes[j]);
  const M = usefulBoxes.length;
  // costMatrix[i][m] = monthlyTotalUsd (or Infinity)
  const costMatrix: number[][] = Array.from({ length: N }, (_, i) =>
    Array.from({ length: M }, (_, m) => evalMatrixFull[m][i]?.monthlyTotalUsd ?? Number.POSITIVE_INFINITY)
  );
  const boxVols = usefulBoxes.map((b) => b.lengthIn * b.widthIn * b.heightIn);

  // Check unconstrained unique boxes
  const unconstrainedBoxCodeSet = new Set(fittableIndices.map((i) => unconstrainedEvals[i].box.code));
  const unconstrainedBoxCount = unconstrainedBoxCodeSet.size;

  const evalSubset = (subset: number[]): { total: number; volSum: number; feasible: boolean } => {
    let total = 0;
    for (let i = 0; i < N; i++) {
      let best = Number.POSITIVE_INFINITY;
      for (let s = 0; s < subset.length; s++) {
        const c = costMatrix[i][subset[s]];
        if (c < best) best = c;
      }
      if (!Number.isFinite(best)) {
        return { total: Number.POSITIVE_INFINITY, volSum: Number.POSITIVE_INFINITY, feasible: false };
      }
      total += best;
    }
    let volSum = 0;
    for (let s = 0; s < subset.length; s++) volSum += boxVols[subset[s]];
    return { total: round2(total), volSum, feasible: true };
  };

  let chosenIndices: number[] = [];
  let method: FleetSolverResult['method'] = 'exact_combinatorial';
  let warning: string | undefined;

  if (unconstrainedBoxCount <= k) {
    method = 'optimal_within_k';
    chosenIndices = usefulBoxes
      .map((b, idx) => (unconstrainedBoxCodeSet.has(b.code) ? idx : -1))
      .filter((idx) => idx >= 0);
  } else {
    const targetK = Math.min(k, M);
    const opsEstimate = nChooseK(M, targetK) * N;

    if (opsEstimate <= 2_500_000) {
      method = 'exact_combinatorial';
      let bestTotal = Number.POSITIVE_INFINITY;
      let bestVolSum = Number.POSITIVE_INFINITY;
      let bestKey = '';
      let bestCombo: number[] | null = null;

      const combo = new Array<number>(targetK);

      const dfs = (start: number, depth: number) => {
        if (depth === targetK) {
          let total = 0;
          for (let i = 0; i < N; i++) {
            let rowBest = Number.POSITIVE_INFINITY;
            const row = costMatrix[i];
            for (let s = 0; s < targetK; s++) {
              const c = row[combo[s]];
              if (c < rowBest) rowBest = c;
            }
            if (!Number.isFinite(rowBest)) return;
            total += rowBest;
            if (total > bestTotal + 0.005) return; // branch prune
          }
          const roundedTotal = round2(total);
          let volSum = 0;
          for (let s = 0; s < targetK; s++) volSum += boxVols[combo[s]];
          const key = combo.map((idx) => usefulBoxes[idx].code).join(',');

          if (
            roundedTotal < bestTotal - EPS ||
            (Math.abs(roundedTotal - bestTotal) <= EPS && volSum < bestVolSum - EPS) ||
            (Math.abs(roundedTotal - bestTotal) <= EPS && Math.abs(volSum - bestVolSum) <= EPS && (bestKey === '' || key < bestKey))
          ) {
            bestTotal = roundedTotal;
            bestVolSum = volSum;
            bestKey = key;
            bestCombo = [...combo];
          }
          return;
        }

        const limit = M - (targetK - depth);
        for (let idx = start; idx <= limit; idx++) {
          combo[depth] = idx;
          dfs(idx + 1, depth + 1);
        }
      };

      dfs(0, 0);

      if (bestCombo) {
        chosenIndices = bestCombo;
      } else {
        // Need minimal feasible cover (>K boxes required to cover all shapes)
        method = 'infeasible_minimal_cover';
      }
    } else {
      method = 'greedy_1swap';
    }

    if (method === 'greedy_1swap' || method === 'infeasible_minimal_cover') {
      // Seed minimal cover greedily
      const covered = new Array<boolean>(N).fill(false);
      let uncoveredCount = N;
      const seedSet = new Set<number>();

      while (uncoveredCount > 0) {
        let bestM = -1;
        let bestCover = -1;
        let bestCoverCost = Number.POSITIVE_INFINITY;

        for (let m = 0; m < M; m++) {
          if (seedSet.has(m)) continue;
          let newlyCovered = 0;
          let coverCost = 0;
          for (let i = 0; i < N; i++) {
            if (!covered[i] && Number.isFinite(costMatrix[i][m])) {
              newlyCovered++;
              coverCost += costMatrix[i][m];
            }
          }
          if (
            newlyCovered > bestCover ||
            (newlyCovered === bestCover && newlyCovered > 0 && coverCost < bestCoverCost)
          ) {
            bestCover = newlyCovered;
            bestCoverCost = coverCost;
            bestM = m;
          }
        }
        if (bestM < 0 || bestCover <= 0) break;
        seedSet.add(bestM);
        for (let i = 0; i < N; i++) {
          if (!covered[i] && Number.isFinite(costMatrix[i][bestM])) {
            covered[i] = true;
            uncoveredCount--;
          }
        }
      }

      chosenIndices = Array.from(seedSet).sort((a, b) => a - b);

      if (chosenIndices.length > k) {
        method = 'infeasible_minimal_cover';
        warning = `At least ${chosenIndices.length} boxes are required to cover all SKU shapes in this catalog.`;
      } else {
        // Greedily add boxes up to targetK
        while (chosenIndices.length < targetK) {
          const currentEval = evalSubset(chosenIndices);
          let bestAdd = -1;
          let bestTotal = currentEval.total;
          for (let m = 0; m < M; m++) {
            if (chosenIndices.includes(m)) continue;
            const res = evalSubset([...chosenIndices, m]);
            if (res.feasible && res.total < bestTotal - EPS) {
              bestTotal = res.total;
              bestAdd = m;
            }
          }
          if (bestAdd < 0) break;
          chosenIndices.push(bestAdd);
        }

        // Deterministic Teitz-Bart 1-swap local search (max 50 passes)
        for (let pass = 0; pass < 50; pass++) {
          let current = evalSubset(chosenIndices);
          let bestSwap: number[] | null = null;
          let bestSwapEval = current;

          for (let slot = 0; slot < chosenIndices.length; slot++) {
            for (let cand = 0; cand < M; cand++) {
              if (chosenIndices.includes(cand)) continue;
              const trial = [...chosenIndices];
              trial[slot] = cand;
              const res = evalSubset(trial);
              if (
                res.feasible &&
                (res.total < bestSwapEval.total - EPS ||
                  (Math.abs(res.total - bestSwapEval.total) <= EPS && res.volSum < bestSwapEval.volSum - EPS))
              ) {
                bestSwapEval = res;
                bestSwap = trial;
              }
            }
          }

          if (!bestSwap) break;
          chosenIndices = bestSwap;
        }
      }
    }
  }

  // Assign each fittable SKU to its best box in chosenIndices
  const assignmentsBySkuId: Record<string, SkuEvaluation> = {};
  const perBoxMap = new Map<
    number,
    {
      box: StockBox;
      skuIds: string[];
      skuCodes: string[];
      monthlyOrders: number;
      monthlyBoxCostUsd: number;
      monthlyShippingCostUsd: number;
      monthlyTotalUsd: number;
      voidWeightedSum: number;
    }
  >();

  chosenIndices.forEach((m) => {
    perBoxMap.set(m, {
      box: usefulBoxes[m],
      skuIds: [],
      skuCodes: [],
      monthlyOrders: 0,
      monthlyBoxCostUsd: 0,
      monthlyShippingCostUsd: 0,
      monthlyTotalUsd: 0,
      voidWeightedSum: 0,
    });
  });

  let totalMonthlyOrders = 0;
  let fleetMonthlyTotalUsd = 0;

  for (let i = 0; i < N; i++) {
    let bestM = chosenIndices[0];
    let bestEv: SkuEvaluation | null = null;

    for (const m of chosenIndices) {
      const ev = evalMatrixFull[m][i];
      if (!ev) continue;
      if (
        !bestEv ||
        ev.monthlyTotalUsd < bestEv.monthlyTotalUsd - EPS ||
        (Math.abs(ev.monthlyTotalUsd - bestEv.monthlyTotalUsd) <= EPS && ev.fit.boxVolIn3 < bestEv.fit.boxVolIn3)
      ) {
        bestEv = ev;
        bestM = m;
      }
    }

    if (bestEv) {
      assignmentsBySkuId[bestEv.sku.id] = bestEv;
      const bucket = perBoxMap.get(bestM)!;
      const orders = Math.round(bestEv.sku.monthlyUnits);
      bucket.skuIds.push(bestEv.sku.id);
      bucket.skuCodes.push(bestEv.sku.sku);
      bucket.monthlyOrders += orders;
      bucket.monthlyBoxCostUsd = round2(bucket.monthlyBoxCostUsd + bestEv.monthlyBoxUsd);
      bucket.monthlyShippingCostUsd = round2(bucket.monthlyShippingCostUsd + bestEv.monthlyShippingUsd);
      bucket.monthlyTotalUsd = round2(bucket.monthlyTotalUsd + bestEv.monthlyTotalUsd);
      bucket.voidWeightedSum += bestEv.fit.airVoidPct * orders;
      totalMonthlyOrders += orders;
      fleetMonthlyTotalUsd = round2(fleetMonthlyTotalUsd + bestEv.monthlyTotalUsd);
    }
  }

  // Also include unfitted SKUs in assignmentsBySkuId with their fallback eval
  unconstrainedEvals.forEach((ev) => {
    if (!assignmentsBySkuId[ev.sku.id]) {
      assignmentsBySkuId[ev.sku.id] = ev;
    }
  });

  const selectedBoxes: FleetBoxAssignment[] = Array.from(perBoxMap.values())
    .filter((b) => b.skuIds.length > 0)
    .sort((a, b) => b.monthlyOrders - a.monthlyOrders || a.box.code.localeCompare(b.box.code))
    .map((b) => ({
      box: b.box,
      skuIds: b.skuIds,
      skuCodes: b.skuCodes,
      monthlyOrders: b.monthlyOrders,
      monthlyBoxCostUsd: b.monthlyBoxCostUsd,
      monthlyShippingCostUsd: b.monthlyShippingCostUsd,
      monthlyTotalUsd: b.monthlyTotalUsd,
      avgVoidPct: b.monthlyOrders > 0 ? round2(b.voidWeightedSum / b.monthlyOrders) : 0,
      shipmentSharePct: totalMonthlyOrders > 0 ? round2((b.monthlyOrders / totalMonthlyOrders) * 100) : 0,
    }));

  const monthlyDeltaVsUnconstrainedUsd = round2(fleetMonthlyTotalUsd - unconstrainedMonthlyTotalUsd);
  const annualDeltaVsUnconstrainedUsd = round2(monthlyDeltaVsUnconstrainedUsd * 12);

  return {
    k,
    method,
    warning,
    selectedBoxes,
    fleetMonthlyTotalUsd,
    unconstrainedMonthlyTotalUsd,
    monthlyDeltaVsUnconstrainedUsd,
    annualDeltaVsUnconstrainedUsd,
    unconstrainedBoxCount,
    coveredSkuCount: fittableIndices.length,
    totalSkuCount: skus.length,
    unfittedSkuCodes,
    assignmentsBySkuId,
  };
}
