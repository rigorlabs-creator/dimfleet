import React, { useMemo, useState } from 'react';
import { round2 } from '../engine/calculator';
import type { CliffCandidate, SkuCliffResult, SkuEvaluation } from '../engine/types';
import { IconAlertTriangle, IconCheck, IconDiamond } from './Icons';

interface CliffRadarPanelProps {
  evals: SkuEvaluation[];
  cliffs: SkuCliffResult[];
  onInspectCliff: (skuId: string, candidate: CliffCandidate | null) => void;
  onApplyTrim: (skuId: string, candidate: CliffCandidate) => void;
}

export const CliffRadarPanel: React.FC<CliffRadarPanelProps> = ({
  evals,
  cliffs,
  onInspectCliff,
  onApplyTrim,
}) => {
  const [effortMode, setEffortMode] = useState<'single_axis' | 'all_axis'>('single_axis');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'near' | 'optimal'>('all');
  const [expandedSkuId, setExpandedSkuId] = useState<string | null>(null);

  const kpis = useMemo(() => {
    const monthlySpend = round2(evals.reduce((sum, e) => sum + e.monthlyTotalUsd, 0));
    const annualCliffSavings = round2(
      cliffs.reduce((sum, c) => {
        const pick = effortMode === 'single_axis' ? c.bestSingleAxis : c.bestAnyAxis;
        return sum + (pick?.estimatedAnnualSavingsUsd ?? 0);
      }, 0)
    );
    const dimDrivenCount = evals.filter((e) => e.cost.isDimDriven).length;
    const dimPenaltyRate = evals.length > 0 ? Math.round((dimDrivenCount / evals.length) * 100) : 0;
    const avgMultiplier =
      evals.length > 0
        ? round2(
            evals.reduce((sum, e) => sum + e.cost.billableWeightLb / Math.max(0.01, e.cost.grossWeightLb), 0) /
              evals.length
          )
        : 1;
    const alertCount = evals.filter(
      (e) =>
        e.cost.flags.includes('AHS') ||
        e.cost.flags.includes('OVERSIZE') ||
        e.cost.flags.includes('USPS_DIM') ||
        (e.cost.fbaTierName && e.cost.fbaTierName !== 'Small Standard' && e.cost.fbaTierName !== 'Large Standard')
    ).length;

    return { monthlySpend, annualCliffSavings, dimDrivenCount, dimPenaltyRate, avgMultiplier, alertCount };
  }, [evals, cliffs, effortMode]);

  const rankedRows = useMemo(() => {
    const filtered = cliffs.filter((c) => (severityFilter === 'all' ? true : c.severity === severityFilter));
    return [...filtered].sort((a, b) => {
      const pickA = effortMode === 'single_axis' ? a.bestSingleAxis : a.bestAnyAxis;
      const pickB = effortMode === 'single_axis' ? b.bestSingleAxis : b.bestAnyAxis;
      const savDiff = (pickB?.estimatedAnnualSavingsUsd ?? 0) - (pickA?.estimatedAnnualSavingsUsd ?? 0);
      if (Math.abs(savDiff) > 0.01) return savDiff;
      const trimDiff = (pickA?.trimIn ?? 9) - (pickB?.trimIn ?? 9);
      if (trimDiff !== 0) return trimDiff;
      return a.skuCode.localeCompare(b.skuCode);
    });
  }, [cliffs, effortMode, severityFilter]);

  const counts = useMemo(
    () => ({
      all: cliffs.length,
      critical: cliffs.filter((c) => c.severity === 'critical').length,
      near: cliffs.filter((c) => c.severity === 'near').length,
      optimal: cliffs.filter((c) => c.severity === 'optimal').length,
    }),
    [cliffs]
  );

  return (
    <section
      id="cliff-radar"
      aria-label="Packaging Cliff Radar and Estimated Planning Savings"
      className="bg-white border border-[#CBD5E1] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#1D4ED8]">
            02 / PACKAGING CLIFF RADAR (-0.25&quot; · -0.50&quot; · -1.00&quot;)
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h2 className="text-base sm:text-lg font-semibold text-[#0F172A]">
              Ranked Annual Savings &amp; Cliff Alerts
            </h2>
            <span className="bg-[#F1F5F9] text-[#475569] text-[11px] font-mono font-semibold px-2 py-0.5 rounded border border-[#E2E8F0]">
              Estimated Planning Savings
            </span>
          </div>
          <p className="text-xs text-[#475569] mt-1">
            Automatically sweeps -0.25&quot;, -0.50&quot;, and -1.00&quot; dimension trims per SKU to catch avoidable DIM jumps, AHS surcharges, USPS 1-cu-ft cliffs, and FBA tier breaks.
          </p>
        </div>

        {/* Effort Toggle */}
        <div className="inline-flex flex-wrap rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setEffortMode('single_axis')}
            className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded font-semibold transition-colors ${
              effortMode === 'single_axis' ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Single-Axis Trims (Easiest)
          </button>
          <button
            type="button"
            onClick={() => setEffortMode('all_axis')}
            className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded font-semibold transition-colors ${
              effortMode === 'all_axis' ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            All-Axis Trims (Max Savings)
          </button>
        </div>
      </div>

      {/* 4 KPI Strip Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
            Est. Monthly Spend
          </div>
          <div className="num-spec text-xl sm:text-2xl font-bold text-[#0F172A] mt-1">
            ${kpis.monthlySpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-[#475569] mt-1">Shipping + boxes (or FBA fees)</div>
        </div>

        <div className="p-3 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/70">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-[#065F46]">
            Est. Annual Cliff Savings
          </div>
          <div className="num-spec text-xl sm:text-2xl font-bold text-[#047857] mt-1">
            ${kpis.annualCliffSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-[#065F46] mt-1">
            {effortMode === 'single_axis' ? 'Single-axis -0.25" to -1.0" trims' : 'Including uniform multi-axis trims'}
          </div>
        </div>

        <div className="p-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
            DIM Penalty Rate
          </div>
          <div className="num-spec text-xl sm:text-2xl font-bold text-[#0F172A] mt-1">
            {kpis.dimPenaltyRate}%{' '}
            <span className="text-xs font-medium text-[#475569]">({kpis.dimDrivenCount}/{evals.length})</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-1">Avg {kpis.avgMultiplier.toFixed(1)}× billable/gross</div>
        </div>

        <div className="p-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC]">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-[#475569]">
            Surcharge / Tier Alerts
          </div>
          <div className="num-spec text-xl sm:text-2xl font-bold text-[#991B1B] mt-1">
            {kpis.alertCount} <span className="text-xs font-medium text-[#475569]">active</span>
          </div>
          <div className="text-[11px] text-[#475569] mt-1">AHS, Oversize, USPS &gt;1 ft³, Bulky</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', `All (${counts.all})`],
            ['critical', `Critical (${counts.critical})`],
            ['near', `Near Cliff (${counts.near})`],
            ['optimal', `Optimal (${counts.optimal})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSeverityFilter(key)}
            className={`px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-full text-xs font-semibold border transition-colors ${
              severityFilter === key
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#64748B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Ranked Cliff Alert Table */}
      <div className="overflow-x-auto border border-[#CBD5E1] rounded-lg">
        <table className="w-full min-w-[820px] text-xs border-collapse">
          <thead>
            <tr className="bg-[#F1F5F9] text-[#475569] text-[10px] uppercase tracking-wider">
              <th className="p-2.5 text-left">Severity</th>
              <th className="p-2.5 text-left">SKU &amp; Product</th>
              <th className="p-2.5 text-left">Current Box / Tier</th>
              <th className="p-2.5 text-left">Recommended Trim Action</th>
              <th className="p-2.5 text-right">Est. Savings / Unit</th>
              <th className="p-2.5 text-right">Est. Annual Savings</th>
              <th className="p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-white">
            {rankedRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#475569]">
                  No SKUs match this filter under your current editable benchmarks.
                </td>
              </tr>
            ) : (
              rankedRows.map((row) => {
                const rec = effortMode === 'single_axis' ? row.bestSingleAxis : row.bestAnyAxis;
                const isExpanded = expandedSkuId === row.skuId;

                return (
                  <React.Fragment key={row.skuId}>
                    <tr className="hover:bg-[#F8FAFC]">
                      <td className="p-2.5 whitespace-nowrap">
                        {row.severity === 'critical' ? (
                          <span className="inline-flex items-center gap-1 bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                            <IconAlertTriangle className="w-3 h-3" /> Critical
                          </span>
                        ) : row.severity === 'near' ? (
                          <span className="inline-flex items-center gap-1 bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                            <IconDiamond className="w-2.5 h-2.5" /> Near Cliff
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                            <IconCheck className="w-3 h-3" /> Optimal
                          </span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <div className="num-spec font-bold text-[#0F172A]">{row.skuCode}</div>
                        <div className="text-[11px] text-[#475569] truncate max-w-[180px]">{row.skuName}</div>
                      </td>
                      <td className="p-2.5 num-spec">
                        <div className="font-semibold text-[#1E40AF]">
                          {row.baseEval.cost.fbaTierName
                            ? row.baseEval.cost.fbaTierName
                            : `${row.baseEval.box.code} (${row.baseEval.box.lengthIn}×${row.baseEval.box.widthIn}×${row.baseEval.box.heightIn})`}
                        </div>
                        <div className="text-[11px] text-[#475569]">
                          {row.baseEval.cost.billableWeightLb} lb · ${row.baseEval.cost.totalLandedParcelCostUsd.toFixed(2)}/u
                        </div>
                        {row.baseEval.cost.flagDetails
                          .filter((f) => f !== row.baseEval.cost.fbaTierName)
                          .slice(0, 2)
                          .map((f) => (
                            <span
                              key={f}
                              className="inline-block mr-1 mt-0.5 text-[10px] px-1.5 py-0.2 rounded bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                            >
                              {f}
                            </span>
                          ))}
                      </td>
                      <td className="p-2.5">
                        {rec ? (
                          <div>
                            <div className="font-semibold text-[#0F172A] num-spec">{rec.summaryLabel}</div>
                            {row.allCandidates.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setExpandedSkuId(isExpanded ? null : row.skuId)}
                                className="text-[11px] text-[#1D4ED8] hover:underline mt-0.5"
                              >
                                {isExpanded
                                  ? 'Hide -0.25"/-0.50"/-1.00" sweep'
                                  : `View all ${row.allCandidates.length} trim options`}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#475569]">No cliff within -1.00&quot; trim</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right num-spec font-semibold text-[#047857]">
                        {rec ? `$${rec.unitSavingsUsd.toFixed(2)}` : '—'}
                      </td>
                      <td className="p-2.5 text-right num-spec font-bold text-[#047857]">
                        {rec
                          ? `$${rec.estimatedAnnualSavingsUsd.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}/yr`
                          : '$0.00/yr'}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectCliff(row.skuId, rec)}
                            className="px-2.5 py-1.5 min-h-[44px] sm:min-h-[32px] rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] hover:bg-[#DBEAFE] font-semibold text-[11px] transition-colors"
                          >
                            Inspect in 3D
                          </button>
                          {rec && (
                            <button
                              type="button"
                              onClick={() => onApplyTrim(row.skuId, rec)}
                              className="px-2.5 py-1.5 min-h-[44px] sm:min-h-[32px] rounded bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-[11px] transition-colors"
                              title={`Apply -${rec.trimIn.toFixed(2)}" (${rec.axis}) to ${row.skuCode}`}
                            >
                              Apply Trim
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {isExpanded && row.allCandidates.length > 0 && (
                      <tr className="bg-[#F8FAFC]">
                        <td colSpan={7} className="p-3">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-2">
                            Full Sensitivity Sweep (-0.25&quot;, -0.50&quot;, -1.00&quot;) for {row.skuCode}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {row.allCandidates
                              .slice()
                              .sort((a, b) => b.estimatedAnnualSavingsUsd - a.estimatedAnnualSavingsUsd)
                              .slice(0, 6)
                              .map((cand, idx) => (
                                <div
                                  key={`${cand.axis}-${cand.trimIn}-${idx}`}
                                  className="p-2.5 rounded bg-white border border-[#CBD5E1] flex flex-col justify-between gap-2"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="num-spec font-bold text-[#0F172A]">
                                        -{cand.trimIn.toFixed(2)}&quot; ({cand.axis})
                                      </span>
                                      <span className="num-spec font-bold text-[#047857]">
                                        ${cand.estimatedAnnualSavingsUsd.toLocaleString()}/yr
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-[#475569] mt-0.5 truncate">{cand.summaryLabel}</div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onInspectCliff(row.skuId, cand)}
                                      className="flex-1 px-2 py-1.5 min-h-[36px] sm:min-h-0 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] hover:bg-[#DBEAFE] font-semibold text-[11px]"
                                    >
                                      Preview 3D
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onApplyTrim(row.skuId, cand)}
                                      className="flex-1 px-2 py-1.5 min-h-[36px] sm:min-h-0 rounded bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-[11px]"
                                    >
                                      Apply Trim
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-[#475569]">
        Dollar figures represent <strong>Estimated Annual Planning Savings</strong> based on your editable monthly volume, unit rate assumptions, and benchmark rules — verify before re-tooling packaging.
      </p>
    </section>
  );
};
