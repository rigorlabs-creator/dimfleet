import React, { useEffect, useId, useMemo, useState } from 'react';
import { evaluateSku, round2 } from '../engine/calculator';
import type { AllPresets, CarrierPresetId, CliffCandidate, SkuCliffResult, SkuEvaluation, StockBox } from '../engine/types';
import { IconAlertTriangle, IconPlus } from './Icons';

interface IsometricVisualizerProps {
  idPrefix: 'mobile' | 'desktop';
  evaluation: SkuEvaluation | null;
  cliffResult: SkuCliffResult | null;
  boxes: StockBox[];
  carrierId: CarrierPresetId;
  presets: AllPresets;
  previewCliffCandidate: CliffCandidate | null;
  onClearPreviewCliff: () => void;
  onSelectPreviewCliff: (cand: CliffCandidate | null) => void;
  onAddFittedCustomBox: (sku: SkuEvaluation['sku']) => void;
}

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = Math.sin(Math.PI / 6);

function projectIso(
  x: number,
  y: number,
  z: number,
  scale: number,
  originX: number,
  originY: number
): [number, number] {
  const px = originX + (x - y) * COS30 * scale;
  const py = originY + (x + y) * SIN30 * scale - z * scale;
  return [px, py];
}

function pts(coords: Array<[number, number]>): string {
  return coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export const IsometricVisualizer: React.FC<IsometricVisualizerProps> = ({
  idPrefix,
  evaluation,
  cliffResult,
  boxes,
  carrierId,
  presets,
  previewCliffCandidate,
  onClearPreviewCliff,
  onSelectPreviewCliff,
  onAddFittedCustomBox,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `${idPrefix}-${reactId}`;
  const titleId = `${uid}-iso-viz-title`;
  const descId = `${uid}-iso-viz-desc`;
  const dotGridId = `${uid}-iso-dot-grid`;

  const [quickTrim, setQuickTrim] = useState<0 | 0.25 | 0.5 | 1.0>(0);
  const [mobileExpanded, setMobileExpanded] = useState(true);

  useEffect(() => {
    setQuickTrim(0);
  }, [evaluation?.sku.id]);

  const activeEval = useMemo(() => {
    if (!evaluation) return null;
    if (previewCliffCandidate) return previewCliffCandidate.trimmedEval;
    if (quickTrim === 0) return evaluation;
    const trimmedSku = {
      ...evaluation.sku,
      lengthIn: Math.max(0.1, round2(evaluation.sku.lengthIn - quickTrim)),
      widthIn: Math.max(0.1, round2(evaluation.sku.widthIn - quickTrim)),
      heightIn: Math.max(0.1, round2(evaluation.sku.heightIn - quickTrim)),
    };
    return evaluateSku(trimmedSku, boxes, carrierId, presets);
  }, [evaluation, previewCliffCandidate, quickTrim, boxes, carrierId, presets]);

  if (!evaluation || !activeEval) {
    return (
      <aside
        aria-label="Isometric Box-Fit Visualizer"
        className="bg-white border border-[#DDD8CE] border-t-[3px] border-t-[#B87A40] rounded-lg p-4 shadow-[0_4px_12px_rgba(15,23,42,0.06)]"
      >
        <p className="text-xs font-mono uppercase tracking-wider text-[#7C4A1D] font-semibold">
          6-Axis 3D Box-Fit Visualizer
        </p>
        <p className="mt-2 text-sm text-[#475569]">
          Select a valid SKU row or load a sample catalog to inspect its 6-axis 3D box fit, wasted air volume, and DIM weight penalty.
        </p>
      </aside>
    );
  }

  const bL = Math.max(0.5, activeEval.box.lengthIn);
  const bW = Math.max(0.5, activeEval.box.widthIn);
  const bH = Math.max(0.5, activeEval.box.heightIn);
  const [pL, pW, pH] = activeEval.fit.orientedPadded;
  const [itemL, itemW, itemH] = activeEval.fit.orientedProduct;

  // Uniform scale to fit comfortably in 380x280 viewport
  const projectedW = (bL + bW) * COS30;
  const projectedH = (bL + bW) * SIN30 + bH;
  const scale = Math.min(248 / Math.max(projectedW, 1), 178 / Math.max(projectedH, 1));
  const originX = 190 - ((bL - bW) * COS30 * scale) / 2;
  const originY = 148 + (bH * scale - (bL + bW) * SIN30 * scale) / 2;

  const P = (x: number, y: number, z: number) => projectIso(x, y, z, scale, originX, originY);

  // Outer box 8 vertices
  const o000 = P(0, 0, 0);
  const oL00 = P(bL, 0, 0);
  const o0W0 = P(0, bW, 0);
  const oLW0 = P(bL, bW, 0);
  const o00H = P(0, 0, bH);
  const oL0H = P(bL, 0, bH);
  const o0WH = P(0, bW, bH);
  const oLWH = P(bL, bW, bH);

  // Padded inner prism (nested at back-bottom corner, offset slightly if padding > 0)
  const padX = Math.min(bL, pL);
  const padY = Math.min(bW, pW);
  const padZ = Math.min(bH, pH);

  const pOffX = Math.max(0, (padX - itemL) / 2);
  const pOffY = Math.max(0, (padY - itemW) / 2);
  const pOffZ = Math.max(0, (padZ - itemH) / 2);

  // Inner SKU solid vertices
  const sL00 = P(pOffX + itemL, pOffY, pOffZ);
  const s0W0 = P(pOffX, pOffY + itemW, pOffZ);
  const sLW0 = P(pOffX + itemL, pOffY + itemW, pOffZ);
  const s00H = P(pOffX, pOffY, pOffZ + itemH);
  const sL0H = P(pOffX + itemL, pOffY, pOffZ + itemH);
  const s0WH = P(pOffX, pOffY + itemW, pOffZ + itemH);
  const sLWH = P(pOffX + itemL, pOffY + itemW, pOffZ + itemH);

  // Padded envelope vertices (if padding > 0)
  const hasPadding = activeEval.sku.paddingIn > 0.001;
  const h00H = P(0, 0, padZ);
  const hL0H = P(padX, 0, padZ);
  const h0WH = P(0, padY, padZ);
  const hLWH = P(padX, padY, padZ);
  const hL00 = P(padX, 0, 0);
  const h0W0 = P(0, padY, 0);
  const hLW0 = P(padX, padY, 0);

  // Dimension callout positions
  const midL: [number, number] = [(o0W0[0] + oLW0[0]) / 2, (o0W0[1] + oLW0[1]) / 2 + 16];
  const midW: [number, number] = [(oL00[0] + oLW0[0]) / 2 + 8, (oL00[1] + oLW0[1]) / 2 + 16];
  const midH: [number, number] = [oL00[0] + 22, (oL00[1] + oL0H[1]) / 2];

  const primaryCliff = cliffResult?.bestSingleAxis ?? cliffResult?.bestAnyAxis ?? null;
  const isTrimmedPreview = previewCliffCandidate !== null || quickTrim > 0;
  const previewSavingsAnnual = round2(
    (evaluation.cost.totalLandedParcelCostUsd - activeEval.cost.totalLandedParcelCostUsd) *
      Math.round(evaluation.sku.monthlyUnits) *
      12
  );

  const actualGross = activeEval.cost.grossWeightLb;
  const billableWt = activeEval.cost.billableWeightLb;
  const maxBarWt = Math.max(actualGross, billableWt, 1);
  const actualBarPct = Math.min(100, (actualGross / maxBarWt) * 100);
  const dimPenaltyLb = Math.max(0, round2(billableWt - actualGross));
  const dimPenaltyPct = Math.max(0, 100 - actualBarPct);

  const voidColor =
    activeEval.fit.airVoidPct < 30
      ? 'text-[#065F46]'
      : activeEval.fit.airVoidPct <= 50
      ? 'text-[#92400E]'
      : 'text-[#991B1B]';

  const lgColor =
    activeEval.cost.lengthPlusGirthIn > 105
      ? 'text-[#991B1B]'
      : activeEval.cost.lengthPlusGirthIn >= 98
      ? 'text-[#92400E]'
      : 'text-[#0F172A]';

  const divisor =
    carrierId === 'ups_fedex'
      ? presets.ups_fedex.dimDivisor
      : carrierId === 'usps'
      ? presets.usps.dimDivisor
      : presets.amazon_fba.fbaDimDivisor;

  const isCriticalSurcharge =
    activeEval.cost.flags.includes('AHS') || activeEval.cost.flags.includes('OVERSIZE');

  return (
    <aside
      aria-label="Isometric Box-Fit Visualizer"
      className="lg:sticky lg:top-[72px] bg-white border border-[#DDD8CE] border-t-[3px] border-t-[#B87A40] rounded-lg p-4 shadow-[0_4px_12px_rgba(15,23,42,0.06)]"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="num-spec text-xs font-bold text-[#7C4A1D]">{activeEval.sku.sku}</span>
            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#FBF5EE] border border-[#E7CFAF] text-[#7C4A1D] font-semibold">
              {activeEval.box.code}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
            {activeEval.sku.name || activeEval.sku.sku}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="bg-[#FBF5EE] border border-[#E7CFAF] text-[#7C4A1D] font-mono text-[11px] font-semibold px-2 py-0.5 rounded"
            title="Best 6-axis orthogonal packing orientation"
          >
            {activeEval.fit.rotationLabel}
          </span>
          <button
            type="button"
            onClick={() => setMobileExpanded((v) => !v)}
            className="lg:hidden min-h-[36px] px-2 text-xs font-medium text-[#475569] border border-[#DDD8CE] rounded"
            aria-expanded={mobileExpanded}
          >
            {mobileExpanded ? 'Hide 3D' : 'Show 3D'}
          </button>
        </div>
      </div>

      {mobileExpanded && (
        <>
          {/* No Stock Box Fit Alert */}
          {activeEval.noStockBoxFit && (
            <div className="mt-2.5 p-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex flex-col gap-2">
              <div className="flex items-start gap-1.5">
                <IconAlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                <span>
                  <strong>No Stock Box Fits — Custom Carton Fallback.</strong> Padded envelope ({activeEval.paddedEnvelope.join('×')}&quot;) exceeds all active stock boxes.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onAddFittedCustomBox(evaluation.sku)}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-[#B91C1C] text-white font-semibold hover:bg-[#991B1B] transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5" />
                Add Fitted Custom Box ({Math.ceil(activeEval.paddedEnvelope[0])}×{Math.ceil(activeEval.paddedEnvelope[1])}×{Math.ceil(activeEval.paddedEnvelope[2])}&quot;)
              </button>
            </div>
          )}

          {/* Cliff Trim Banner when active */}
          {primaryCliff && (
            <div className="mt-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-xs">
              <span className="text-[#065F46] font-medium truncate">
                Cliff: <strong>-{primaryCliff.trimIn.toFixed(2)}&quot; {primaryCliff.axis}</strong> → Est.{' '}
                <strong className="num-spec">${primaryCliff.estimatedAnnualSavingsUsd.toLocaleString()}/yr</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setQuickTrim(0);
                  if (previewCliffCandidate) {
                    onClearPreviewCliff();
                  } else {
                    onSelectPreviewCliff(primaryCliff);
                  }
                }}
                className={`shrink-0 px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  previewCliffCandidate
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#047857] text-white hover:bg-[#065F46]'
                }`}
              >
                {previewCliffCandidate ? 'Reset to Current' : `Preview -${primaryCliff.trimIn.toFixed(2)}" Trim`}
              </button>
            </div>
          )}

          {/* Isometric SVG Viewport */}
          <div className="mt-3 rounded-md border border-[#DDD8CE] bg-[#F7F5F0] overflow-hidden relative">
            <svg
              viewBox="0 0 380 272"
              className="w-full h-auto block"
              role="img"
              aria-labelledby={`${titleId} ${descId}`}
            >
              <title id={titleId}>
                Isometric box fit for {activeEval.sku.sku} in {activeEval.box.code} ({bL} by {bW} by {bH} inch box)
              </title>
              <desc id={descId}>
                Orientation {activeEval.fit.rotationLabel}. Wasted air volume {activeEval.fit.airVoidPct.toFixed(1)} percent.
                Gross weight {actualGross} pounds versus {billableWt} pounds simulated billable weight.
              </desc>

              <defs>
                <pattern id={dotGridId} width="16" height="16" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="0.8" fill="#CBC4B7" />
                </pattern>
              </defs>

              {/* Drafting backdrop + registration crosshairs */}
              <rect width="380" height="272" fill="#F7F5F0" />
              <rect width="380" height="272" fill={`url(#${dotGridId})`} />
              <path d="M10 18H18M14 14V22M362 18H370M366 14V22" stroke="#B87A40" strokeWidth="1" strokeOpacity="0.6" />

              {/* Top-left orientation & mode pill */}
              <text x="24" y="21" fontFamily="ui-monospace, Menlo, monospace" fontSize="10" fontWeight="700" fill="#7C4A1D">
                {isTrimmedPreview ? 'AFTER-TRIM PREVIEW' : 'CURRENT CAVITY FIT'} • {bL}×{bW}×{bH}&quot;
              </text>

              {/* 1. Back edges of outer box (dashed) */}
              <g
                stroke={activeEval.noStockBoxFit ? '#DC2626' : '#B87A40'}
                strokeWidth="1.25"
                strokeDasharray="4 3"
                strokeOpacity="0.6"
              >
                <line x1={o000[0]} y1={o000[1]} x2={oL00[0]} y2={oL00[1]} />
                <line x1={o000[0]} y1={o000[1]} x2={o0W0[0]} y2={o0W0[1]} />
                <line x1={o000[0]} y1={o000[1]} x2={o00H[0]} y2={o00H[1]} />
              </g>

              {/* 2. Translucent Void-Fill Cavity (outer faces) */}
              <polygon
                points={pts([o00H, oL0H, oLWH, o0WH])}
                fill={activeEval.noStockBoxFit ? '#DC2626' : '#B87A40'}
                fillOpacity="0.09"
              />
              <polygon
                points={pts([o0W0, oLW0, oLWH, o0WH])}
                fill={activeEval.noStockBoxFit ? '#DC2626' : '#B87A40'}
                fillOpacity="0.06"
              />
              <polygon
                points={pts([oL00, oLW0, oLWH, oL0H])}
                fill={activeEval.noStockBoxFit ? '#DC2626' : '#B87A40'}
                fillOpacity="0.13"
              />

              {/* 3. Optional Padding Envelope Halo */}
              {hasPadding && (
                <g fill="#64748B" fillOpacity="0.08" stroke="#64748B" strokeWidth="1" strokeDasharray="2 2">
                  <polygon points={pts([h00H, hL0H, hLWH, h0WH])} />
                  <polygon points={pts([h0W0, hLW0, hLWH, h0WH])} />
                  <polygon points={pts([hL00, hLW0, hLWH, hL0H])} />
                </g>
              )}

              {/* 4. Shaded Inner SKU Solid (3 visible isometric faces) */}
              <g stroke="#1D4ED8" strokeWidth="1.35" strokeLinejoin="round">
                {/* Top face */}
                <polygon points={pts([s00H, sL0H, sLWH, s0WH])} fill="#DBEAFE" />
                {/* Left-front face */}
                <polygon points={pts([s0W0, sLW0, sLWH, s0WH])} fill="#93C5FD" />
                {/* Right-front face */}
                <polygon points={pts([sL00, sLW0, sLWH, sL0H])} fill="#3B82F6" />
              </g>

              {/* 5. Front Edges of Outer Corrugated Wireframe */}
              <g
                fill="none"
                stroke={activeEval.noStockBoxFit ? '#DC2626' : '#9A6332'}
                strokeWidth="1.75"
                strokeLinejoin="round"
                strokeDasharray={activeEval.noStockBoxFit ? '6 4' : undefined}
              >
                <polygon points={pts([o00H, oL0H, oLWH, o0WH])} />
                <polyline points={pts([o0WH, o0W0, oLW0, oL00, oL0H])} />
                <line x1={oLWH[0]} y1={oLWH[1]} x2={oLW0[0]} y2={oLW0[1]} />
              </g>

              {/* 6. L / W / H Clearance Callout Labels */}
              <g fontFamily="ui-monospace, Menlo, monospace" fontSize="9.5" fontWeight="700">
                {/* L callout */}
                <g transform={`translate(${Math.max(14, Math.min(255, midL[0] - 48))}, ${Math.min(250, midL[1] - 4)})`}>
                  <rect
                    width="104"
                    height="17"
                    rx="4"
                    fill={primaryCliff?.axis === 'L' && !isTrimmedPreview ? '#FEF2F2' : '#FFFFFF'}
                    stroke={primaryCliff?.axis === 'L' && !isTrimmedPreview ? '#DC2626' : '#DDD8CE'}
                  />
                  <text
                    x="5"
                    y="12"
                    fill={primaryCliff?.axis === 'L' && !isTrimmedPreview ? '#991B1B' : '#0F172A'}
                  >
                    L {bL}&quot; (Δ+{activeEval.fit.clearances[0].toFixed(1)})
                  </text>
                </g>

                {/* W callout */}
                <g transform={`translate(${Math.max(14, Math.min(262, midW[0] - 10))}, ${Math.min(250, midW[1] - 4)})`}>
                  <rect
                    width="104"
                    height="17"
                    rx="4"
                    fill={primaryCliff?.axis === 'W' && !isTrimmedPreview ? '#FEF2F2' : '#FFFFFF'}
                    stroke={primaryCliff?.axis === 'W' && !isTrimmedPreview ? '#DC2626' : '#DDD8CE'}
                  />
                  <text
                    x="5"
                    y="12"
                    fill={primaryCliff?.axis === 'W' && !isTrimmedPreview ? '#991B1B' : '#0F172A'}
                  >
                    W {bW}&quot; (Δ+{activeEval.fit.clearances[1].toFixed(1)})
                  </text>
                </g>

                {/* H callout */}
                <g transform={`translate(${Math.max(10, Math.min(278, midH[0] - 6))}, ${Math.max(30, Math.min(220, midH[1] - 9))})`}>
                  <rect
                    width="92"
                    height="17"
                    rx="4"
                    fill={primaryCliff?.axis === 'H' && !isTrimmedPreview ? '#FEF2F2' : '#FFFFFF'}
                    stroke={primaryCliff?.axis === 'H' && !isTrimmedPreview ? '#DC2626' : '#DDD8CE'}
                  />
                  <text
                    x="5"
                    y="12"
                    fill={primaryCliff?.axis === 'H' && !isTrimmedPreview ? '#991B1B' : '#0F172A'}
                  >
                    H {bH}&quot; (Δ+{activeEval.fit.clearances[2].toFixed(1)})
                  </text>
                </g>
              </g>
            </svg>

            {/* Legend Bar */}
            <div className="px-3 py-1.5 bg-white border-t border-[#DDD8CE] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#475569]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3B82F6] inline-block" />
                Product ({itemL}×{itemW}×{itemH}&quot;)
              </span>
              {hasPadding && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs border border-dashed border-[#64748B] bg-[#64748B]/15 inline-block" />
                  +{activeEval.sku.paddingIn}&quot; pad/side
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border border-[#B87A40] bg-[#B87A40]/15 inline-block" />
                Carton Void
              </span>
            </div>
          </div>

          {/* Quick Uniform Trim Simulator Strip */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-[#475569] mb-1.5">
              <span className="font-semibold uppercase tracking-wider">Quick Trim Simulator</span>
              {isTrimmedPreview && previewSavingsAnnual > 0 && (
                <span className="num-spec font-bold text-[#047857]">
                  Est. -${previewSavingsAnnual.toLocaleString()}/yr
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([0, 0.25, 0.5, 1.0] as const).map((trim) => {
                const active = !previewCliffCandidate && quickTrim === trim;
                return (
                  <button
                    key={trim}
                    type="button"
                    onClick={() => {
                      onClearPreviewCliff();
                      setQuickTrim(trim);
                    }}
                    className={`min-h-[34px] rounded border text-xs num-spec font-semibold transition-colors ${
                      active
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-[#F7F5F0] text-[#334155] border-[#DDD8CE] hover:border-[#758294]'
                    }`}
                  >
                    {trim === 0 ? 'Current' : `-${trim.toFixed(2)}"`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Micro-Metrics Row */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div
              className="p-2 rounded bg-[#F7F5F0] border border-[#DDD8CE]"
              title={`Empty Slack After Padding: ${activeEval.fit.slackVoidPct.toFixed(1)}%`}
            >
              <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Wasted Air</div>
              <div className={`num-spec text-sm font-bold mt-0.5 ${voidColor}`}>
                {activeEval.fit.airVoidPct.toFixed(1)}%
              </div>
            </div>
            <div className="p-2 rounded bg-[#F7F5F0] border border-[#DDD8CE]">
              <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">Box Volume</div>
              <div className="num-spec text-sm font-bold text-[#0F172A] mt-0.5">
                {Math.round(activeEval.cost.billedVolIn3).toLocaleString()} in³
              </div>
            </div>
            <div className="p-2 rounded bg-[#F7F5F0] border border-[#DDD8CE]">
              <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">L + Girth</div>
              <div className={`num-spec text-sm font-bold mt-0.5 ${lgColor}`}>
                {activeEval.cost.lengthPlusGirthIn.toFixed(1)}&quot;
              </div>
            </div>
          </div>

          {/* Active Surcharge / Tier Badges */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {activeEval.cost.fbaTierName && (
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF]">
                FBA: {activeEval.cost.fbaTierName}
              </span>
            )}
            {activeEval.cost.flagDetails
              .filter((d) => d !== activeEval.cost.fbaTierName)
              .map((detail) => (
                <span
                  key={detail}
                  className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
                >
                  {detail}
                </span>
              ))}
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#F1EFEA] border border-[#DDD8CE] text-[#334155]">
              Est. ${activeEval.cost.totalLandedParcelCostUsd.toFixed(2)}/unit
            </span>
          </div>

          {/* Actual vs. Billable Weight Bar */}
          <div className="mt-3 pt-3 border-t border-[#DDD8CE]">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#475569] mb-1.5">
              <span>Actual vs. Simulated Billable Wt</span>
              <span className="num-spec text-[#0F172A]">
                {activeEval.cost.isDimDriven ? 'DIM-Driven' : 'Actual-Driven'}
              </span>
            </div>
            <div className="h-5 rounded overflow-hidden bg-[#F1EFEA] flex w-full border border-[#DDD8CE]">
              <div
                style={{ width: `${actualBarPct}%` }}
                className="bg-[#0F172A] h-full transition-all duration-200"
                title={`Actual + Tare: ${actualGross} lb`}
              />
              {dimPenaltyPct > 0 && (
                <div
                  style={{ width: `${dimPenaltyPct}%` }}
                  className={`${isCriticalSurcharge ? 'bg-[#DC2626]' : 'bg-[#D97706]'} h-full transition-all duration-200`}
                  title={`DIM Penalty: +${dimPenaltyLb} lb`}
                />
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs num-spec">
              <span className="text-[#0F172A]">Gross: {actualGross} lb</span>
              <span className={dimPenaltyLb > 0 ? 'font-bold text-[#92400E]' : 'font-bold text-[#065F46]'}>
                Billable: {billableWt} lb {dimPenaltyLb > 0 ? `(+${dimPenaltyLb} DIM)` : ''}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#475569] num-spec">
              {carrierId === 'usps' && activeEval.cost.billedVolIn3 <= presets.usps.dimMinVolumeIn3
                ? `Vol ${Math.round(activeEval.cost.billedVolIn3)} ≤ ${presets.usps.dimMinVolumeIn3} in³ • USPS DIM does not apply`
                : `(${activeEval.cost.billedDims.join('×')}) / ${divisor} → ${activeEval.cost.dimWeightLb} lb DIM • Editable divisor ${divisor}`}
            </p>
          </div>
        </>
      )}
    </aside>
  );
};
