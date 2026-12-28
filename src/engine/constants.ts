import type { AllPresets, SampleCatalog, StockBox } from './types';

export const FREE_BATCH_SKU_LIMIT = 5;
export const MAX_PRO_CSV_ROWS = 2000;
export const MAX_CSV_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const PRO_CHECKOUT_URL: string | null = null; // Remains null until Itamar approves a live MoR checkout

export const STORAGE_KEYS = {
  SKUS: 'dimfleet_skus_v1',
  BOXES: 'dimfleet_boxes_v1',
  PRESETS: 'dimfleet_presets_v1',
  CARRIER: 'dimfleet_carrier_v1',
  FLEET_K: 'dimfleet_fleet_k_v1',
  PRO_KEY: 'dimfleet_pro_key_v1',
  ACTIVE_SAMPLE: 'dimfleet_sample_v1',
} as const;

export const COMPLIANCE_COPY = {
  independentToolNotice:
    'DimFleet is an independent software utility operated by RigorLabs and is not affiliated with, endorsed by, sponsored by, or officially connected to Shopify, UPS, FedEx, USPS, or Amazon. All third-party names are trademarks of their respective owners and are referenced solely for descriptive compatibility and user-editable planning presets.',
  planningEstimatesOnly:
    'Dimensional weight divisors, carrier surcharge thresholds, Amazon FBA size-tier limits, and estimated annual savings are editable illustrative benchmarks for operational planning only — not carrier quotes, rate guarantees, or legal, tax, customs, or logistics-brokerage advice. Actual carrier charges depend on carrier laser-dimensioning, rounding rules, negotiated contracts, fuel/peak/accessorial surcharges, and current tariffs. Always verify rates and dimensions directly with your carrier or marketplace before purchasing packaging or updating store settings.',
  shopifyOverrideWarning:
    'Inflating product weights in Shopify affects live checkout shipping quotes and may alter package weights synced to connected shipping label apps or 3PL integrations (such as ShipStation, Pirate Ship, or warehouse systems). Back up your existing Shopify product CSV before importing, and test on 1–3 sample SKUs first. RigorLabs is not responsible for carrier billing adjustments or store configuration errors.',
  urlHashNotice:
    'Anyone with this link can view the SKU dimensions and box recommendations encoded in the URL hash. No catalog data is transmitted to or stored on RigorLabs servers.',
  proModalTitle: 'DimFleet Pro Pack — $29 One-Time (Not a Subscription)',
  proModalDescription:
    'Free tier includes unlimited single-SKU checks and up to 5 SKUs in batch mode. Pro unlocks >5 SKU CSV import, Shopify DIM-Adjusted Weight CSV export, full Box-Fleet Spec CSV export, and unbranded Pack-Station PDF wall charts.',
  proModalStatus:
    'Self-serve checkout is launching shortly. Enter an existing Pro License Key below, or request priority checkout access to receive your one-time $29 purchase link when live.',
} as const;

