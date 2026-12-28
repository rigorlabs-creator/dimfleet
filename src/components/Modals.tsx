import React, { useEffect, useState } from 'react';
import { COMPLIANCE_COPY, PRO_CHECKOUT_URL } from '../engine/constants';
import { buildBoxFleetSpecCsv, buildShopifyDimWeightCsv, buildShopifyRows } from '../engine/csv';
import { normalizeProLicenseKey, validateProLicenseKey } from '../engine/license';
import type { SkuCliffResult, SkuEvaluation } from '../engine/types';
import {
  DimFleetLogo,
  IconAlertTriangle,
  IconCheck,
  IconClose,
  IconCopy,
  IconDownload,
  IconLink,
  IconTrash,
} from './Icons';

export type ProTriggerSource =
  | 'Header CTA'
  | '>5 SKU CSV Import'
  | 'Shopify DIM-Adjusted Weight CSV'
  | 'Box-Fleet Spec CSV'
  | 'Unbranded Pack-Station PDF';

export function buildProMailtoHref(trigger: ProTriggerSource, detectedSkuCount?: number): string {
  const subject = `DimFleet Pro Pack ($29 One-Time) — Priority Checkout Access [${trigger}]`;
  const skuLine =
    detectedSkuCount && detectedSkuCount > 5
      ? `${detectedSkuCount} SKUs (detected from local CSV)`
      : '[e.g., 25 / 100 / 500+]';
  const body = [
    'Hi RigorLabs team,',
    '',
    'I would like priority checkout access for the DimFleet Pro Pack ($29 one-time purchase) when self-serve checkout goes live.',
    '',
    `- Estimated SKU count: ${skuLine}`,
    `- Primary workflow needed: ${trigger}`,
    '',
    'Please send my one-time $29 checkout link once live.',
    '',
    'Thanks!',
  ].join('\n');
  return `mailto:support@rigorlabs.dev?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function useEscapeToClose(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);
}

function triggerCsvDownload(filename: string, content: string) {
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

/* ==================== 1. TRUTHFUL DAY-1 $29 PRO MODAL (DF-C8) ==================== */

interface ProModalProps {
  open: boolean;
  onClose: () => void;
  isPro: boolean;
  proKey: string | null;
  trigger: ProTriggerSource;
  detectedSkuCount?: number;
  onActivateProKey: (normalizedKey: string) => void;
  onDeactivateProKey: () => void;
  onNotify: (msg: string) => void;
}

export const ProModal: React.FC<ProModalProps> = ({
  open,
  onClose,
  isPro,
  proKey,
  trigger,
  detectedSkuCount,
  onActivateProKey,
  onDeactivateProKey,
  onNotify,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (open) {
      setKeyError(null);
      setCopiedEmail(false);
    }
  }, [open]);

  if (!open) return null;

  const mailtoHref = buildProMailtoHref(trigger, detectedSkuCount);

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeProLicenseKey(keyInput);
    if (!validateProLicenseKey(normalized)) {
      setKeyError('Invalid license key format or checksum. Check for typos (format: DFPRO-XXXX-XXXX-XXXX).');
      return;
    }
    setKeyError(null);
    setKeyInput('');
    onActivateProKey(normalized);
    onNotify('DimFleet Pro Pack unlocked in this browser! All exports and unlimited local SKUs are now active.');
    onClose();
  };

  const handleCopyEmailTemplate = async () => {
    const plain = `To: support@rigorlabs.dev\nSubject: DimFleet Pro Pack ($29 One-Time) — Priority Checkout Access [${trigger}]\n\nHi RigorLabs team,\n\nPlease send my one-time $29 checkout link for DimFleet Pro Pack when live.\n\n- Estimated SKU count: ${detectedSkuCount && detectedSkuCount > 5 ? detectedSkuCount : '[e.g., 25 / 100 / 500+]'}\n- Primary workflow needed: ${trigger}`;
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedEmail(true);
      onNotify('Email address (support@rigorlabs.dev) and request template copied.');
    } catch {
      onNotify('Email: support@rigorlabs.dev');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-xl w-full max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DDD8CE] bg-[#F7F5F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <DimFleetLogo className="w-6 h-6 shrink-0" />
            <h2 id="pro-modal-title" className="text-sm sm:text-base font-bold text-[#0F172A]">
              {COMPLIANCE_COPY.proModalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro Pack dialog"
            className="p-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E6E2D8]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs sm:text-[13px] text-[#334155]">
          {isPro ? (
            <div className="p-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] space-y-2.5">
              <div className="flex items-center gap-2 text-[#065F46] font-bold text-sm">
                <IconCheck className="w-4 h-4" />
                DimFleet Pro Pack Active in This Browser
              </div>
              <p className="text-xs text-[#065F46]">
                Active license key: <span className="num-spec font-bold">{proKey}</span>
              </p>
              <p className="text-xs text-[#334155]">
                Unlocked: Unlimited browser-local CSV import (up to 2,000 SKUs), Shopify DIM-Adjusted Weight CSV export, Full Box-Fleet Spec CSV export, and unbranded Pack-Station PDF wall charts.
              </p>
              <button
                type="button"
                onClick={() => {
                  onDeactivateProKey();
                  onNotify('Pro license key removed from this browser.');
                }}
                className="px-3 py-1.5 rounded border border-[#DC2626] text-[#991B1B] bg-white hover:bg-[#FEF2F2] text-xs font-semibold"
              >
                Remove License Key from This Browser
              </button>
            </div>
          ) : (
            <>
              {/* Verbatim Counsel Section 5.1 #4 Copy */}
              <div className="space-y-2 leading-relaxed">
                <p className="text-[#0F172A] font-medium">{COMPLIANCE_COPY.proModalDescription}</p>
                <p className="italic text-[#475569]">{COMPLIANCE_COPY.proModalStatus}</p>
              </div>

              {/* Truthful Side-by-Side Feature Comparison */}
              <div className="overflow-x-auto border border-[#DDD8CE] rounded-lg">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F1EFEA] text-[#475569] text-[10px] uppercase tracking-wider">
                      <th className="p-2 text-left">Capability</th>
                      <th className="p-2 text-center">Free ($0)</th>
                      <th className="p-2 text-center text-[#0F172A]">Pro ($29 Once)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD8CE]">
                    <tr>
                      <td className="p-2 font-medium text-[#0F172A]">Single-SKU 3D Fit &amp; Cliff Radar</td>
                      <td className="p-2 text-center">Unlimited</td>
                      <td className="p-2 text-center font-semibold text-[#065F46]">Unlimited</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium text-[#0F172A]">Batch Catalog &amp; CSV Import</td>
                      <td className="p-2 text-center">Up to 5 SKUs</td>
                      <td className="p-2 text-center font-semibold text-[#065F46]">Unlimited (≤2,000)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium text-[#0F172A]">Shopify DIM-Adjusted Weight CSV</td>
                      <td className="p-2 text-center">3-row preview</td>
                      <td className="p-2 text-center font-semibold text-[#065F46]">Full CSV Export</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium text-[#0F172A]">Full Box-Fleet Spec CSV</td>
                      <td className="p-2 text-center">3-row preview</td>
                      <td className="p-2 text-center font-semibold text-[#065F46]">Full CSV Export</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-medium text-[#0F172A]">Pack-Station Wall Chart PDF</td>
                      <td className="p-2 text-center">≤5 SKUs (footer)</td>
                      <td className="p-2 text-center font-semibold text-[#065F46]">Full &amp; Unbranded</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Option 1: Honest Priority Checkout Access (mailto: zero-backend $0 default) */}
              <div className="p-4 rounded-lg bg-[#F7F5F0] border border-[#DDD8CE] space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#7C4A1D]">
                  Option 1 — Priority Checkout Access
                </div>
                <a
                  href={PRO_CHECKOUT_URL ?? mailtoHref}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-xs sm:text-sm transition-colors"
                >
                  Request Priority Checkout Access ($29 One-Time)
                </a>
                <p className="text-[11px] text-[#475569] leading-relaxed">
                  Opens your email client pre-addressed to <span className="num-spec font-semibold">support@rigorlabs.dev</span>.
                  We only use your email to send your one-time $29 purchase link when live — no newsletters or third-party sharing.
                </p>
                <button
                  type="button"
                  onClick={handleCopyEmailTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  <IconCopy className="w-3.5 h-3.5" />
                  {copiedEmail ? 'Copied support@rigorlabs.dev & template ✓' : 'No mail app? Copy support@rigorlabs.dev & request template'}
                </button>
              </div>

              {/* Option 2: Already Have a Pro License Key */}
              <form onSubmit={handleActivate} className="space-y-2 pt-2 border-t border-[#DDD8CE]">
                <label htmlFor="pro-key-input" className="block text-xs font-bold text-[#0F172A]">
                  Already have a Pro License Key?
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="pro-key-input"
                    type="text"
                    value={keyInput}
                    onChange={(e) => {
                      setKeyInput(e.target.value);
                      setKeyError(null);
                    }}
                    placeholder="DFPRO-XXXX-XXXX-XXXX"
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 h-10 px-3 rounded border border-[#758294] num-spec text-base sm:text-sm text-[#0F172A] uppercase"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold shrink-0"
                  >
                    Activate Pro Key
                  </button>
                </div>
                {keyError ? (
                  <p role="alert" className="text-xs font-semibold text-[#991B1B]">
                    {keyError}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#475569]">
                    Validated locally in your browser — zero server calls or account login required.
                  </p>
                )}
              </form>

              <p className="text-[11px] text-[#475569] text-center pt-1">
                One-time $29 USD payment · Zero recurring subscription · 14-day refund policy (see /terms).
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. SHOPIFY DIM-ADJUSTED WEIGHT CSV MODAL (DF-C3, DF-C7) ==================== */

interface ShopifyExportModalProps {
  open: boolean;
  onClose: () => void;
  evals: SkuEvaluation[];
  isPro: boolean;
  onOpenProModal: () => void;
  onNotify: (msg: string) => void;
}

export const ShopifyExportModal: React.FC<ShopifyExportModalProps> = ({
  open,
  onClose,
  evals,
  isPro,
  onOpenProModal,
  onNotify,
}) => {
  const [acknowledged, setAcknowledged] = useState(false);
  const [includeTare, setIncludeTare] = useState(true);

  useEscapeToClose(open, onClose);

  // DF-C3: Checkbox MUST reset to unchecked every time modal opens
  useEffect(() => {
    if (open) {
      setAcknowledged(false);
    }
  }, [open]);

  if (!open) return null;

  const previewRows = buildShopifyRows(evals, includeTare).slice(0, 3);
  const today = new Date().toISOString().slice(0, 10);

  const handleDownload = () => {
    if (!acknowledged || !isPro || evals.length === 0) return;
    const csv = buildShopifyDimWeightCsv(evals, includeTare);
    triggerCsvDownload(`dimfleet-shopify-dim-weights-${today}.csv`, csv);
    onNotify(`Downloaded Shopify DIM-Adjusted Weight CSV (${evals.length} SKUs).`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopify-export-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-2xl w-full max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DDD8CE] bg-[#F7F5F0] flex items-center justify-between gap-3">
          <div>
            <h2 id="shopify-export-title" className="text-sm sm:text-base font-bold text-[#0F172A]">
              Export Shopify &ldquo;DIM-Adjusted Weight&rdquo; CSV
            </h2>
            <p className="text-xs text-[#475569]">
              Plain-text Shopify product CSV weight columns: Handle, Title, Variant SKU, Variant Grams, Variant Weight Unit
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shopify CSV modal"
            className="p-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E6E2D8]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Mandatory DF-C3 Verbatim Counsel Section 5.1 #2 Operational Warning Box */}
          <div className="bg-[#FEF2F2] border-2 border-[#DC2626] rounded-lg p-4 text-[#991B1B] leading-relaxed">
            <div className="flex items-start gap-2.5">
              <IconAlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" />
              <p>
                <strong>Important Shopify Weight-Override Warning:</strong>{' '}
                {COMPLIANCE_COPY.shopifyOverrideWarning}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={includeTare}
                onChange={(e) => setIncludeTare(e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
              Include Box Tare Weight in actual gross weight comparison
            </label>
            <span className="text-[11px] font-mono text-[#475569]">
              Previewing first {previewRows.length} of {evals.length} valid SKUs
            </span>
          </div>

          {/* 3-Row Live Preview Table */}
          <div className="overflow-x-auto border border-[#DDD8CE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F1EFEA] text-[#475569] text-[10px] uppercase tracking-wider">
                  <th className="p-2 text-left">Handle</th>
                  <th className="p-2 text-left">Variant SKU</th>
                  <th className="p-2 text-right">Original Wt</th>
                  <th className="p-2 text-right">DIM-Adj Wt</th>
                  <th className="p-2 text-right">Variant Grams</th>
                  <th className="p-2 text-center">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CE] num-spec">
                {previewRows.map((row) => (
                  <tr key={row.handle}>
                    <td className="p-2 text-[#334155]">{row.handle}</td>
                    <td className="p-2 font-semibold text-[#0F172A]">{row.variantSku}</td>
                    <td className="p-2 text-right">{row.originalWeightLb.toFixed(2)} lb</td>
                    <td className="p-2 text-right font-bold text-[#92400E]">{row.exportedWeightLb.toFixed(2)} lb</td>
                    <td className="p-2 text-right font-bold text-[#0F172A]">{row.variantGrams.toLocaleString()}</td>
                    <td className="p-2 text-center">{row.variantWeightUnit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-[#475569]">
            <strong>CSV Formula-Injection Protection (RFC-4180):</strong> All text cells starting with{' '}
            <code className="font-mono">=</code>, <code className="font-mono">+</code>,{' '}
            <code className="font-mono">-</code>, <code className="font-mono">@</code>, tab, or carriage return are automatically neutralized for safe viewing in Excel and Google Sheets.
          </p>

          {/* Mandatory Unchecked Acknowledgement Checkbox */}
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="w-4 h-4 mt-0.5 shrink-0 accent-[#1D4ED8]"
            />
            <span className="font-medium leading-relaxed">
              I have read this warning and will back up my Shopify CSV and test on 1–3 sample SKUs before bulk import.
            </span>
          </label>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#DDD8CE]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded border border-[#DDD8CE] text-xs font-semibold text-[#334155] hover:bg-[#F7F5F0]"
            >
              Cancel
            </button>
            {isPro ? (
              <button
                type="button"
                disabled={!acknowledged || evals.length === 0}
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold"
              >
                <IconDownload className="w-4 h-4" />
                Download Shopify CSV ({evals.length} SKUs)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProModal();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold"
              >
                Unlock Pro Pack ($29 One-Time) to Download
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. FULL BOX-FLEET SPEC CSV MODAL (DF-C7) ==================== */

interface FleetSpecExportModalProps {
  open: boolean;
  onClose: () => void;
  evals: SkuEvaluation[];
  cliffBySkuId: Record<string, SkuCliffResult>;
  carrierLabel: string;
  isPro: boolean;
  onOpenProModal: () => void;
  onNotify: (msg: string) => void;
}

export const FleetSpecExportModal: React.FC<FleetSpecExportModalProps> = ({
  open,
  onClose,
  evals,
  cliffBySkuId,
  carrierLabel,
  isPro,
  onOpenProModal,
  onNotify,
}) => {
  useEscapeToClose(open, onClose);
  if (!open) return null;

  const today = new Date().toISOString().slice(0, 10);
  const preview = evals.slice(0, 3);

  const handleDownload = () => {
    if (!isPro || evals.length === 0) return;
    const csv = buildBoxFleetSpecCsv(evals, cliffBySkuId, carrierLabel);
    triggerCsvDownload(`dimfleet-box-fleet-spec-${today}.csv`, csv);
    onNotify(`Downloaded Full Box-Fleet Spec CSV (${evals.length} SKUs).`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fleet-export-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-2xl w-full max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DDD8CE] bg-[#F7F5F0] flex items-center justify-between gap-3">
          <div>
            <h2 id="fleet-export-title" className="text-sm sm:text-base font-bold text-[#0F172A]">
              Export Full Box-Fleet Spec CSV
            </h2>
            <p className="text-xs text-[#475569]">
              23-column 3PL &amp; corrugated box-vendor operational spec sheet (RFC-4180 formula-sanitized)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Box-Fleet Spec modal"
            className="p-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E6E2D8]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="overflow-x-auto border border-[#DDD8CE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F1EFEA] text-[#475569] text-[10px] uppercase tracking-wider">
                  <th className="p-2 text-left">SKU</th>
                  <th className="p-2 text-left">Box Code</th>
                  <th className="p-2 text-right">Void %</th>
                  <th className="p-2 text-right">Billable</th>
                  <th className="p-2 text-right">Est. Monthly</th>
                  <th className="p-2 text-right">Est. Cliff Savings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CE] num-spec">
                {preview.map((ev) => {
                  const cliff = cliffBySkuId[ev.sku.id];
                  const rec = cliff?.bestSingleAxis ?? cliff?.bestAnyAxis ?? null;
                  return (
                    <tr key={ev.sku.id}>
                      <td className="p-2 font-semibold text-[#0F172A]">{ev.sku.sku}</td>
                      <td className="p-2 text-[#7C4A1D] font-semibold">{ev.box.code}</td>
                      <td className="p-2 text-right">{ev.fit.airVoidPct.toFixed(1)}%</td>
                      <td className="p-2 text-right">{ev.cost.billableWeightLb} lb</td>
                      <td className="p-2 text-right">${ev.monthlyTotalUsd.toFixed(2)}</td>
                      <td className="p-2 text-right text-[#047857] font-bold">
                        ${(rec?.estimatedAnnualSavingsUsd ?? 0).toLocaleString()}/yr
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-[#475569]">
            Previewing first {preview.length} of {evals.length} valid SKUs. All text fields neutralize leading{' '}
            <code className="font-mono">=</code>, <code className="font-mono">+</code>,{' '}
            <code className="font-mono">-</code>, <code className="font-mono">@</code>, tab, and carriage return characters per RFC-4180 safety rules.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#DDD8CE]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded border border-[#DDD8CE] text-xs font-semibold text-[#334155]"
            >
              Cancel
            </button>
            {isPro ? (
              <button
                type="button"
                disabled={evals.length === 0}
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold"
              >
                <IconDownload className="w-4 h-4" />
                Download Box-Fleet Spec CSV ({evals.length} SKUs)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProModal();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold"
              >
                Unlock Pro Pack ($29 One-Time) to Download
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. SHARE AUDIT LINK MODAL (DF-C6) ==================== */

interface ShareAuditModalProps {
  open: boolean;
  onClose: () => void;
  shareUrl: string | null;
  shareError: string | null;
  onNotify: (msg: string) => void;
}

export const ShareAuditModal: React.FC<ShareAuditModalProps> = ({
  open,
  onClose,
  shareUrl,
  shareError,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  useEscapeToClose(open, onClose);

  useEffect(() => {
    if (open) setCopied(false);
  }, [open]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('Read-only audit link copied to clipboard.');
    } catch {
      onNotify('Copy the URL directly from the input box.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-lg w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DDD8CE] bg-[#F7F5F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconLink className="w-4 h-4 text-[#7C4A1D]" />
            <h2 id="share-modal-title" className="text-sm sm:text-base font-bold text-[#0F172A]">
              Share Read-Only Audit Link
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share dialog"
            className="p-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E6E2D8]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {shareError ? (
            <div className="p-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] leading-relaxed">
              {shareError}
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="share-audit-url" className="block font-semibold text-[#0F172A]">
                Encoded Snapshot URL (Non-Sensitive Packaging Dimensions Only)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="share-audit-url"
                  type="text"
                  readOnly
                  value={shareUrl ?? ''}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 h-10 px-2.5 rounded border border-[#758294] bg-[#F7F5F0] num-spec text-xs text-[#334155]"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-10 px-4 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold shrink-0 inline-flex items-center justify-center gap-1.5"
                >
                  <IconCopy className="w-3.5 h-3.5" />
                  {copied ? 'Copied ✓' : 'Copy Share Link'}
                </button>
              </div>
            </div>
          )}

          {/* Mandatory DF-C6 Verbatim Counsel Section 5.1 #3 Inline Privacy Notice */}
          <div className="bg-[#F1EFEA] border border-[#DDD8CE] rounded-md p-3 text-xs text-[#334155] leading-relaxed">
            {COMPLIANCE_COPY.urlHashNotice}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. CLEAR LOCAL DATA CONFIRMATION MODAL (DF-C5, DF-C6) ==================== */

interface ClearDataModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmClear: () => void;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({ open, onClose, onConfirmClear }) => {
  useEscapeToClose(open, onClose);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DDD8CE] bg-[#FEF2F2] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#991B1B]">
            <IconTrash className="w-4 h-4" />
            <h2 id="clear-data-title" className="text-sm font-bold">
              Clear all locally saved DimFleet data?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel clear data"
            className="p-1.5 rounded text-[#991B1B] hover:bg-[#FEE2E2]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#334155] leading-relaxed">
          <p>
            This removes your saved SKU catalog, custom box library, editable carrier benchmarks, and saved Pro license state from this browser&apos;s{' '}
            <code className="font-mono">localStorage</code> and clears any URL hash snapshot. Because RigorLabs stores zero catalog data on servers, this action cannot be undone unless you exported a CSV or saved a Share Audit Link.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded border border-[#DDD8CE] font-semibold text-[#334155] hover:bg-[#F7F5F0]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmClear();
                onClose();
              }}
              className="px-4 py-2 rounded bg-[#B91C1C] hover:bg-[#991B1B] text-white font-semibold"
            >
              Yes, Clear Local Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
