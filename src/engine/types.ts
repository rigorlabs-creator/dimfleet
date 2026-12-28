export type CarrierPresetId = 'ups_fedex' | 'usps' | 'amazon_fba';

export interface SkuRecord {
  id: string;
  sku: string;
  name: string;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  actualWeightLb: number;
  monthlyUnits: number;
  paddingIn: number;
  handle?: string;
}

export interface SkuFieldErrors {
  sku?: string;
  name?: string;
  lengthIn?: string;
  widthIn?: string;
  heightIn?: string;
  actualWeightLb?: string;
  monthlyUnits?: string;
  paddingIn?: string;
}

export interface SkuValidationResult {
  valid: boolean;
  errors: SkuFieldErrors;
  warnings: string[];
}

export interface StockBox {
  code: string;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  unitCostUsd: number;
  tareWeightLb: number;
  note?: string;
  active: boolean;
  isCustom?: boolean;
}

export interface UpsFedexPreset {
  dimDivisor: number;
  roundSidesUp: boolean;
  baseFeeUsd: number;
  ratePerLbUsd: number;
  ahsMaxLongestIn: number;
  ahsMaxSecondIn: number;
  ahsMaxLengthPlusGirthIn: number;
  ahsMaxCubicVolIn3: number;
  ahsSurchargeUsd: number;
  ahsMinBillableLb: number;
  oversizeMaxLongestIn: number;
  oversizeMaxLengthPlusGirthIn: number;
  oversizeMaxCubicVolIn3: number;
  oversizeSurchargeUsd: number;
  oversizeMinBillableLb: number;
}

export interface UspsPreset {
  dimDivisor: number;
  dimMinVolumeIn3: number;
  roundSidesUp: boolean;
  baseFeeUsd: number;
  ratePerLbUsd: number;
  nonstandardLen1In: number;
  nonstandardLen1FeeUsd: number;
  nonstandardLen2In: number;
  nonstandardLen2FeeUsd: number;
  nonstandardVolIn3: number;
  nonstandardVolFeeUsd: number;
}

export interface FbaTierRule {
  id: 'small_standard' | 'large_standard' | 'small_bulky' | 'large_bulky' | 'extra_large';
  name: string;
  maxLongestIn: number | null;
  maxMedianIn: number | null;
  maxShortestIn: number | null;
  maxLengthPlusGirthIn: number | null;
  maxWeightLb: number | null;
  baseFeeUsd: number;
  incrementalPerLbUsd: number;
}

export interface AmazonFbaPreset {
  fbaDimDivisor: number;
  fbaRoundSidesUp: boolean;
  evaluateInsideStockBox: boolean;
  tiers: FbaTierRule[];
}

export interface AllPresets {
  ups_fedex: UpsFedexPreset;
  usps: UspsPreset;
  amazon_fba: AmazonFbaPreset;
}

export interface OrientationFitResult {
  fits: boolean;
  orientedPadded: [number, number, number]; // [oL, oW, oH] inside box [bL, bW, bH]
  orientedProduct: [number, number, number];
  rotationLabel: string;
  boxVolIn3: number;
  productVolIn3: number;
  paddedVolIn3: number;
  airVoidPct: number;
  slackVoidPct: number;
  clearances: [number, number, number];
}

export type SurchargeFlag =
  | 'AHS'
  | 'OVERSIZE'
  | 'USPS_DIM'
  | 'USPS_LEN_22'
  | 'USPS_LEN_30'
  | 'USPS_VOL_2CUFT'
  | 'NO_FIT_IN_STOCK_LIBRARY';

export interface CarrierCostBreakdown {
  carrierId: CarrierPresetId;
  billedDims: [number, number, number]; // sorted descending [d1, d2, d3]
  billedVolIn3: number;
  lengthPlusGirthIn: number;
  grossWeightLb: number;
  dimWeightLb: number;
  billableWeightLb: number;
  isDimDriven: boolean;
  surchargeUsd: number;
  shippingCostUsd: number;
  boxCostUsd: number;
  totalLandedParcelCostUsd: number;
  flags: SurchargeFlag[];
  flagDetails: string[];
  fbaTierName?: string;
}

