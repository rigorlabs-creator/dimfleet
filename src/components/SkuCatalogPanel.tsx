import React, { useEffect, useRef, useState } from 'react';
import { FREE_BATCH_SKU_LIMIT, MAX_CSV_FILE_BYTES } from '../engine/constants';
import { buildSampleCsvTemplate, importSkusFromCsv } from '../engine/csv';
import { validateSku } from '../engine/calculator';
import type {
  AllPresets,
  CarrierPresetId,
  CsvImportResult,
  SkuCliffResult,
  SkuEvaluation,
  SkuRecord,
  StockBox,
} from '../engine/types';
import { BoxLibraryPanel } from './BoxLibraryPanel';
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDiamond,
  IconDownload,
  IconPlus,
  IconTrash,
  IconUpload,
} from './Icons';

export type WorkspaceTab = 'batch' | 'single' | 'boxes';

interface SkuCatalogPanelProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  skus: SkuRecord[];
  singleSku: SkuRecord;
  onChangeSingleSku: (next: SkuRecord) => void;
  evalBySkuId: Record<string, SkuEvaluation>;
  cliffBySkuId: Record<string, SkuCliffResult>;
  selectedSkuId: string | null;
  onSelectSku: (id: string) => void;
  onUpdateSku: (id: string, patch: Partial<SkuRecord>) => void;
  onAddSku: () => void;
  onDuplicateSku: (id: string) => void;
  onDeleteSku: (id: string) => void;
  onReplaceSkus: (next: SkuRecord[]) => void;
  onAddFittedCustomBox: (sku: SkuRecord) => void;
  boxes: StockBox[];
  carrierId: CarrierPresetId;
  presets: AllPresets;
  onChangeBoxes: (next: StockBox[]) => void;
  onResetBoxes: () => void;
  isPro: boolean;
  onOpenProModal: (trigger: '>5 SKU CSV Import', detectedCount?: number) => void;
  onLoadSample: (id: 'candle_home' | 'apparel_cushion' | 'amazon_fba') => void;
  onNotify: (msg: string) => void;
  resetNonce?: number;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SkuCatalogPanel: React.FC<SkuCatalogPanelProps> = ({
  activeTab,
  onChangeTab,
  skus,
  singleSku,
  onChangeSingleSku,
  evalBySkuId,
  cliffBySkuId,
  selectedSkuId,
  onSelectSku,
  onUpdateSku,
  onAddSku,
  onDuplicateSku,
  onDeleteSku,
  onReplaceSkus,
  onAddFittedCustomBox,
  boxes,
  carrierId,
  presets,
  onChangeBoxes,
  onResetBoxes,
  isPro,
  onOpenProModal,
  onLoadSample,
  onNotify,
  resetNonce = 0,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importDiag, setImportDiag] = useState<CsvImportResult | null>(null);
  const [showDiagDetails, setShowDiagDetails] = useState(false);
  const [pendingOverLimitSkus, setPendingOverLimitSkus] = useState<SkuRecord[] | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // Track raw string edits for numeric cells so users can type invalid inputs (like "abc", "0", "-5") and see inline validation cleanly
  const [rawEdits, setRawEdits] = useState<Record<string, string>>({});
  const [singleRawEdits, setSingleRawEdits] = useState<Record<string, string>>({});

  // DEF-01: Auto-import pending >5 SKU CSV immediately when Pro Pack is activated
  useEffect(() => {
    if (isPro && pendingOverLimitSkus) {
      setRawEdits({});
      onReplaceSkus(pendingOverLimitSkus);
      setPendingOverLimitSkus(null);
      onNotify(`Imported all ${pendingOverLimitSkus.length} SKUs with Pro Pack.`);
    }
  }, [isPro, pendingOverLimitSkus]);

  // DEF-11: Clear local import/paste/edit buffers when Clear Local Data runs
  useEffect(() => {
    if (resetNonce === 0) return;
    setPasteMode(false);
    setPasteText('');
    setImportDiag(null);
    setShowDiagDetails(false);
    setPendingOverLimitSkus(null);
    setFileError(null);
    setRawEdits({});
    setSingleRawEdits({});
  }, [resetNonce]);

  const invalidSkuCount = skus.filter((s) => !validateSku(s, skus).valid).length;
  const activeBoxCount = boxes.filter((b) => b.active).length;

  const processCsvText = (text: string) => {
    setFileError(null);
    const result = importSkusFromCsv(text);
    setImportDiag(result);
    setShowDiagDetails(false);

    if (!result.ok) {
      setPendingOverLimitSkus(null);
      return;
    }

    if (result.validSkus.length === 0) {
      setPendingOverLimitSkus(null);
      return;
    }

    if (!isPro && result.validSkus.length > FREE_BATCH_SKU_LIMIT) {
      setPendingOverLimitSkus(result.validSkus);
      onNotify(
        `Detected ${result.validSkus.length} valid SKUs in CSV. Free tier previews first ${FREE_BATCH_SKU_LIMIT} SKUs.`
      );
      return;
    }

    setPendingOverLimitSkus(null);
    setRawEdits({});
    onReplaceSkus(result.validSkus);
    onNotify(`Imported ${result.validSkus.length} valid SKU${result.validSkus.length === 1 ? '' : 's'} locally.`);
  };

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_CSV_FILE_BYTES) {
      setFileError('File exceeds 2 MB browser-local limit. Please split your CSV or trim unused columns.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      processCsvText(String(reader.result ?? ''));
    };
    reader.onerror = () => {
      setFileError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelected(file);
  };

  const handleNumericChange = (
    skuId: string,
    field: 'lengthIn' | 'widthIn' | 'heightIn' | 'actualWeightLb' | 'monthlyUnits' | 'paddingIn',
    raw: string
  ) => {
    const key = `${skuId}:${field}`;
    setRawEdits((prev) => ({ ...prev, [key]: raw }));
    const cleaned = raw.trim().replace(/[$,]/g, '');
    if (cleaned === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
      onUpdateSku(skuId, { [field]: Number.NaN });
      return;
    }
    const val = Number(cleaned);
    onUpdateSku(skuId, { [field]: field === 'monthlyUnits' ? Math.round(val) : val });
  };

  const getCellDisplayValue = (
    sku: SkuRecord,
    field: 'lengthIn' | 'widthIn' | 'heightIn' | 'actualWeightLb' | 'monthlyUnits' | 'paddingIn'
  ): string => {
    const key = `${sku.id}:${field}`;
    if (key in rawEdits) return rawEdits[key];
    const v = sku[field];
    return Number.isFinite(v) ? String(v) : '';
  };

  const clearRawEdit = (skuId: string, field: string) => {
    const key = `${skuId}:${field}`;
    setRawEdits((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  type NumericSkuField = 'lengthIn' | 'widthIn' | 'heightIn' | 'actualWeightLb' | 'monthlyUnits' | 'paddingIn';

  const handleSingleNumericChange = (field: NumericSkuField, raw: string) => {
    setSingleRawEdits((prev) => ({ ...prev, [field]: raw }));
    const cleaned = raw.trim().replace(/[$,]/g, '');
    if (cleaned === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
      onChangeSingleSku({ ...singleSku, [field]: Number.NaN });
      return;
    }
    const val = Number(cleaned);
    onChangeSingleSku({ ...singleSku, [field]: field === 'monthlyUnits' ? Math.round(val) : val });
  };

  const getSingleDisplayValue = (field: NumericSkuField): string => {
    if (field in singleRawEdits) return singleRawEdits[field];
    const v = singleSku[field];
    return Number.isFinite(v) ? String(v) : '';
  };

  const clearSingleRawEdit = (field: NumericSkuField) => {
    setSingleRawEdits((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const singleValidation = validateSku(singleSku);
  const singleEval = evalBySkuId[singleSku.id];

  return (
    <section
      id="catalog"
      aria-label="SKU Catalog and Box Library"
      className="bg-white border border-[#DDD8CE] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Section Header + Workspace Mode Tabs */}
      <div className="px-4 pt-3.5 pb-0 border-b border-[#DDD8CE] bg-[#F7F5F0]/70">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#7C4A1D]">
              01 / SKU CATALOG &amp; CARTON LIBRARY
            </p>
            <h2 className="text-base sm:text-lg font-semibold text-[#0F172A]">
              Multi-SKU DIM Weight Workbench
            </h2>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-white border border-[#DDD8CE] text-[#334155]">
            {isPro
              ? `Pro Unlocked • ${skus.length} Local SKUs`
              : `Batch Mode: ${skus.length} / ${FREE_BATCH_SKU_LIMIT} Free SKUs`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1 -mb-px" role="tablist" aria-label="Workbench view">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'batch'}
            onClick={() => onChangeTab('batch')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-md border border-b-0 transition-colors min-h-[40px] ${
              activeTab === 'batch'
                ? 'bg-white text-[#0F172A] border-[#DDD8CE]'
                : 'bg-transparent text-[#475569] border-transparent hover:text-[#0F172A]'
            }`}
          >
            Batch Catalog ({skus.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'single'}
            onClick={() => onChangeTab('single')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-md border border-b-0 transition-colors min-h-[40px] ${
              activeTab === 'single'
                ? 'bg-white text-[#0F172A] border-[#DDD8CE]'
                : 'bg-transparent text-[#475569] border-transparent hover:text-[#0F172A]'
            }`}
          >
            Single-SKU Quick Check (Free Unlimited)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'boxes'}
            onClick={() => onChangeTab('boxes')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-t-md border border-b-0 transition-colors min-h-[40px] ${
              activeTab === 'boxes'
                ? 'bg-white text-[#0F172A] border-[#DDD8CE]'
                : 'bg-transparent text-[#475569] border-transparent hover:text-[#0F172A]'
            }`}
          >
            25-Box Library ({activeBoxCount} active)
          </button>
        </div>
      </div>

      {/* TAB 1: BATCH CATALOG */}
      {activeTab === 'batch' && (
        <div className="p-4 space-y-3.5">
          {/* Mandatory Pre-Upload Free vs. Pro Disclosure directly inside CSV Import panel (DF-C8) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-lg border border-dashed p-3 transition-colors ${
              isDragging
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#758294] bg-[#F1EFEA]/60'
            }`}
          >
            <p className="text-xs text-[#334155] mb-2">
              <strong className="text-[#0F172A]">Free tier supports up to 5 SKUs in batch mode</strong> (unlimited single-SKU checks).
              Importing &gt;5 SKUs requires <strong>DimFleet Pro ($29 one-time)</strong>. Your catalog stays 100% in your browser.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    handleFileSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold"
                >
                  <IconUpload className="w-3.5 h-3.5" />
                  Browse or Drop CSV
                </button>
                <button
                  type="button"
                  onClick={() => setPasteMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded bg-white border border-[#758294] text-[#0F172A] hover:bg-[#F7F5F0] text-xs font-semibold"
                >
                  {pasteMode ? 'Close Paste Box' : 'Paste CSV Rows'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('dimfleet-sample-template.csv', buildSampleCsvTemplate())}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline px-2 py-1"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  Download Sample CSV Template
                </button>
              </div>
              <span className="text-[11px] font-mono text-[#475569]">
                Headers: SKU, Name, L, W, H, Actual Weight, Monthly Units, Padding
              </span>
            </div>

            {pasteMode && (
              <div className="mt-3 space-y-2">
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={'SKU,Name,L,W,H,Actual Weight,Monthly Units,Padding\nMY-SKU-01,Glass Vase,12,8,6,2.1,250,0.5'}
                  className="w-full p-2.5 rounded border border-[#758294] bg-white font-mono text-xs text-[#0F172A]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      processCsvText(pasteText);
                      setPasteMode(false);
                    }}
                    className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold"
                  >
                    Import Pasted CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteText('')}
                    className="px-2.5 py-1.5 rounded border border-[#DDD8CE] bg-white text-xs text-[#475569]"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* File Size / Read Error */}
          {fileError && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] font-medium">
              {fileError}
            </div>
          )}

          {/* Free-Tier >5 SKU CSV Honest Gate Banner (AC-05 / DF-C8) */}
          {pendingOverLimitSkus && (
            <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-2.5">
              <p className="leading-relaxed">
                <strong>
                  Detected {pendingOverLimitSkus.length} valid SKUs in your CSV.
                </strong>{' '}
                Free tier previews the first {FREE_BATCH_SKU_LIMIT} SKUs in batch mode; enter a DimFleet Pro key ($29 one-time) to import all{' '}
                {pendingOverLimitSkus.length} rows locally.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const firstFive = pendingOverLimitSkus.slice(0, FREE_BATCH_SKU_LIMIT);
                    setRawEdits({});
                    onReplaceSkus(firstFive);
                    setPendingOverLimitSkus(null);
                    onNotify(`Loaded first ${firstFive.length} SKUs (Free Preview).`);
                  }}
                  className="px-3 py-1.5 min-h-[38px] rounded bg-white border border-[#92400E] text-[#92400E] hover:bg-[#FEF3C7] font-semibold"
                >
                  Load First 5 SKUs (Free Preview)
                </button>
                <button
                  type="button"
                  onClick={() => onOpenProModal('>5 SKU CSV Import', pendingOverLimitSkus.length)}
                  className="px-3 py-1.5 min-h-[38px] rounded bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold"
                >
                  Unlock Full Catalog (Pro — $29 One-Time)
                </button>
              </div>
            </div>
          )}

          {/* CSV Import Diagnostics Summary (AC-04) */}
          {importDiag && (!importDiag.ok || importDiag.skippedRows.length > 0 || importDiag.warnings.length > 0) && (
            <div
              className={`p-3 rounded-md border text-xs space-y-1.5 ${
                !importDiag.ok
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
              }`}
            >
              {!importDiag.ok ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>CSV Import Failed:</strong> Missing required columns:{' '}
                    <span className="num-spec font-bold">{importDiag.missingHeaders.join(', ')}</span>.
                  </span>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('dimfleet-sample-template.csv', buildSampleCsvTemplate())}
                    className="px-2.5 py-1 rounded bg-white border border-[#DC2626] text-[#991B1B] font-semibold"
                  >
                    Download Sample CSV Template
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Imported <strong>{importDiag.validSkus.length}</strong> valid row(s); skipped{' '}
                      <strong>{importDiag.skippedRows.length}</strong> malformed row(s).
                      {importDiag.truncatedMaxRows && ' (Capped at 2,000 rows for browser speed.)'}
                    </span>
                    {importDiag.skippedRows.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowDiagDetails((v) => !v)}
                        className="underline font-semibold"
                      >
                        {showDiagDetails ? 'Hide details' : 'View details'}
                      </button>
                    )}
                  </div>
                  {showDiagDetails && (
                    <ul className="list-disc pl-5 space-y-0.5 num-spec text-[11px]">
                      {importDiag.skippedRows.slice(0, 25).map((err, idx) => (
                        <li key={idx}>
                          Row {err.rowNumber} ({err.rawSku}): {err.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                  {importDiag.warnings.length > 0 && (
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                      {importDiag.warnings.slice(0, 5).map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}

          {/* Invalid Inline Rows Banner (AC-03) */}
          {invalidSkuCount > 0 && (
            <div className="p-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center gap-2">
              <IconAlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>
                <strong>
                  {invalidSkuCount} row{invalidSkuCount === 1 ? ' has' : 's have'} validation errors
                </strong>{' '}
                and {invalidSkuCount === 1 ? 'is' : 'are'} excluded from aggregate totals and CSV exports until corrected.
              </span>
            </div>
          )}

          {/* SKU Table or Empty State */}
          {skus.length === 0 ? (
            <div className="p-8 rounded-lg border border-dashed border-[#DDD8CE] bg-drafting-grid text-center space-y-3">
              <p className="text-sm font-semibold text-[#0F172A]">No SKUs in your workbench yet</p>
              <p className="text-xs text-[#475569] max-w-md mx-auto">
                Add a single SKU manually, paste/upload a CSV (free up to 5 SKUs), or click any sample catalog to see live 3D box fit and Cliff Radar savings in 5 seconds.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onAddSku}
                  className="px-3.5 py-2 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <IconPlus className="w-3.5 h-3.5" /> Add First SKU
                </button>
                <button
                  type="button"
                  onClick={() => onLoadSample('candle_home')}
                  className="px-3 py-2 rounded bg-white border border-[#DDD8CE] text-xs font-medium text-[#334155] hover:border-[#758294]"
                >
                  Load Candle &amp; Home
                </button>
                <button
                  type="button"
                  onClick={() => onLoadSample('apparel_cushion')}
                  className="px-3 py-2 rounded bg-white border border-[#DDD8CE] text-xs font-medium text-[#334155] hover:border-[#758294]"
                >
                  Load Apparel &amp; Cushion
                </button>
                <button
                  type="button"
                  onClick={() => onLoadSample('amazon_fba')}
                  className="px-3 py-2 rounded bg-white border border-[#DDD8CE] text-xs font-medium text-[#334155] hover:border-[#758294]"
                >
                  Load Amazon FBA
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="md:hidden text-[11px] text-[#475569]">
                  Swipe table horizontally to edit all dimensions →
                </p>
                <p className="hidden md:block text-[11px] text-[#475569]">
                  Click any row to inspect its 6-axis 3D fit. Padding / side (in) adds 2× to L, W, H.
                </p>
                <button
                  type="button"
                  onClick={onAddSku}
                  disabled={!isPro && skus.length >= FREE_BATCH_SKU_LIMIT}
                  title={
                    !isPro && skus.length >= FREE_BATCH_SKU_LIMIT
                      ? 'Free batch mode supports up to 5 SKUs. Use Single-SKU Quick Check or Pro Pack for >5 SKUs.'
                      : 'Add a new SKU row'
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shrink-0"
                >
                  <IconPlus className="w-3.5 h-3.5" /> Add SKU Row
                </button>
              </div>

              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[820px] border-collapse text-xs border border-[#DDD8CE] rounded-md">
                  <thead>
                    <tr className="bg-[#F1EFEA] text-[#475569] text-[10px] uppercase tracking-wider">
                      <th className="p-2 text-left sticky left-0 z-10 bg-[#F1EFEA] shadow-[2px_0_4px_rgba(15,23,42,0.06)] w-[122px]">
                        SKU
                      </th>
                      <th className="p-2 text-left min-w-[140px]">Product Name</th>
                      <th className="p-2 text-right w-[64px]">L&quot;</th>
                      <th className="p-2 text-right w-[64px]">W&quot;</th>
                      <th className="p-2 text-right w-[64px]">H&quot;</th>
                      <th className="p-2 text-right w-[68px]">Wt (lb)</th>
                      <th
                        className="p-2 text-right w-[62px]"
                        title="Padding / side (in) — adds 2× to L, W, H"
                      >
                        Pad/side
                      </th>
                      <th className="p-2 text-right w-[74px]">Mo. Units</th>
                      <th className="p-2 text-left w-[90px]">Best Box</th>
                      <th className="p-2 text-right w-[72px]">Billable</th>
                      <th className="p-2 text-left w-[108px]">Cliff Status</th>
                      <th className="p-2 text-center w-[66px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD8CE] bg-white">
                    {skus.map((sku) => {
                      const validation = validateSku(sku, skus);
                      const ev = evalBySkuId[sku.id];
                      const cliff = cliffBySkuId[sku.id];
                      const isSelected = selectedSkuId === sku.id;
                      const isDup = validation.warnings.includes('Duplicate SKU code');

                      return (
                        <tr
                          key={sku.id}
                          onClick={() => onSelectSku(sku.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#EFF6FF]/75' : 'hover:bg-[#F7F5F0]/70'
                          }`}
                        >
                          <td
                            className={`p-1.5 sticky left-0 z-10 shadow-[2px_0_4px_rgba(15,23,42,0.06)] ${
                              isSelected ? 'bg-[#EFF6FF] border-l-[3px] border-l-[#1D4ED8]' : 'bg-white'
                            }`}
                          >
                            <input
                              type="text"
                              value={sku.sku}
                              aria-label="SKU code"
                              aria-invalid={Boolean(validation.errors.sku)}
                              title={validation.errors.sku || (isDup ? 'Duplicate SKU code' : undefined)}
                              onChange={(e) => onUpdateSku(sku.id, { sku: e.target.value })}
                              className={`w-full h-8 px-1.5 rounded border num-spec text-base sm:text-[12px] font-semibold ${
                                validation.errors.sku
                                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                                  : 'border-transparent hover:border-[#758294] focus:border-[#1D4ED8] focus:bg-white text-[#0F172A]'
                              }`}
                            />
                            {isDup && (
                              <span className="block text-[10px] text-[#92400E] px-1">Duplicate SKU</span>
                            )}
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={sku.name}
                              aria-label={`Product name for ${sku.sku}`}
                              aria-invalid={Boolean(validation.errors.name)}
                              title={validation.errors.name}
                              onChange={(e) => onUpdateSku(sku.id, { name: e.target.value })}
                              className={`w-full h-8 px-1.5 rounded border text-base sm:text-[13px] ${
                                validation.errors.name
                                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                                  : 'border-transparent hover:border-[#758294] focus:border-[#1D4ED8] focus:bg-white text-[#334155]'
                              }`}
                            />
                          </td>
                          {(
                            [
                              ['lengthIn', 'decimal', 'Length'],
                              ['widthIn', 'decimal', 'Width'],
                              ['heightIn', 'decimal', 'Height'],
                              ['actualWeightLb', 'decimal', 'Weight'],
                              ['paddingIn', 'decimal', 'Padding per side'],
                              ['monthlyUnits', 'numeric', 'Monthly units'],
                            ] as const
                          ).map(([field, mode, label]) => {
                            const errMsg = validation.errors[field];
                            return (
                              <td key={field} className="p-1">
                                <input
                                  type="text"
                                  inputMode={mode}
                                  aria-label={`${label} for ${sku.sku}`}
                                  aria-invalid={Boolean(errMsg)}
                                  title={errMsg}
                                  value={getCellDisplayValue(sku, field)}
                                  onChange={(e) => handleNumericChange(sku.id, field, e.target.value)}
                                  onBlur={() => {
                                    if (!errMsg) clearRawEdit(sku.id, field);
                                  }}
                                  className={`w-full h-8 px-1.5 text-right rounded border num-spec text-base sm:text-[12.5px] ${
                                    errMsg
                                      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                                      : 'border-transparent hover:border-[#758294] focus:border-[#1D4ED8] focus:bg-white text-[#0F172A]'
                                  }`}
                                />
                              </td>
                            );
                          })}
                          <td className="p-1.5 whitespace-nowrap">
                            {!validation.valid || !ev ? (
                              <span className="text-[11px] font-semibold text-[#991B1B]">Fix input</span>
                            ) : ev.noStockBoxFit ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddFittedCustomBox(sku);
                                }}
                                className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2]"
                                title="No stock box fits — click to add a fitted custom box"
                              >
                                + Custom Fit
                              </button>
                            ) : (
                              <span className="num-spec text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#FBF5EE] border border-[#E7CFAF] text-[#7C4A1D]">
                                {ev.box.code === 'FBA-UNIT' ? ev.cost.fbaTierName : ev.box.code}
                              </span>
                            )}
                          </td>
                          <td className="p-1.5 text-right num-spec whitespace-nowrap">
                            {validation.valid && ev ? (
                              <div>
                                <span className="font-semibold text-[#0F172A]">{ev.cost.billableWeightLb} lb</span>
                                {ev.cost.isDimDriven && (
                                  <span className="ml-1 text-[9px] px-1 py-0.2 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-bold">
                                    DIM
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </td>
                          <td className="p-1.5 whitespace-nowrap">
                            {!validation.valid || !cliff ? (
                              <span className="text-[11px] text-[#991B1B] font-semibold">Invalid</span>
                            ) : cliff.severity === 'critical' ? (
                              <span className="inline-flex items-center gap-1 bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                                <IconAlertTriangle className="w-3 h-3" /> Critical Cliff
                              </span>
                            ) : cliff.severity === 'near' ? (
                              <span className="inline-flex items-center gap-1 bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                                <IconDiamond className="w-2.5 h-2.5" /> Near Cliff
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                                <IconCheck className="w-3 h-3" /> Optimal Fit
                              </span>
                            )}
                          </td>
                          <td className="p-1 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Duplicate ${sku.sku}`}
                                disabled={!isPro && skus.length >= FREE_BATCH_SKU_LIMIT}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDuplicateSku(sku.id);
                                }}
                                className="p-1.5 rounded text-[#475569] hover:text-[#0F172A] hover:bg-[#F1EFEA] disabled:opacity-40"
                                title="Duplicate SKU"
                              >
                                <IconCopy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${sku.sku}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteSku(sku.id);
                                }}
                                className="p-1.5 rounded text-[#475569] hover:text-[#991B1B] hover:bg-[#FEF2F2]"
                                title="Delete SKU"
                              >
                                <IconTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: SINGLE-SKU QUICK CHECK (ALWAYS FREE UNLIMITED) */}
      {activeTab === 'single' && (
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Single-SKU Quick Check — Free Forever, Unlimited Runs
              </h3>
              <p className="text-xs text-[#475569]">
                Test any product dimension, weight, and per-side padding immediately against the 25-box library and active carrier benchmark.
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-semibold">
              Unlimited Free
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="col-span-2">
              <span className="font-semibold text-[#334155] block mb-1">SKU Code</span>
              <input
                type="text"
                value={singleSku.sku}
                aria-invalid={Boolean(singleValidation.errors.sku)}
                title={singleValidation.errors.sku}
                onChange={(e) => onChangeSingleSku({ ...singleSku, sku: e.target.value })}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.sku ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label className="col-span-2">
              <span className="font-semibold text-[#334155] block mb-1">Product Name</span>
              <input
                type="text"
                value={singleSku.name}
                aria-invalid={Boolean(singleValidation.errors.name)}
                title={singleValidation.errors.name}
                onChange={(e) => onChangeSingleSku({ ...singleSku, name: e.target.value })}
                className={`w-full h-10 px-2.5 rounded border text-base sm:text-[13px] ${
                  singleValidation.errors.name ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label>
              <span className="font-semibold text-[#334155] block mb-1">Length (in)</span>
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={Boolean(singleValidation.errors.lengthIn)}
                title={singleValidation.errors.lengthIn}
                value={getSingleDisplayValue('lengthIn')}
                onChange={(e) => handleSingleNumericChange('lengthIn', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.lengthIn) clearSingleRawEdit('lengthIn');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.lengthIn ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label>
              <span className="font-semibold text-[#334155] block mb-1">Width (in)</span>
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={Boolean(singleValidation.errors.widthIn)}
                title={singleValidation.errors.widthIn}
                value={getSingleDisplayValue('widthIn')}
                onChange={(e) => handleSingleNumericChange('widthIn', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.widthIn) clearSingleRawEdit('widthIn');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.widthIn ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label>
              <span className="font-semibold text-[#334155] block mb-1">Height (in)</span>
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={Boolean(singleValidation.errors.heightIn)}
                title={singleValidation.errors.heightIn}
                value={getSingleDisplayValue('heightIn')}
                onChange={(e) => handleSingleNumericChange('heightIn', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.heightIn) clearSingleRawEdit('heightIn');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.heightIn ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label>
              <span className="font-semibold text-[#334155] block mb-1">Actual Weight (lb)</span>
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={Boolean(singleValidation.errors.actualWeightLb)}
                title={singleValidation.errors.actualWeightLb}
                value={getSingleDisplayValue('actualWeightLb')}
                onChange={(e) => handleSingleNumericChange('actualWeightLb', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.actualWeightLb) clearSingleRawEdit('actualWeightLb');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.actualWeightLb ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label className="col-span-2">
              <span className="font-semibold text-[#334155] block mb-1">
                Padding / side (in) — adds 2× to L, W, H
              </span>
              <input
                type="text"
                inputMode="decimal"
                aria-invalid={Boolean(singleValidation.errors.paddingIn)}
                title={singleValidation.errors.paddingIn}
                value={getSingleDisplayValue('paddingIn')}
                onChange={(e) => handleSingleNumericChange('paddingIn', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.paddingIn) clearSingleRawEdit('paddingIn');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.paddingIn ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
            <label className="col-span-2">
              <span className="font-semibold text-[#334155] block mb-1">Monthly Units</span>
              <input
                type="text"
                inputMode="numeric"
                aria-invalid={Boolean(singleValidation.errors.monthlyUnits)}
                title={singleValidation.errors.monthlyUnits}
                value={getSingleDisplayValue('monthlyUnits')}
                onChange={(e) => handleSingleNumericChange('monthlyUnits', e.target.value)}
                onBlur={() => {
                  if (!singleValidation.errors.monthlyUnits) clearSingleRawEdit('monthlyUnits');
                }}
                className={`w-full h-10 px-2.5 rounded border num-spec text-base sm:text-[13px] ${
                  singleValidation.errors.monthlyUnits ? 'border-[#DC2626] bg-[#FEF2F2]' : 'border-[#758294]'
                }`}
              />
            </label>
          </div>

          {!singleValidation.valid ? (
            <div className="p-3 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {Object.values(singleValidation.errors).join(' · ')}
            </div>
          ) : (
            singleEval && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-[#F7F5F0] border border-[#DDD8CE]">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Assigned Carton</div>
                  <div className="num-spec text-sm font-bold text-[#7C4A1D] mt-0.5">
                    {singleEval.box.code} ({singleEval.box.lengthIn}×{singleEval.box.widthIn}×{singleEval.box.heightIn}&quot;)
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Sim. Billable Wt</div>
                  <div className="num-spec text-sm font-bold text-[#0F172A] mt-0.5">
                    {singleEval.cost.billableWeightLb} lb
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Est. Unit Landed</div>
                  <div className="num-spec text-sm font-bold text-[#0F172A] mt-0.5">
                    ${singleEval.cost.totalLandedParcelCostUsd.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Est. Monthly Spend</div>
                  <div className="num-spec text-sm font-bold text-[#0F172A] mt-0.5">
                    ${singleEval.monthlyTotalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* TAB 3: 25-BOX LIBRARY */}
      {activeTab === 'boxes' && (
        <div className="p-4">
          <BoxLibraryPanel
            boxes={boxes}
            carrierId={carrierId}
            presets={presets}
            onChangeBoxes={onChangeBoxes}
            onResetBoxes={onResetBoxes}
            resetNonce={resetNonce}
          />
        </div>
      )}
    </section>
  );
};
