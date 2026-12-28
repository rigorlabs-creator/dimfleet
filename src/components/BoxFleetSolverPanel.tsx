import React from 'react';
import type { CarrierPresetId, FleetSolverResult } from '../engine/types';
import { IconAlertTriangle } from './Icons';

interface BoxFleetSolverPanelProps {
  carrierId: CarrierPresetId;
  fbaUsesBoxes: boolean;
  fleetK: 3 | 4 | 5;
  onChangeFleetK: (k: 3 | 4 | 5) => void;
  fleetResult: FleetSolverResult;
  onSelectSku: (skuId: string) => void;
  onSwitchToParcelMode: () => void;
  onEnableFbaBoxMode: () => void;
}

const BAR_COLORS = ['#B87A40', '#1D4ED8', '#334155', '#059669', '#D97706'];

export const BoxFleetSolverPanel: React.FC<BoxFleetSolverPanelProps> = ({
  carrierId,
  fbaUsesBoxes,
  fleetK,
  onChangeFleetK,
  fleetResult,
  onSelectSku,
  onSwitchToParcelMode,
  onEnableFbaBoxMode,
}) => {
  const isFbaPackagedUnit = carrierId === 'amazon_fba' && !fbaUsesBoxes;

  return (
    <section
      id="box-fleet"
      aria-label="Optimal 3 to 5 Box Fleet Solver"
      className="bg-white border border-[#DDD8CE] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#7C4A1D]">
            03 / OPTIMAL 3–5 STOCK BOX-FLEET SOLVER
          </p>
          <h2 className="text-base sm:text-lg font-semibold text-[#0F172A]">
            Warehouse Box-Fleet Consolidation
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Selects the optimal subset of 3, 4, or 5 corrugated cartons minimizing combined estimated monthly carton cost + simulated DIM shipping spend.
          </p>
        </div>

        {/* Fleet Size Segmented Toggle */}
        {!isFbaPackagedUnit && (
          <div className="inline-flex items-center gap-1 rounded-md border border-[#DDD8CE] bg-[#F7F5F0] p-1">
            <span className="text-[11px] font-semibold text-[#475569] px-1.5">Fleet Size:</span>
            {([3, 4, 5] as const).map((kVal) => (
              <button
                key={kVal}
                type="button"
                onClick={() => onChangeFleetK(kVal)}
                className={`px-3 py-1.5 min-h-[34px] rounded text-xs num-spec font-bold transition-colors ${
                  fleetK === kVal
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white text-[#334155] hover:bg-[#F1EFEA]'
                }`}
              >
                K = {kVal}
              </button>
            ))}
          </div>
        )}
      </div>

      {isFbaPackagedUnit ? (
        <div className="p-4 rounded-lg bg-[#F7F5F0] border border-[#DDD8CE] text-xs text-[#334155] space-y-2.5">
          <p>
            <strong>Amazon FBA Packaged-Unit Mode Active:</strong> FBA fulfillment size tiers are billed on each unit&apos;s own retail packaging rather than an outbound multi-SKU box fleet.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onSwitchToParcelMode}
              className="px-3 py-1.5 rounded bg-[#0F172A] text-white font-semibold"
            >
              Switch to UPS / FedEx Ground Fleet Solver
            </button>
            <button
              type="button"
              onClick={onEnableFbaBoxMode}
              className="px-3 py-1.5 rounded bg-white border border-[#758294] text-[#0F172A] font-semibold"
            >
              Enable SIOC Stock-Box Mode for FBA
            </button>
          </div>
        </div>
      ) : (
        <>
          {fleetResult.warning && (
            <div className="p-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-center gap-2">
              <IconAlertTriangle className="w-4 h-4 shrink-0" />
              <span>{fleetResult.warning}</span>
            </div>
          )}

          {fleetResult.unfittedSkuCodes.length > 0 && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              <strong>{fleetResult.unfittedSkuCodes.length} SKU(s)</strong> exceed all active stock boxes ({fleetResult.unfittedSkuCodes.join(', ')}). Add a custom box in the 25-Box Library to include them in fleet consolidation.
            </div>
          )}

          {/* Fleet Consolidation Tradeoff Summary */}
          <div className="p-3.5 rounded-lg bg-[#F7F5F0] border border-[#DDD8CE] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
                  Optimal {fleetK}-Box Fleet Spend
                </div>
                <div className="num-spec text-lg font-bold text-[#0F172A] mt-0.5">
                  ${fleetResult.fleetMonthlyTotalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo
                </div>
                <div className="text-[11px] text-[#475569]">
                  Uses {fleetResult.selectedBoxes.length} of {fleetK} box slots · Covers {fleetResult.coveredSkuCount}/{fleetResult.totalSkuCount} SKUs
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
                  Unconstrained ({fleetResult.unconstrainedBoxCount} Boxes)
                </div>
                <div className="num-spec text-lg font-bold text-[#334155] mt-0.5">
                  ${fleetResult.unconstrainedMonthlyTotalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo
                </div>
                <div className="text-[11px] text-[#475569]">Best individual box per SKU</div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
                  Consolidation Tradeoff
                </div>
                <div
                  className={`num-spec text-lg font-bold mt-0.5 ${
                    fleetResult.monthlyDeltaVsUnconstrainedUsd <= 0.01 ? 'text-[#047857]' : 'text-[#92400E]'
                  }`}
                >
                  {fleetResult.monthlyDeltaVsUnconstrainedUsd <= 0.01
                    ? '$0.00/mo (Globally Optimal)'
                    : `+$${fleetResult.monthlyDeltaVsUnconstrainedUsd.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}/mo`}
                </div>
                <div className="text-[11px] text-[#475569]">
                  {fleetResult.monthlyDeltaVsUnconstrainedUsd <= 0.01
                    ? 'Zero premium for simplifying warehouse inventory'
                    : `+$${fleetResult.annualDeltaVsUnconstrainedUsd.toLocaleString()}/yr vs stocking ${fleetResult.unconstrainedBoxCount} sizes`}
                </div>
              </div>
            </div>

            {/* Proportional Monthly Shipment Allocation Bar */}
            {fleetResult.selectedBoxes.length > 0 && (
              <div>
                <div className="h-4 rounded overflow-hidden flex w-full bg-white border border-[#DDD8CE]">
                  {fleetResult.selectedBoxes.map((b, idx) => (
                    <div
                      key={b.box.code}
                      style={{
                        width: `${Math.max(4, b.shipmentSharePct)}%`,
                        backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                      }}
                      title={`${b.box.code}: ${b.shipmentSharePct.toFixed(1)}% of monthly orders`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[11px] num-spec text-[#334155]">
                  {fleetResult.selectedBoxes.map((b, idx) => (
                    <span key={b.box.code} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs inline-block"
                        style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                      />
                      <strong>{b.box.code}</strong>: {b.shipmentSharePct.toFixed(1)}%
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* K Selected Box Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {fleetResult.selectedBoxes.map((item) => {
              const vol = Math.round(item.box.lengthIn * item.box.widthIn * item.box.heightIn);
              return (
                <div
                  key={item.box.code}
                  className="p-3.5 rounded-lg bg-white border border-[#DDD8CE] border-l-[3px] border-l-[#B87A40] flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="num-spec text-sm font-bold text-[#7C4A1D]">{item.box.code}</span>
                      <span className="num-spec text-xs font-bold text-[#0F172A]">
                        {item.box.lengthIn}×{item.box.widthIn}×{item.box.heightIn}&quot;
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] num-spec text-[#475569] flex flex-wrap gap-x-2.5">
                      <span>{vol.toLocaleString()} in³</span>
                      <span>Tare {item.box.tareWeightLb} lb</span>
                      <span>${item.box.unitCostUsd.toFixed(2)}/box</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] bg-[#F7F5F0] rounded p-2">
                      <div>
                        <span className="text-[#475569] block">Monthly Orders</span>
                        <span className="num-spec font-bold text-[#0F172A]">
                          {item.monthlyOrders.toLocaleString()} ({item.shipmentSharePct.toFixed(0)}%)
                        </span>
                      </div>
                      <div>
                        <span className="text-[#475569] block">Avg Wasted Air</span>
                        <span className="num-spec font-bold text-[#0F172A]">{item.avgVoidPct.toFixed(1)}%</span>
                      </div>
                      <div>
                        <span className="text-[#475569] block">Est. Box Spend</span>
                        <span className="num-spec font-semibold text-[#334155]">
                          ${item.monthlyBoxCostUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#475569] block">Est. Ship Spend</span>
                        <span className="num-spec font-semibold text-[#334155]">
                          ${item.monthlyShippingCostUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Assigned SKU Pills */}
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-[#475569] mb-1">
                      Assigned SKUs ({item.skuIds.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {item.skuIds.map((id, i) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectSku(id)}
                          className="num-spec text-[11px] px-1.5 py-0.5 rounded bg-[#FBF5EE] border border-[#E7CFAF] text-[#7C4A1D] hover:bg-[#EFF6FF] hover:border-[#1D4ED8] hover:text-[#1E40AF]"
                        >
                          {item.skuCodes[i]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