export interface SkuEvaluation {
  sku: SkuRecord;
  paddedEnvelope: [number, number, number];
  box: StockBox;
  noStockBoxFit: boolean;
  fit: OrientationFitResult;
  cost: CarrierCostBreakdown;
  monthlyShippingUsd: number;
  monthlyBoxUsd: number;
  monthlyTotalUsd: number;
}

export type TrimAxis = 'L' | 'W' | 'H' | 'All';

export type CliffType =
  | 'AHS_REMOVED'
  | 'OVERSIZE_REMOVED'
  | 'FBA_TIER_DROP'
  | 'USPS_DIM_EXITED'
  | 'BOX_DOWNSIZED'
  | 'DIM_WEIGHT_DROP';

export interface CliffCandidate {
  axis: TrimAxis;
  trimIn: 0.25 | 0.5 | 1.0;
  trimmedSku: SkuRecord;
  trimmedEval: SkuEvaluation;
  unitSavingsUsd: number;
  estimatedAnnualSavingsUsd: number;
  cliffTypes: CliffType[];
  summaryLabel: string;
}

export interface SkuCliffResult {
  skuId: string;
  skuCode: string;
  skuName: string;
  baseEval: SkuEvaluation;
  allCandidates: CliffCandidate[];
  bestSingleAxis: CliffCandidate | null;
  bestAnyAxis: CliffCandidate | null;
  severity: 'critical' | 'near' | 'optimal';
}

export interface FleetBoxAssignment {
  box: StockBox;
  skuIds: string[];
  skuCodes: string[];
  monthlyOrders: number;
  monthlyBoxCostUsd: number;
  monthlyShippingCostUsd: number;
  monthlyTotalUsd: number;
  avgVoidPct: number;
  shipmentSharePct: number;
}

export interface FleetSolverResult {
  k: 3 | 4 | 5;
  method: 'optimal_within_k' | 'exact_combinatorial' | 'greedy_1swap' | 'infeasible_minimal_cover';
  warning?: string;
  selectedBoxes: FleetBoxAssignment[];
  fleetMonthlyTotalUsd: number;
  unconstrainedMonthlyTotalUsd: number;
  monthlyDeltaVsUnconstrainedUsd: number;
  annualDeltaVsUnconstrainedUsd: number;
  unconstrainedBoxCount: number;
  coveredSkuCount: number;
  totalSkuCount: number;
  unfittedSkuCodes: string[];
  assignmentsBySkuId: Record<string, SkuEvaluation>;
}

export interface SampleCatalog {
  id: 'candle_home' | 'apparel_cushion' | 'amazon_fba';
  name: string;
  shortName: string;
  subtitle: string;
  defaultCarrier: CarrierPresetId;
  skus: Omit<SkuRecord, 'id'>[];
}

export interface CsvImportRowError {
  rowNumber: number; // 1-based CSV row number (including header = row 1)
  rawSku: string;
  reason: string;
}

export interface CsvImportResult {
  ok: boolean;
  missingHeaders: string[];
  validSkus: SkuRecord[];
  skippedRows: CsvImportRowError[];
  warnings: string[];
  truncatedMaxRows: boolean;
}

export interface ShareAuditPayload {
  v: 1;
  carrierId: CarrierPresetId;
  fleetK: 3 | 4 | 5;
  skus: Array<{
    sku: string;
    name: string;
    L: number;
    W: number;
    H: number;
    wt: number;
    units: number;
    pad: number;
  }>;
  customBoxes?: Array<{
    code: string;
    L: number;
    W: number;
    H: number;
    cost: number;
    tare: number;
  }>;
}
