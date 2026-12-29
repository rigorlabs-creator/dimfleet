import { MAX_PRO_CSV_ROWS } from './constants';
import { validateSku } from './calculator';
import type { CsvImportResult, CsvImportRowError, SkuCliffResult, SkuEvaluation, SkuRecord } from './types';

const FORMULA_TRIGGERS = new Set(['=', '+', '-', '@', '\t', '\r']);

/**
 * DF-C7: Neutralize CSV formula injection (Excel / Google Sheets) and apply RFC-4180 quoting.
 * Checks both the very first character AND the first character after leading ASCII spaces.
 */
export function sanitizeCsvCell(raw: string | number | null | undefined): string {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (str.length > 0) {
    const firstChar = str[0];
    const trimmedLeadingSpaces = str.replace(/^ +/, '');
    const firstNonSpace = trimmedLeadingSpaces.length > 0 ? trimmedLeadingSpaces[0] : '';
    if (FORMULA_TRIGGERS.has(firstChar) || FORMULA_TRIGGERS.has(firstNonSpace)) {
      str = `'${str}`;
    }
  }
  const needsQuote = /[",\n\r\t]/.test(str) || str.startsWith(' ') || str.endsWith(' ');
  if (needsQuote) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Plain numeric CSV cell formatter (strictly finite number, no formula risk).
 */
function numericCell(n: number, decimals?: number): string {
  if (!Number.isFinite(n)) return '0';
  return decimals === undefined ? String(n) : n.toFixed(decimals);
}

/**
 * First-party RFC-4180 CSV parser:
 * - Strips UTF-8 BOM (\uFEFF)
 * - Handles \r\n and \n line endings
 * - Handles quoted fields with embedded commas, newlines, and escaped "" quotes
 * - Never throws on malformed quotes; records row-level warning
 */
export function parseCsvRfc4180(input: string): { rows: string[][]; unclosedQuoteRow: number | null } {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;
  let unclosedQuoteRow: number | null = null;
  let rowIndex = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"' && field.length === 0) {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(field);
        field = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        currentRow.push(field);
        rows.push(currentRow);
        currentRow = [];
        field = '';
        rowIndex++;
      } else if (ch === '\n') {
        currentRow.push(field);
        rows.push(currentRow);
        currentRow = [];
        field = '';
        rowIndex++;
      } else {
        field += ch;
      }
    }
  }

  if (inQuotes) {
    unclosedQuoteRow = rowIndex;
  }

  if (field.length > 0 || currentRow.length > 0) {
    currentRow.push(field);
    rows.push(currentRow);
  }

  return { rows, unclosedQuoteRow };
}

const HEADER_ALIASES: Record<
  'sku' | 'name' | 'lengthIn' | 'widthIn' | 'heightIn' | 'actualWeightLb' | 'monthlyUnits' | 'paddingIn' | 'handle',
  string[]
> = {
  sku: ['sku', 'variant sku', 'item code', 'code'],
  name: ['name', 'title', 'product name', 'description'],
  lengthIn: ['l', 'length', 'length_in', 'len', 'length (in)'],
  widthIn: ['w', 'width', 'width_in', 'wid', 'width (in)'],
  heightIn: ['h', 'height', 'height_in', 'hgt', 'height (in)'],
  actualWeightLb: ['actual weight', 'weight', 'weight_lb', 'actual_weight_lb', 'lbs', 'actual weight (lb)', 'weight (lb)'],
  monthlyUnits: ['monthly units', 'units', 'monthly_units', 'volume', 'qty', 'monthlyunits'],
  paddingIn: ['padding', 'padding_in', 'void fill', 'cushion', 'buffer', 'padding (in)', 'padding per side (in)'],
  handle: ['handle'],
};

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseStrictNumber(raw: string | undefined): number {
  if (raw === undefined) return Number.NaN;
  const cleaned = raw.trim().replace(/[$,]/g, '');
  if (cleaned === '') return Number.NaN;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return Number.NaN;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : Number.NaN;
}

