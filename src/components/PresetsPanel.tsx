import React, { useState } from 'react';
import { COMPLIANCE_COPY } from '../engine/constants';
import type { AllPresets, CarrierPresetId } from '../engine/types';
import { IconAlertTriangle, IconChevronDown } from './Icons';

interface PresetsPanelProps {
  carrierId: CarrierPresetId;
  presets: AllPresets;
  onChangeCarrier: (id: CarrierPresetId) => void;
  onChangePresets: (next: AllPresets) => void;
  onResetPresets: () => void;
}

const CARRIER_TABS: Array<{ id: CarrierPresetId; label: string; shortDesc: string }> = [
  { id: 'ups_fedex', label: 'UPS / FedEx Ground', shortDesc: '139 DIM • AHS >48"/30"/105"' },
  { id: 'usps', label: 'USPS Priority / Ground', shortDesc: '166 DIM >1,728 in³' },
  { id: 'amazon_fba', label: 'Amazon FBA US', shortDesc: '5 Size Tiers (Packaged Unit)' },
];

export const PresetsPanel: React.FC<PresetsPanelProps> = ({
  carrierId,
  presets,
  onChangeCarrier,
  onChangePresets,
  onResetPresets,
}) => {
  const [expanded, setExpanded] = useState(false);

  const updateUps = (patch: Partial<AllPresets['ups_fedex']>) => {
    onChangePresets({ ...presets, ups_fedex: { ...presets.ups_fedex, ...patch } });
  };

  const updateUsps = (patch: Partial<AllPresets['usps']>) => {
    onChangePresets({ ...presets, usps: { ...presets.usps, ...patch } });
  };

  const updateFba = (patch: Partial<AllPresets['amazon_fba']>) => {
    onChangePresets({ ...presets, amazon_fba: { ...presets.amazon_fba, ...patch } });
  };

  const updateFbaTier = (
    tierIdx: number,
    field: 'baseFeeUsd' | 'incrementalPerLbUsd' | 'maxLongestIn' | 'maxMedianIn' | 'maxShortestIn' | 'maxWeightLb',
    val: number
  ) => {
    const nextTiers = presets.amazon_fba.tiers.map((t, i) => (i === tierIdx ? { ...t, [field]: val } : t));
    updateFba({ tiers: nextTiers });
  };

  const num = (v: string, fallback: number) => {
    const parsed = Number(v);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };

  return (
    <section
      aria-label="Carrier and Marketplace Planning Benchmarks"
      className="bg-white border border-[#DDD8CE] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Top Carrier Mode Tabs + Editable Planning Benchmark Header */}
      <div className="p-4 border-b border-[#DDD8CE] bg-[#F1EFEA]/60">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Carrier &amp; Marketplace Planning Benchmarks
            </h2>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]">
              Editable Planning Benchmark
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetPresets}
              className="text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded border border-[#DDD8CE] bg-white"
            >
              Reset Preset to Benchmarks
            </button>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] px-2.5 py-1.5 rounded border border-[#BFDBFE] bg-[#EFF6FF]"
            >
              {expanded ? 'Hide Parameters' : 'Edit Parameters'}
              <IconChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Plain-text Carrier Switcher (DF-C1: zero third-party logos or carrier trade dress) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="tablist" aria-label="Carrier benchmark presets">
          {CARRIER_TABS.map((tab) => {
            const active = carrierId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeCarrier(tab.id)}
                className={`text-left px-3 py-2 rounded-md border transition-colors min-h-[44px] ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#DDD8CE] hover:border-[#758294]'
                }`}
              >
                <div className="text-xs font-semibold">{tab.label}</div>
                <div className={`text-[11px] font-mono mt-0.5 ${active ? 'text-[#CBD5E1]' : 'text-[#475569]'}`}>
                  {tab.shortDesc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Always-visible DF-C2 Verbatim Non-Affiliation & Planning Estimates Disclaimer Box */}
        <div className="mt-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-md p-3 text-xs text-[#92400E] leading-relaxed space-y-1.5">
          <div className="flex items-start gap-2">
            <IconAlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <div className="space-y-1.5">
              <p>
                <strong>Independent Tool Notice:</strong> {COMPLIANCE_COPY.independentToolNotice}
              </p>
              <p>
                <strong>Planning Estimates Only:</strong> {COMPLIANCE_COPY.planningEstimatesOnly}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Editable Inputs */}
      {expanded && (
        <div className="p-4 bg-white">
          {carrierId === 'ups_fedex' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    DIM Divisor (Editable)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={presets.ups_fedex.dimDivisor}
                    onChange={(e) => updateUps({ dimDivisor: Math.max(1, num(e.target.value, 139)) })}
                    className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec text-base sm:text-[13px]"
                  />
                  <div className="mt-1 flex gap-1">
                    {[139, 166, 194, 225].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => updateUps({ dimDivisor: d })}
                        className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                          presets.ups_fedex.dimDivisor === d
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F7F5F0] text-[#334155] border-[#DDD8CE]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Base Fee ($/pkg)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    value={presets.ups_fedex.baseFeeUsd}
                    onChange={(e) => updateUps({ baseFeeUsd: num(e.target.value, 5.5) })}
                    className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec text-base sm:text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Est. Rate ($/billable lb)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    value={presets.ups_fedex.ratePerLbUsd}
                    onChange={(e) => updateUps({ ratePerLbUsd: num(e.target.value, 0.65) })}
                    className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec text-base sm:text-[13px]"
                  />
                </div>
                <div className="flex items-center pt-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={presets.ups_fedex.roundSidesUp}
                      onChange={(e) => updateUps({ roundSidesUp: e.target.checked })}
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    Round each side up (Math.ceil)
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#DDD8CE]">
                <div className="p-3 rounded-md bg-[#F7F5F0] border border-[#DDD8CE]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#92400E] mb-2">
                    Additional Handling (AHS) Thresholds
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <label>
                      <span className="text-[#475569] block mb-0.5">Longest (&gt;in)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.ahsMaxLongestIn}
                        onChange={(e) => updateUps({ ahsMaxLongestIn: num(e.target.value, 48) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">2nd Side (&gt;in)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.ahsMaxSecondIn}
                        onChange={(e) => updateUps({ ahsMaxSecondIn: num(e.target.value, 30) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">L+Girth (&gt;in)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.ahsMaxLengthPlusGirthIn}
                        onChange={(e) => updateUps({ ahsMaxLengthPlusGirthIn: num(e.target.value, 105) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">Volume (&gt;in³)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={presets.ups_fedex.ahsMaxCubicVolIn3}
                        onChange={(e) => updateUps({ ahsMaxCubicVolIn3: num(e.target.value, 10368) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">AHS Fee ($)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.ahsSurchargeUsd}
                        onChange={(e) => updateUps({ ahsSurchargeUsd: num(e.target.value, 24) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">Min Billable (lb)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={presets.ups_fedex.ahsMinBillableLb}
                        onChange={(e) => updateUps({ ahsMinBillableLb: num(e.target.value, 40) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-3 rounded-md bg-[#F7F5F0] border border-[#DDD8CE]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#991B1B] mb-2">
                    Large Package / Oversize Thresholds
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <label>
                      <span className="text-[#475569] block mb-0.5">Longest (&gt;in)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.oversizeMaxLongestIn}
                        onChange={(e) => updateUps({ oversizeMaxLongestIn: num(e.target.value, 96) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">L+Girth (&gt;in)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.oversizeMaxLengthPlusGirthIn}
                        onChange={(e) => updateUps({ oversizeMaxLengthPlusGirthIn: num(e.target.value, 130) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">Volume (&gt;in³)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={presets.ups_fedex.oversizeMaxCubicVolIn3}
                        onChange={(e) => updateUps({ oversizeMaxCubicVolIn3: num(e.target.value, 17280) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">Oversize Fee ($)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={presets.ups_fedex.oversizeSurchargeUsd}
                        onChange={(e) => updateUps({ oversizeSurchargeUsd: num(e.target.value, 160) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                    <label>
                      <span className="text-[#475569] block mb-0.5">Min Billable (lb)</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={presets.ups_fedex.oversizeMinBillableLb}
                        onChange={(e) => updateUps({ oversizeMinBillableLb: num(e.target.value, 90) })}
                        className="w-full h-8 px-2 rounded border border-[#758294] bg-white num-spec"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {carrierId === 'usps' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label>
                <span className="font-semibold text-[#334155] block mb-1">USPS DIM Divisor</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={presets.usps.dimDivisor}
                  onChange={(e) => updateUsps({ dimDivisor: Math.max(1, num(e.target.value, 166)) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">DIM Trigger Vol (in³)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={presets.usps.dimMinVolumeIn3}
                  onChange={(e) => updateUsps({ dimMinVolumeIn3: num(e.target.value, 1728) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">Base Fee ($/pkg)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  value={presets.usps.baseFeeUsd}
                  onChange={(e) => updateUsps({ baseFeeUsd: num(e.target.value, 4.85) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">Rate ($/billable lb)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.05"
                  value={presets.usps.ratePerLbUsd}
                  onChange={(e) => updateUsps({ ratePerLbUsd: num(e.target.value, 0.55) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">&gt;{presets.usps.nonstandardLen1In}&quot; Fee ($)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={presets.usps.nonstandardLen1FeeUsd}
                  onChange={(e) => updateUsps({ nonstandardLen1FeeUsd: num(e.target.value, 4) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">&gt;{presets.usps.nonstandardLen2In}&quot; Fee ($)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={presets.usps.nonstandardLen2FeeUsd}
                  onChange={(e) => updateUsps({ nonstandardLen2FeeUsd: num(e.target.value, 7) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <label>
                <span className="font-semibold text-[#334155] block mb-1">&gt;2 cu ft ({presets.usps.nonstandardVolIn3}) Fee ($)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={presets.usps.nonstandardVolFeeUsd}
                  onChange={(e) => updateUsps({ nonstandardVolFeeUsd: num(e.target.value, 15) })}
                  className="w-full h-9 px-2.5 rounded border border-[#758294] num-spec"
                />
              </label>
              <div className="flex items-center pt-5">
                <label className="inline-flex items-center gap-2 font-medium text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={presets.usps.roundSidesUp}
                    onChange={(e) => updateUsps({ roundSidesUp: e.target.checked })}
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  Round sides up
                </label>
              </div>
            </div>
          )}

          {carrierId === 'amazon_fba' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span className="font-semibold text-[#334155]">FBA DIM Divisor:</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={presets.amazon_fba.fbaDimDivisor}
                    onChange={(e) => updateFba({ fbaDimDivisor: Math.max(1, num(e.target.value, 139)) })}
                    className="w-20 h-8 px-2 rounded border border-[#758294] num-spec"
                  />
                </label>
                <label className="inline-flex items-center gap-2 font-medium text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={presets.amazon_fba.fbaRoundSidesUp}
                    onChange={(e) => updateFba({ fbaRoundSidesUp: e.target.checked })}
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  Round sides up (OFF matches Seller Central decimal cubiscan)
                </label>
                <label className="inline-flex items-center gap-2 font-medium text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={presets.amazon_fba.evaluateInsideStockBox}
                    onChange={(e) => updateFba({ evaluateInsideStockBox: e.target.checked })}
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  Evaluate Inside Stock Box (SIOC carton mode)
                </label>
              </div>

              <div className="overflow-x-auto border border-[#DDD8CE] rounded-md">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F1EFEA] text-[#475569] uppercase text-[10px] tracking-wider">
                      <th className="p-2 text-left">FBA Size Tier</th>
                      <th className="p-2 text-right">Max L&quot;</th>
                      <th className="p-2 text-right">Max W&quot;</th>
                      <th className="p-2 text-right">Max H&quot;</th>
                      <th className="p-2 text-right">Max Wt (lb)</th>
                      <th className="p-2 text-right">Base Fee ($)</th>
                      <th className="p-2 text-right">+$ / lb (&gt;1 lb)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD8CE]">
                    {presets.amazon_fba.tiers.map((tier, idx) => (
                      <tr key={tier.id}>
                        <td className="p-2 font-semibold text-[#0F172A]">{tier.name}</td>
                        <td className="p-2 text-right num-spec">
                          {tier.maxLongestIn !== null ? (
                            <input
                              type="number"
                              step="0.25"
                              value={tier.maxLongestIn}
                              onChange={(e) => updateFbaTier(idx, 'maxLongestIn', num(e.target.value, tier.maxLongestIn!))}
                              className="w-16 h-7 px-1.5 text-right rounded border border-[#758294]"
                            />
                          ) : (
                            'Fallback'
                          )}
                        </td>
                        <td className="p-2 text-right num-spec">
                          {tier.maxMedianIn !== null ? (
                            <input
                              type="number"
                              step="0.25"
                              value={tier.maxMedianIn}
                              onChange={(e) => updateFbaTier(idx, 'maxMedianIn', num(e.target.value, tier.maxMedianIn!))}
                              className="w-16 h-7 px-1.5 text-right rounded border border-[#758294]"
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-2 text-right num-spec">
                          {tier.maxShortestIn !== null ? (
                            <input
                              type="number"
                              step="0.05"
                              value={tier.maxShortestIn}
                              onChange={(e) => updateFbaTier(idx, 'maxShortestIn', num(e.target.value, tier.maxShortestIn!))}
                              className="w-16 h-7 px-1.5 text-right rounded border border-[#758294]"
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-2 text-right num-spec">
                          {tier.maxWeightLb !== null ? (
                            <input
                              type="number"
                              step="1"
                              value={tier.maxWeightLb}
                              onChange={(e) => updateFbaTier(idx, 'maxWeightLb', num(e.target.value, tier.maxWeightLb!))}
                              className="w-16 h-7 px-1.5 text-right rounded border border-[#758294]"
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-2 text-right num-spec">
                          <input
                            type="number"
                            step="0.05"
                            value={tier.baseFeeUsd}
                            onChange={(e) => updateFbaTier(idx, 'baseFeeUsd', num(e.target.value, tier.baseFeeUsd))}
                            className="w-18 h-7 px-1.5 text-right rounded border border-[#758294]"
                          />
                        </td>
                        <td className="p-2 text-right num-spec">
                          <input
                            type="number"
                            step="0.02"
                            value={tier.incrementalPerLbUsd}
                            onChange={(e) =>
                              updateFbaTier(idx, 'incrementalPerLbUsd', num(e.target.value, tier.incrementalPerLbUsd))
                            }
                            className="w-16 h-7 px-1.5 text-right rounded border border-[#758294]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