export const DEFAULT_PRESETS: AllPresets = {
  ups_fedex: {
    dimDivisor: 139,
    roundSidesUp: true,
    baseFeeUsd: 5.5,
    ratePerLbUsd: 0.65,
    ahsMaxLongestIn: 48,
    ahsMaxSecondIn: 30,
    ahsMaxLengthPlusGirthIn: 105,
    ahsMaxCubicVolIn3: 10368,
    ahsSurchargeUsd: 24.0,
    ahsMinBillableLb: 40,
    oversizeMaxLongestIn: 96,
    oversizeMaxLengthPlusGirthIn: 130,
    oversizeMaxCubicVolIn3: 17280,
    oversizeSurchargeUsd: 160.0,
    oversizeMinBillableLb: 90,
  },
  usps: {
    dimDivisor: 166,
    dimMinVolumeIn3: 1728,
    roundSidesUp: true,
    baseFeeUsd: 4.85,
    ratePerLbUsd: 0.55,
    nonstandardLen1In: 22,
    nonstandardLen1FeeUsd: 4.0,
    nonstandardLen2In: 30,
    nonstandardLen2FeeUsd: 7.0,
    nonstandardVolIn3: 3456,
    nonstandardVolFeeUsd: 15.0,
  },
  amazon_fba: {
    fbaDimDivisor: 139,
    fbaRoundSidesUp: false,
    evaluateInsideStockBox: false,
    tiers: [
      {
        id: 'small_standard',
        name: 'Small Standard',
        maxLongestIn: 15.0,
        maxMedianIn: 12.0,
        maxShortestIn: 0.75,
        maxLengthPlusGirthIn: null,
        maxWeightLb: 1.0,
        baseFeeUsd: 3.22,
        incrementalPerLbUsd: 0.0,
      },
      {
        id: 'large_standard',
        name: 'Large Standard',
        maxLongestIn: 18.0,
        maxMedianIn: 14.0,
        maxShortestIn: 8.0,
        maxLengthPlusGirthIn: null,
        maxWeightLb: 20.0,
        baseFeeUsd: 4.75,
        incrementalPerLbUsd: 0.42,
      },
      {
        id: 'small_bulky',
        name: 'Small Bulky',
        maxLongestIn: 37.0,
        maxMedianIn: 28.0,
        maxShortestIn: 20.0,
        maxLengthPlusGirthIn: 130.0,
        maxWeightLb: 50.0,
        baseFeeUsd: 6.78,
        incrementalPerLbUsd: 0.38,
      },
      {
        id: 'large_bulky',
        name: 'Large Bulky',
        maxLongestIn: 59.0,
        maxMedianIn: 33.0,
        maxShortestIn: 33.0,
        maxLengthPlusGirthIn: 130.0,
        maxWeightLb: 50.0,
        baseFeeUsd: 9.61,
        incrementalPerLbUsd: 0.38,
      },
      {
        id: 'extra_large',
        name: 'Extra-Large',
        maxLongestIn: null,
        maxMedianIn: null,
        maxShortestIn: null,
        maxLengthPlusGirthIn: null,
        maxWeightLb: null,
        baseFeeUsd: 26.33,
        incrementalPerLbUsd: 0.42,
      },
    ],
  },
};

