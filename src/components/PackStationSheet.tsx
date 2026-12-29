import React, { useEffect } from 'react';
import { FREE_BATCH_SKU_LIMIT } from '../engine/constants';
import type { AllPresets, CarrierPresetId, FleetSolverResult, SkuCliffResult, SkuEvaluation } from '../engine/types';
import { IconClose, IconPrinter } from './Icons';

interface PackStationSheetProps {
  carrierId: CarrierPresetId;
  presets: AllPresets;
  evals: SkuEvaluation[];
  fleetResult: FleetSolverResult;
  cliffBySkuId: Record<string, SkuCliffResult>;
  isPro: boolean;
  previewOpen: boolean;
  onClosePreview: () => void;
  onOpenProModal: () => void;
}

function getCarrierDisplayName(id: CarrierPresetId): string {
  if (id === 'usps') return 'USPS Priority / Ground Advantage (Editable Benchmark)';
  if (id === 'amazon_fba') return 'Amazon FBA US (Editable Benchmark)';
  return 'UPS / FedEx Ground (Editable Benchmark)';
}

const SheetBody: React.FC<{
  carrierId: CarrierPresetId;
  presets: AllPresets;
  evals: SkuEvaluation[];
  fleetResult: FleetSolverResult;
  cliffBySkuId: Record<string, SkuCliffResult>;
  isPro: boolean;
}> = ({ carrierId, presets, evals, fleetResult, cliffBySkuId, isPro }) => {
  const displayEvals = isPro ? evals : evals.slice(0, FREE_BATCH_SKU_LIMIT);
  const today = new Date().toISOString().slice(0, 10);
  const divisor =
    carrierId === 'usps'
      ? presets.usps.dimDivisor
      : carrierId === 'amazon_fba'
      ? presets.amazon_fba.fbaDimDivisor
      : presets.ups_fedex.dimDivisor;

  return (
    <div className="bg-white text-[#0F172A] space-y-4">
      <div className="border-b-2 border-[#0F172A] pb-2.5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight uppercase">
            PACK-STATION BOX CHEAT SHEET
          </h2>
          <p className="text-xs text-[#334155] num-spec">
            Audit Date: {today} · Preset: {getCarrierDisplayName(carrierId)} · DIM Divisor: {divisor}
          </p>
        </div>
        <p className="text-[11px] font-medium text-[#475569]">
          Editable planning estimates only — verify box weight on warehouse scale before labeling.
        </p>
      </div>

      {/* K-Box Stock Legend */}
      {fleetResult.selectedBoxes.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155] mb-1.5">
            Recommended {fleetResult.k}-Box Stock Fleet Legend
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {fleetResult.selectedBoxes.map((item) => (
              <div key={item.box.code} className="border border-[#334155] rounded p-2 text-xs">
                <div className="num-spec font-extrabold text-sm">{item.box.code}</div>
                <div className="num-spec">
                  {item.box.lengthIn}×{item.box.widthIn}×{item.box.heightIn}&quot;
                </div>
                <div className="text-[11px] text-[#475569] num-spec">
                  Tare {item.box.tareWeightLb} lb · ~{item.monthlyOrders.toLocaleString()}/mo
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Packing Lookup Table */}
      <div className="overflow-x-auto">
        <table className="print-table w-full text-xs border-collapse border border-[#334155]">
          <thead>
            <tr className="bg-[#F1F5F9]">
              <th className="border border-[#334155] p-1.5 text-left">SKU</th>
              <th className="border border-[#334155] p-1.5 text-left">Product</th>
              <th className="border border-[#334155] p-1.5 text-center">PACK IN BOX</th>
              <th className="border border-[#334155] p-1.5 text-left">Box Dims (in)</th>
              <th className="border border-[#334155] p-1.5 text-left">Pack Orientation</th>
              <th className="border border-[#334155] p-1.5 text-right">Tare (lb)</th>
              <th className="border border-[#334155] p-1.5 text-right">Billable (lb)</th>
              <th className="border border-[#334155] p-1.5 text-left">Handling Note</th>
            </tr>
          </thead>
          <tbody>
            {displayEvals.map((ev) => {
              const assigned = fleetResult.assignmentsBySkuId[ev.sku.id] ?? ev;
              const cliff = cliffBySkuId[ev.sku.id];
              const rec = cliff?.bestSingleAxis ?? null;
              const handlingNote = assigned.cost.flagDetails.length
                ? assigned.cost.flagDetails.join(', ')
                : rec
                ? `TRIM -${rec.trimIn}" ${rec.axis}`
                : 'STANDARD';

              return (
                <tr key={ev.sku.id}>
                  <td className="border border-[#334155] p-1.5 num-spec font-bold">{ev.sku.sku}</td>
                  <td className="border border-[#334155] p-1.5">{ev.sku.name || ev.sku.sku}</td>
                  <td className="border border-[#0F172A] p-1.5 print-box-code text-center num-spec font-extrabold">
                    {assigned.box.code === 'FBA-UNIT' ? assigned.cost.fbaTierName : assigned.box.code}
                  </td>
                  <td className="border border-[#334155] p-1.5 num-spec">
                    {assigned.box.lengthIn}×{assigned.box.widthIn}×{assigned.box.heightIn}
                  </td>
                  <td className="border border-[#334155] p-1.5 num-spec">
                    {assigned.fit.orientedPadded.join('×')} ({assigned.fit.rotationLabel})
                  </td>
                  <td className="border border-[#334155] p-1.5 text-right num-spec">
                    {assigned.box.tareWeightLb.toFixed(2)}
                  </td>
                  <td className="border border-[#334155] p-1.5 text-right num-spec font-bold">
                    {assigned.cost.billableWeightLb}
                  </td>
                  <td className="border border-[#334155] p-1.5 num-spec text-[11px]">{handlingNote}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Free-tier neutral footer (pre-disclosed, zero tracking pixels, completely omitted in Pro) */}
      {!isPro && (
        <div className="print-free-footer text-right text-[11px] text-[#475569] border-t border-[#CBD5E1] pt-2">
          Formatted with DimFleet — dimfleet.rigorlabs.dev (Editable planning estimates only)
        </div>
      )}
    </div>
  );
};

export const PackStationSheet: React.FC<PackStationSheetProps> = ({
  carrierId,
  presets,
  evals,
  fleetResult,
  cliffBySkuId,
  isPro,
  previewOpen,
  onClosePreview,
  onOpenProModal,
}) => {
  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClosePreview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewOpen, onClosePreview]);

  return (
    <>
      {/* Hidden on screen, rendered cleanly by @media print */}
      <div className="print-only-sheet">
        <SheetBody
          carrierId={carrierId}
          presets={presets}
          evals={evals}
          fleetResult={fleetResult}
          cliffBySkuId={cliffBySkuId}
          isPro={isPro}
        />
      </div>

      {/* On-screen Print Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pack-sheet-modal-title"
          onClick={onClosePreview}
        >
          <div
            className="bg-white border border-[#DDD8CE] rounded-xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DDD8CE] bg-[#F7F5F0] flex items-center justify-between gap-3">
              <div>
                <h2 id="pack-sheet-modal-title" className="text-sm sm:text-base font-bold text-[#0F172A]">
                  Pack-Station Box Cheat Sheet Preview (US Letter)
                </h2>
                <p className="text-xs text-[#475569]">
                  {isPro
                    ? 'Pro Pack active: Full catalog included with 100% unbranded layout (footer removed).'
                    : 'Free print sheets include up to 5 SKUs with a subtle neutral footer (dimfleet.rigorlabs.dev). Pro ($29 one-time) unlocks full catalogs and removes the footer.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClosePreview}
                aria-label="Close print preview"
                className="p-2 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#E6E2D8]"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 bg-[#F1EFEA]">
              <div className="bg-white border border-[#CBD5E1] shadow-sm rounded p-5">
                <SheetBody
                  carrierId={carrierId}
                  presets={presets}
                  evals={evals}
                  fleetResult={fleetResult}
                  cliffBySkuId={cliffBySkuId}
                  isPro={isPro}
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#DDD8CE] bg-white flex flex-wrap items-center justify-between gap-2">
              {!isPro ? (
                <button
                  type="button"
                  onClick={() => {
                    onClosePreview();
                    onOpenProModal();
                  }}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Remove footer &amp; unlock unlimited SKUs (Pro — $29 One-Time) →
                </button>
              ) : (
                <span className="text-xs font-semibold text-[#065F46]">Unbranded Pro Wall Chart Ready</span>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClosePreview}
                  className="px-3.5 py-2 rounded border border-[#DDD8CE] text-xs font-semibold text-[#334155] hover:bg-[#F7F5F0]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold"
                >
                  <IconPrinter className="w-4 h-4" />
                  Print / Save as PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