function generateId(index: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sku-${Date.now()}-${index}`;
}

export function importSkusFromCsv(csvText: string): CsvImportResult {
  const { rows, unclosedQuoteRow } = parseCsvRfc4180(csvText);
  const warnings: string[] = [];

  if (unclosedQuoteRow !== null) {
    warnings.push(`Detected an unclosed quote near CSV row ${unclosedQuoteRow}; parsed remaining fields safely.`);
  }

  // Filter completely blank lines while preserving 1-based original row numbers
  const indexedRows = rows
    .map((cells, idx) => ({ cells, rowNumber: idx + 1 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ''));

  if (indexedRows.length === 0) {
    return {
      ok: false,
      missingHeaders: ['SKU', 'L', 'W', 'H', 'Actual Weight'],
      validSkus: [],
      skippedRows: [],
      warnings: ['CSV is empty.'],
      truncatedMaxRows: false,
    };
  }

  const headerRow = indexedRows[0].cells.map(normalizeHeader);
  const colIndex: Partial<Record<keyof typeof HEADER_ALIASES, number>> = {};

  (Object.keys(HEADER_ALIASES) as Array<keyof typeof HEADER_ALIASES>).forEach((field) => {
    const aliases = HEADER_ALIASES[field];
    const idx = headerRow.findIndex((h) => aliases.includes(h));
    if (idx >= 0) colIndex[field] = idx;
  });

  const missingHeaders: string[] = [];
  if (colIndex.sku === undefined) missingHeaders.push('SKU');
  if (colIndex.lengthIn === undefined) missingHeaders.push('L');
  if (colIndex.widthIn === undefined) missingHeaders.push('W');
  if (colIndex.heightIn === undefined) missingHeaders.push('H');
  if (colIndex.actualWeightLb === undefined) missingHeaders.push('Actual Weight');

  if (missingHeaders.length > 0) {
    return {
      ok: false,
      missingHeaders,
      validSkus: [],
      skippedRows: [],
      warnings,
      truncatedMaxRows: false,
    };
  }

  const validSkus: SkuRecord[] = [];
  const skippedRows: CsvImportRowError[] = [];
  let truncatedMaxRows = false;

  for (let r = 1; r < indexedRows.length; r++) {
    const { cells, rowNumber } = indexedRows[r];
    if (validSkus.length >= MAX_PRO_CSV_ROWS) {
      truncatedMaxRows = true;
      break;
    }

    const rawSku = (cells[colIndex.sku!] ?? '').trim();
    const rawName = colIndex.name !== undefined ? (cells[colIndex.name] ?? '').trim() : '';
    const rawHandle = colIndex.handle !== undefined ? (cells[colIndex.handle] ?? '').trim() : undefined;

    const lengthIn = parseStrictNumber(cells[colIndex.lengthIn!]);
    const widthIn = parseStrictNumber(cells[colIndex.widthIn!]);
    const heightIn = parseStrictNumber(cells[colIndex.heightIn!]);
    const actualWeightLb = parseStrictNumber(cells[colIndex.actualWeightLb!]);

    let monthlyUnits = 100;
    if (colIndex.monthlyUnits !== undefined && (cells[colIndex.monthlyUnits] ?? '').trim() !== '') {
      const parsedUnits = parseStrictNumber(cells[colIndex.monthlyUnits]);
      if (Number.isFinite(parsedUnits) && !Number.isInteger(parsedUnits)) {
        warnings.push(`Row ${rowNumber} (${rawSku || 'unnamed'}): rounded Monthly Units ${parsedUnits} to ${Math.round(parsedUnits)}.`);
        monthlyUnits = Math.round(parsedUnits);
      } else {
        monthlyUnits = parsedUnits;
      }
    }

    let paddingIn = 0;
    if (colIndex.paddingIn !== undefined && (cells[colIndex.paddingIn] ?? '').trim() !== '') {
      paddingIn = parseStrictNumber(cells[colIndex.paddingIn]);
    }

    const candidate: SkuRecord = {
      id: generateId(r),
      sku: rawSku,
      name: rawName,
      lengthIn,
      widthIn,
      heightIn,
      actualWeightLb,
      monthlyUnits,
      paddingIn,
      ...(rawHandle ? { handle: rawHandle.slice(0, 120) } : {}),
    };

    const validation = validateSku(candidate);
    if (!validation.valid) {
      const reasons = Object.values(validation.errors).filter(Boolean).join('; ');
      skippedRows.push({
        rowNumber,
        rawSku: rawSku || '(blank)',
        reason: reasons || 'Invalid field values',
      });
    } else {
      validSkus.push(candidate);
    }
  }

  return {
    ok: true,
    missingHeaders: [],
    validSkus,
    skippedRows,
    warnings,
    truncatedMaxRows,
  };
}

export function slugifyHandle(input: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return slug || 'product';
}

export interface ShopifyPreviewRow {
  handle: string;
  title: string;
  variantSku: string;
  originalWeightLb: number;
  exportedWeightLb: number;
  variantGrams: number;
  variantWeightUnit: 'lb';
}

export function buildShopifyRows(evals: SkuEvaluation[], includeBoxTare = true): ShopifyPreviewRow[] {
  const usedHandles = new Set<string>();

  return evals.map((ev) => {
    const baseHandle = ev.sku.handle ? slugifyHandle(ev.sku.handle) : slugifyHandle(ev.sku.name || ev.sku.sku);
    let handle = baseHandle;
    if (usedHandles.has(handle)) {
      const skuSlug = slugifyHandle(ev.sku.sku);
      handle = `${baseHandle}-${skuSlug}`;
      let suffix = 2;
      while (usedHandles.has(handle)) {
        handle = `${baseHandle}-${skuSlug}-${suffix}`;
        suffix++;
      }
    }
    usedHandles.add(handle);

    const EPS = 1e-6;
    let exportedWeightLb: number;
    if (includeBoxTare) {
      exportedWeightLb = Math.max(ev.cost.billableWeightLb, ev.sku.actualWeightLb + ev.box.tareWeightLb);
    } else if (ev.cost.carrierId === 'amazon_fba') {
      exportedWeightLb =
        ev.cost.fbaTierName === 'Small Standard'
          ? ev.sku.actualWeightLb
          : Math.max(ev.cost.dimWeightLb, ev.sku.actualWeightLb);
    } else {
      const actualWithoutTareRounded = Math.ceil(ev.sku.actualWeightLb - EPS);
      exportedWeightLb = Math.max(ev.cost.dimWeightLb, actualWithoutTareRounded);
    }
    const variantGrams = Math.max(1, Math.round(exportedWeightLb * 453.59237));

    return {
      handle,
      title: ev.sku.name || ev.sku.sku,
      variantSku: ev.sku.sku,
      originalWeightLb: ev.sku.actualWeightLb,
      exportedWeightLb,
      variantGrams,
      variantWeightUnit: 'lb',
    };
  });
}

export function buildShopifyDimWeightCsv(evals: SkuEvaluation[], includeBoxTare = true): string {
  const header = 'Handle,Title,Variant SKU,Variant Grams,Variant Weight Unit';
  const rows = buildShopifyRows(evals, includeBoxTare).map((row) =>
    [
      sanitizeCsvCell(row.handle),
      sanitizeCsvCell(row.title),
      sanitizeCsvCell(row.variantSku),
      numericCell(row.variantGrams),
      sanitizeCsvCell(row.variantWeightUnit),
    ].join(',')
  );
  return [header, ...rows].join('\r\n');
}

export function buildBoxFleetSpecCsv(
  evals: SkuEvaluation[],
  cliffBySkuId: Record<string, SkuCliffResult>,
  carrierLabel: string
): string {
  const header = [
    'SKU',
    'Name',
    'Product L (in)',
    'Product W (in)',
    'Product H (in)',
    'Padding Per Side (in)',
    'Actual Weight (lb)',
    'Monthly Units',
    'Carrier Preset',
    'Assigned Box Code',
    'Box L (in)',
    'Box W (in)',
    'Box H (in)',
    'Box Unit Cost (USD)',
    'Box Tare (lb)',
    'Fitted Orientation (in)',
    'Void Air %',
    'Billable Weight (lb)',
    'Surcharge Flags',
    'Est Unit Cost (USD)',
    'Est Monthly Cost (USD)',
    'Cliff Trim Action',
    'Est Annual Cliff Savings (USD)',
  ].join(',');

  const rows = evals.map((ev) => {
    const cliff = cliffBySkuId[ev.sku.id];
    const rec = cliff?.bestSingleAxis ?? cliff?.bestAnyAxis ?? null;
    const orientationStr = `${ev.fit.orientedPadded[0]}x${ev.fit.orientedPadded[1]}x${ev.fit.orientedPadded[2]}`;
    const flagsStr = ev.cost.flagDetails.length > 0 ? ev.cost.flagDetails.join(' | ') : 'NONE';
    const cliffAction = rec ? rec.summaryLabel : 'Optimal';
    const annualSavings = rec ? rec.estimatedAnnualSavingsUsd : 0;

    return [
      sanitizeCsvCell(ev.sku.sku),
      sanitizeCsvCell(ev.sku.name || ev.sku.sku),
      numericCell(ev.sku.lengthIn, 2),
      numericCell(ev.sku.widthIn, 2),
      numericCell(ev.sku.heightIn, 2),
      numericCell(ev.sku.paddingIn, 2),
      numericCell(ev.sku.actualWeightLb, 2),
      numericCell(Math.round(ev.sku.monthlyUnits)),
      sanitizeCsvCell(carrierLabel),
      sanitizeCsvCell(ev.box.code),
      numericCell(ev.box.lengthIn, 2),
      numericCell(ev.box.widthIn, 2),
      numericCell(ev.box.heightIn, 2),
      numericCell(ev.box.unitCostUsd, 2),
      numericCell(ev.box.tareWeightLb, 2),
      sanitizeCsvCell(orientationStr),
      numericCell(ev.fit.airVoidPct, 1),
      numericCell(ev.cost.billableWeightLb, 2),
      sanitizeCsvCell(flagsStr),
      numericCell(ev.cost.totalLandedParcelCostUsd, 2),
      numericCell(ev.monthlyTotalUsd, 2),
      sanitizeCsvCell(cliffAction),
      numericCell(annualSavings, 2),
    ].join(',');
  });

  return [header, ...rows].join('\r\n');
}

export function buildSampleCsvTemplate(): string {
  return [
    'SKU,Name,L,W,H,Actual Weight,Monthly Units,Padding',
    'CND-8OZ-VAN,8oz Soy Candle Jar,4.00,4.00,4.50,0.95,650,0.75',
    'CND-TRV-TIN,Travel Tin 4-Pack,6.50,4.50,2.50,1.10,480,0.50',
    'HOM-DIFF-TRIO,Reed Diffuser Trio Box,12.50,10.00,8.00,2.40,360,1.00',
    'HOM-VASE-CER,Tall Fluted Ceramic Vase,16.50,11.50,6.50,3.80,240,1.00',
    'HOM-MIR-ARCH,Slim Arch Wall Mirror,46.50,10.00,5.00,11.50,120,1.00',
  ].join('\r\n');
}