export const DEFAULT_STOCK_BOXES: StockBox[] = [
  { code: 'BX-01', lengthIn: 6, widthIn: 4, heightIn: 4, unitCostUsd: 0.38, tareWeightLb: 0.18, note: 'Small mailer', active: true },
  { code: 'BX-02', lengthIn: 6, widthIn: 6, heightIn: 6, unitCostUsd: 0.45, tareWeightLb: 0.24, note: 'Small cube (candles/jars)', active: true },
  { code: 'BX-03', lengthIn: 8, widthIn: 6, heightIn: 4, unitCostUsd: 0.48, tareWeightLb: 0.25, note: 'Compact flat shipper', active: true },
  { code: 'BX-04', lengthIn: 8, widthIn: 8, heightIn: 6, unitCostUsd: 0.56, tareWeightLb: 0.34, note: 'Medium-small cube', active: true },
  { code: 'BX-05', lengthIn: 10, widthIn: 8, heightIn: 4, unitCostUsd: 0.62, tareWeightLb: 0.36, note: 'Apparel flat mailer', active: true },
  { code: 'BX-06', lengthIn: 10, widthIn: 8, heightIn: 6, unitCostUsd: 0.68, tareWeightLb: 0.42, note: 'Standard small DTC', active: true },
  { code: 'BX-07', lengthIn: 10, widthIn: 10, heightIn: 8, unitCostUsd: 0.78, tareWeightLb: 0.54, note: 'Deep square shipper', active: true },
  { code: 'BX-08', lengthIn: 12, widthIn: 9, heightIn: 4, unitCostUsd: 0.72, tareWeightLb: 0.44, note: 'Soft-goods / literature box', active: true },
  { code: 'BX-09', lengthIn: 12, widthIn: 10, heightIn: 6, unitCostUsd: 0.82, tareWeightLb: 0.54, note: 'Popular 12" DTC shipper', active: true },
  { code: 'BX-10', lengthIn: 12, widthIn: 12, heightIn: 8, unitCostUsd: 0.96, tareWeightLb: 0.68, note: 'Medium cube', active: true },
  { code: 'BX-11', lengthIn: 14, widthIn: 10, heightIn: 6, unitCostUsd: 0.92, tareWeightLb: 0.62, note: 'Gift-set / shoe box', active: true },
  { code: 'BX-12', lengthIn: 14, widthIn: 12, heightIn: 8, unitCostUsd: 1.08, tareWeightLb: 0.78, note: 'Mid-size DTC workhorse', active: true },
  { code: 'BX-13', lengthIn: 14, widthIn: 12, heightIn: 10, unitCostUsd: 1.18, tareWeightLb: 0.86, note: 'Just under USPS 1,728 cu in', active: true },
  { code: 'BX-14', lengthIn: 16, widthIn: 12, heightIn: 8, unitCostUsd: 1.24, tareWeightLb: 0.88, note: 'Under USPS 1 cu ft', active: true },
  { code: 'BX-15', lengthIn: 16, widthIn: 12, heightIn: 10, unitCostUsd: 1.38, tareWeightLb: 0.98, note: 'Triggers USPS >1,728 DIM', active: true },
  { code: 'BX-16', lengthIn: 16, widthIn: 16, heightIn: 10, unitCostUsd: 1.68, tareWeightLb: 1.18, note: 'Wide home-goods carton', active: true },
  { code: 'BX-17', lengthIn: 18, widthIn: 12, heightIn: 8, unitCostUsd: 1.42, tareWeightLb: 0.96, note: 'Exact USPS 1,728 cu in boundary', active: true },
  { code: 'BX-18', lengthIn: 18, widthIn: 14, heightIn: 10, unitCostUsd: 1.65, tareWeightLb: 1.16, note: 'Standard large DTC', active: true },
  { code: 'BX-19', lengthIn: 20, widthIn: 16, heightIn: 12, unitCostUsd: 2.15, tareWeightLb: 1.52, note: 'Bulky carton (>2 cu ft USPS)', active: true },
  { code: 'BX-20', lengthIn: 24, widthIn: 18, heightIn: 12, unitCostUsd: 2.55, tareWeightLb: 1.8, note: 'Large cushion/home carton', active: true },
  { code: 'BX-21', lengthIn: 24, widthIn: 20, heightIn: 16, unitCostUsd: 3.15, tareWeightLb: 2.18, note: 'Heavy-volume shipper (no AHS)', active: true },
  { code: 'BX-22', lengthIn: 30, widthIn: 20, heightIn: 14, unitCostUsd: 3.45, tareWeightLb: 2.3, note: 'Max non-AHS large box', active: true },
  { code: 'BX-23', lengthIn: 32, widthIn: 24, heightIn: 14, unitCostUsd: 3.85, tareWeightLb: 2.45, note: 'Triggers AHS (>10,368 & L+G>105)', active: true },
  { code: 'BX-24', lengthIn: 48, widthIn: 12, heightIn: 8, unitCostUsd: 3.95, tareWeightLb: 2.35, note: 'Max non-AHS long box (48" exact)', active: true },
  { code: 'BX-25', lengthIn: 50, widthIn: 14, heightIn: 10, unitCostUsd: 4.45, tareWeightLb: 2.6, note: 'Triggers AHS (>48" length)', active: true },
];

export const SAMPLE_CATALOGS: SampleCatalog[] = [
  {
    id: 'candle_home',
    name: 'DTC Candle & Home Goods',
    shortName: 'Candle & Home DTC',
    subtitle: 'Fragile padding, USPS >1 cu ft cliff & UPS >48" AHS cliff (5 SKUs)',
    defaultCarrier: 'ups_fedex',
    skus: [
      { sku: 'CND-8OZ-VAN', name: '8oz Soy Candle Jar', lengthIn: 4.0, widthIn: 4.0, heightIn: 4.5, actualWeightLb: 0.95, monthlyUnits: 650, paddingIn: 0.75 },
      { sku: 'CND-TRV-TIN', name: 'Travel Tin 4-Pack', lengthIn: 6.5, widthIn: 4.5, heightIn: 2.5, actualWeightLb: 1.1, monthlyUnits: 480, paddingIn: 0.5 },
      { sku: 'HOM-DIFF-TRIO', name: 'Reed Diffuser Trio Box', lengthIn: 12.5, widthIn: 10.0, heightIn: 8.0, actualWeightLb: 2.4, monthlyUnits: 360, paddingIn: 1.0 },
      { sku: 'HOM-VASE-CER', name: 'Tall Fluted Ceramic Vase', lengthIn: 16.5, widthIn: 11.5, heightIn: 6.5, actualWeightLb: 3.8, monthlyUnits: 240, paddingIn: 1.0 },
      { sku: 'HOM-MIR-ARCH', name: 'Slim Arch Wall Mirror', lengthIn: 46.5, widthIn: 10.0, heightIn: 5.0, actualWeightLb: 11.5, monthlyUnits: 120, paddingIn: 1.0 },
    ],
  },
  {
    id: 'apparel_cushion',
    name: 'Apparel & Cushion DTC',
    shortName: 'Apparel & Cushion',
    subtitle: 'Bulky low-weight Shopify DIM bleed & AHS volume cliff (5 SKUs)',
    defaultCarrier: 'ups_fedex',
    skus: [
      { sku: 'APP-TEE-3PK', name: 'Organic Cotton Tee 3-Pack', lengthIn: 9.0, widthIn: 7.0, heightIn: 3.0, actualWeightLb: 1.15, monthlyUnits: 800, paddingIn: 0.25 },
      { sku: 'APP-JOG-FLT', name: 'Merino Travel Joggers', lengthIn: 11.0, widthIn: 8.0, heightIn: 3.0, actualWeightLb: 0.95, monthlyUnits: 620, paddingIn: 0.25 },
      { sku: 'APP-HDY-HVY', name: 'Heavyweight Fleece Hoodie', lengthIn: 13.75, widthIn: 11.25, heightIn: 5.5, actualWeightLb: 1.85, monthlyUnits: 540, paddingIn: 0.25 },
      { sku: 'CSH-LUM-20', name: 'Boucle Lumbar Cushion', lengthIn: 18.0, widthIn: 12.0, heightIn: 7.75, actualWeightLb: 1.6, monthlyUnits: 410, paddingIn: 0.25 },
      { sku: 'BED-DUV-KNG', name: 'Down-Alt King Duvet Box', lengthIn: 30.25, widthIn: 19.5, heightIn: 13.5, actualWeightLb: 5.8, monthlyUnits: 150, paddingIn: 0.25 },
    ],
  },
  {
    id: 'amazon_fba',
    name: 'Amazon FBA Multi-SKU',
    shortName: 'Amazon FBA Multi-SKU',
    subtitle: '0.25"–0.50" Small Standard, Large Standard & Bulky FBA tier cliffs (5 SKUs)',
    defaultCarrier: 'amazon_fba',
    skus: [
      { sku: 'FBA-CBL-ORG', name: 'Braided USB-C Cable 2-Pk', lengthIn: 8.0, widthIn: 5.5, heightIn: 0.55, actualWeightLb: 0.35, monthlyUnits: 1100, paddingIn: 0.0 },
      { sku: 'FBA-WTR-BTL', name: 'Insulated Steel Bottle', lengthIn: 10.5, widthIn: 3.5, heightIn: 3.5, actualWeightLb: 0.9, monthlyUnits: 750, paddingIn: 0.0 },
      { sku: 'FBA-SIL-MAT', name: 'Silicone Baking Mat 2-Pk', lengthIn: 14.5, widthIn: 11.25, heightIn: 0.85, actualWeightLb: 0.72, monthlyUnits: 950, paddingIn: 0.0 },
      { sku: 'FBA-YOG-BLK', name: 'Cork Yoga Block Pair', lengthIn: 18.25, widthIn: 9.0, heightIn: 6.0, actualWeightLb: 2.6, monthlyUnits: 600, paddingIn: 0.0 },
      { sku: 'FBA-PET-GATE', name: 'Foldable Wooden Pet Gate', lengthIn: 37.5, widthIn: 12.0, heightIn: 4.5, actualWeightLb: 11.2, monthlyUnits: 220, paddingIn: 0.0 },
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'How do UPS/FedEx 139 and USPS 166 dimensional (DIM) weight divisors differ?',
    a: 'Carriers compare a package’s actual gross weight (item plus box and void fill) against its dimensional weight: (Length × Width × Height) divided by the carrier’s DIM divisor, rounded up to the next whole pound. Commercial UPS and FedEx ground/air presets commonly use a 139 divisor (with per-side fractional-inch ceiling rounding on many services), while USPS Priority Mail typically applies a 166 divisor only when package volume exceeds 1 cubic foot (1,728 cu in). Because negotiated carrier contracts often use custom divisors such as 166 or 194, every divisor and rounding rule in DimFleet is user-editable as a planning benchmark. Always confirm final billing rules against your current carrier tariff or agreement.',
  },
  {
    q: 'What package dimensions trigger carrier Additional Handling and Oversize surcharges?',
    a: 'As editable planning defaults, major parcel carriers commonly trigger Additional Handling Dimension surcharges when a carton’s longest side exceeds 48 inches, second-longest side exceeds 30 inches, length plus girth (L + 2W + 2H) exceeds 105 inches, or cubic volume exceeds 10,368 cubic inches—often paired with a minimum billable weight floor (commonly 40 lbs). Larger cartons (such as cubic volume over 17,280 cubic inches) can trigger even steeper Large Package or Oversize fees. DimFleet flags cartons approaching or crossing these editable thresholds so you can test smaller stock boxes before shipping, though you should always verify current thresholds and accessorial fees directly with your carrier.',
  },
  {
    q: 'How does the Shopify DIM-Adjusted Weight CSV workaround work, and what precautions should I take?',
    a: 'Shopify calculates native checkout shipping rates using product weight alone and does not natively run per-variant L × W × H cartonization. For bulky, lightweight items, merchants often set each variant’s Shopify weight to max(actual gross weight, simulated billable DIM weight) so checkout shipping rates better reflect carrier charges without paying for a monthly shipping app. Important precaution: inflating product weights in Shopify affects live checkout quotes and may alter weights synced to connected shipping label apps or 3PL systems (such as ShipStation or Pirate Ship). Always back up your existing Shopify product CSV before importing, test on 1–3 sample SKUs first, and verify downstream label workflows.',
  },
  {
    q: 'How does DimFleet’s Cliff Radar spot Amazon FBA size-tier cliffs?',
    a: 'Amazon FBA divides inventory into size tiers (including Small Standard, Large Standard, Small Bulky, Large Bulky, and Extra-Large) with strict length, width, height, and dimensional-weight cutoffs. A packaging overshoot of just 0.25 to 0.5 inches can push a unit into a higher fulfillment fee tier. DimFleet’s Cliff Radar automatically runs -0.25 inch, -0.5 inch, and -1.0 inch sensitivity sweeps on every SKU to highlight items sitting just above a DIM pound jump, carrier Additional Handling threshold, USPS 1-cubic-foot boundary, or editable FBA size-tier cutoff—surfacing estimated annual planning savings so you know which cartons to resize first.',
  },
  {
    q: 'How does the 3–5 Box-Fleet Solver choose the right stock corrugated boxes?',
    a: 'Stocking dozens of custom box sizes ties up warehouse space and raises unit carton cost, while stocking too few oversized boxes wastes void fill and triggers unnecessary DIM weight charges. DimFleet tests each SKU across all 6 orthogonal 3D orientations (including your configured padding/void fill and carton tare weight) against a curated library of 25 common corrugated stock boxes plus any custom boxes you add. The fleet solver then selects the 3-, 4-, or 5-box subset that minimizes combined estimated monthly box purchase cost plus simulated DIM shipping spend across your catalog.',
  },
  {
    q: 'Does DimFleet upload my SKU catalog or use tracking cookies?',
    a: 'No. DimFleet runs 100% locally inside your web browser. Your SKU lists, dimensions, weights, and custom box libraries stay in browser memory and localStorage on your device and are never uploaded to RigorLabs servers. DimFleet uses zero advertising cookies and zero third-party behavioral tracking scripts. You can erase all saved local data in one click using the Clear Local Data button. If you choose to click Share Audit Link, non-sensitive packaging dimensions and box recommendations are encoded directly in the URL hash so you can share them with a 3PL or teammate without server storage.',
  },
] as const;

export function cloneDefaultPresets(): AllPresets {
  return {
    ups_fedex: { ...DEFAULT_PRESETS.ups_fedex },
    usps: { ...DEFAULT_PRESETS.usps },
    amazon_fba: {
      ...DEFAULT_PRESETS.amazon_fba,
      tiers: DEFAULT_PRESETS.amazon_fba.tiers.map((t) => ({ ...t })),
    },
  };
}

export function cloneDefaultBoxes(): StockBox[] {
  return DEFAULT_STOCK_BOXES.map((b) => ({ ...b }));
}
