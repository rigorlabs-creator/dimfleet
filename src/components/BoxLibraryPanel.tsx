import React, { useEffect, useState } from 'react';
import { sortDimsDesc } from '../engine/calculator';
import type { AllPresets, CarrierPresetId, StockBox } from '../engine/types';
import { IconPlus, IconTrash } from './Icons';

interface BoxLibraryPanelProps {
  boxes: StockBox[];
  carrierId: CarrierPresetId;
  presets: AllPresets;
  onChangeBoxes: (next: StockBox[]) => void;
  onResetBoxes: () => void;
  resetNonce?: number;
}

type BoxNumericField = 'lengthIn' | 'widthIn' | 'heightIn' | 'unitCostUsd' | 'tareWeightLb';

function validateBoxField(field: BoxNumericField, raw: string): { valid: boolean; value?: number; error?: string } {
  const cleaned = raw.trim().replace(/[$,]/g, '');
  if (cleaned === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return { valid: false, error: 'Enter a valid number' };
  }
  const val = Number(cleaned);
  if (!Number.isFinite(val)) return { valid: false, error: 'Enter a valid number' };
  if (field === 'lengthIn' || field === 'widthIn' || field === 'heightIn') {
    if (val < 0.5 || val > 120) return { valid: false, error: 'Must be between 0.5 and 120 in' };
  } else if (field === 'unitCostUsd') {
    if (val < 0 || val > 100) return { valid: false, error: 'Must be between $0 and $100' };
  } else if (field === 'tareWeightLb') {
    if (val < 0 || val > 25) return { valid: false, error: 'Must be between 0 and 25 lb' };
  }
  return { valid: true, value: val };
}

export const BoxLibraryPanel: React.FC<BoxLibraryPanelProps> = ({
  boxes,
  carrierId,
  presets,
  onChangeBoxes,
  onResetBoxes,
  resetNonce = 0,
}) => {
  const [newCode, setNewCode] = useState('');
  const [newL, setNewL] = useState('15');
  const [newW, setNewW] = useState('10');
  const [newH, setNewH] = useState('6');
  const [newCost, setNewCost] = useState('1.15');
  const [newTare, setNewTare] = useState('0.75');
  const [formError, setFormError] = useState<string | null>(null);
  const [rawEdits, setRawEdits] = useState<Record<string, string>>({});

  useEffect(() => {
    setRawEdits({});
    setFormError(null);
  }, [resetNonce]);

  const activeCount = boxes.filter((b) => b.active).length;
  const divisor =
    carrierId === 'usps'
      ? presets.usps.dimDivisor
      : carrierId === 'amazon_fba'
      ? presets.amazon_fba.fbaDimDivisor
      : presets.ups_fedex.dimDivisor;

  const handleToggle = (code: string) => {
    const target = boxes.find((b) => b.code === code);
    if (!target) return;
    if (target.active && activeCount <= 1) {
      setFormError('At least 1 stock box must remain active.');
      return;
    }
    setFormError(null);
    onChangeBoxes(boxes.map((b) => (b.code === code ? { ...b, active: !b.active } : b)));
  };

  const handleFieldEdit = (code: string, field: BoxNumericField, raw: string) => {
    const key = `${code}:${field}`;
    setRawEdits((prev) => ({ ...prev, [key]: raw }));
    const parsed = validateBoxField(field, raw);
    if (!parsed.valid || parsed.value === undefined) return;

    onChangeBoxes(
      boxes.map((b) => {
        if (b.code !== code) return b;
        return { ...b, [field]: parsed.value };
      })
    );
  };

  const getFieldDisplay = (box: StockBox, field: BoxNumericField): string => {
    const key = `${box.code}:${field}`;
    if (key in rawEdits) return rawEdits[key];
    return String(box[field]);
  };

  const getFieldError = (box: StockBox, field: BoxNumericField): string | undefined => {
    const key = `${box.code}:${field}`;
    if (!(key in rawEdits)) return undefined;
    const check = validateBoxField(field, rawEdits[key]);
    return check.valid ? undefined : check.error;
  };

  const clearFieldRawEdit = (code: string, field: BoxNumericField) => {
    const key = `${code}:${field}`;
    setRawEdits((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    const l = Number(newL);
    const w = Number(newW);
    const h = Number(newH);
    const cost = Number(newCost);
    const tare = Number(newTare);

    if (!code || code.length > 24) {
      setFormError('Box code must be 1–24 characters (e.g., CUST-151006).');
      return;
    }
    if (boxes.some((b) => b.code.toLowerCase() === code.toLowerCase())) {
      setFormError(`Box code "${code}" already exists.`);
      return;
    }
    if (![l, w, h].every((v) => Number.isFinite(v) && v >= 0.5 && v <= 120)) {
      setFormError('Box L, W, H must each be between 0.5 and 120 inches.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0 || cost > 100) {
      setFormError('Box unit cost must be between $0 and $100.');
      return;
    }
    if (!Number.isFinite(tare) || tare < 0 || tare > 25) {
      setFormError('Tare weight must be between 0 and 25 lb.');
      return;
    }

    const [sL, sW, sH] = sortDimsDesc(l, w, h);
    setFormError(null);
    onChangeBoxes([
      ...boxes,
      {
        code,
        lengthIn: sL,
        widthIn: sW,
        heightIn: sH,
        unitCostUsd: cost,
        tareWeightLb: tare,
        note: 'Custom box',
        active: true,
        isCustom: true,
      },
    ]);
    setNewCode('');
  };

  const handleDeleteCustom = (code: string) => {
    const remaining = boxes.filter((b) => b.code !== code);
    if (remaining.filter((b) => b.active).length === 0) {
      setFormError('At least 1 active box must remain.');
      return;
    }
    onChangeBoxes(remaining);
  };

  return (
    <div className="space-y-4">
      {/* Add Custom Box Form */}
      <form
        onSubmit={handleAddCustom}
        className="p-3 rounded-lg bg-[#F7F5F0] border border-[#DDD8CE] space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#7C4A1D]">
            + Add Custom Corrugated Box
          </h3>
          <button
            type="button"
            onClick={() => {
              setRawEdits({});
              setFormError(null);
              onResetBoxes();
            }}
            className="text-xs font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1 rounded border border-[#DDD8CE] bg-white"
          >
            Reset to Default 25 Boxes
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 items-end text-xs">
          <label className="col-span-2 sm:col-span-1">
            <span className="block text-[#475569] mb-0.5">Code</span>
            <input
              type="text"
              placeholder="CUST-151006"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <label>
            <span className="block text-[#475569] mb-0.5">L (in)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              value={newL}
              onChange={(e) => setNewL(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <label>
            <span className="block text-[#475569] mb-0.5">W (in)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              value={newW}
              onChange={(e) => setNewW(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <label>
            <span className="block text-[#475569] mb-0.5">H (in)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              value={newH}
              onChange={(e) => setNewH(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <label>
            <span className="block text-[#475569] mb-0.5">Cost ($)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.05"
              value={newCost}
              onChange={(e) => setNewCost(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <label>
            <span className="block text-[#475569] mb-0.5">Tare (lb)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.05"
              value={newTare}
              onChange={(e) => setNewTare(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#758294] bg-white num-spec text-base sm:text-[13px]"
            />
          </label>
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 h-9 px-3 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <IconPlus className="w-3.5 h-3.5" /> Add Box
          </button>
        </div>
        {formError && <p className="text-xs font-medium text-[#991B1B]">{formError}</p>}
      </form>

      {/* Stock Box Table */}
      <div className="overflow-x-auto border border-[#DDD8CE] rounded-lg">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#F1EFEA] text-[#475569] text-[11px] uppercase tracking-wider">
              <th className="p-2 text-center w-10">On</th>
              <th className="p-2 text-left">Code</th>
              <th className="p-2 text-right">L&quot;</th>
              <th className="p-2 text-right">W&quot;</th>
              <th className="p-2 text-right">H&quot;</th>
              <th className="p-2 text-right">Vol (in³)</th>
              <th className="p-2 text-right">Cost ($)</th>
              <th className="p-2 text-right">Tare (lb)</th>
              <th className="p-2 text-right">DIM @{divisor}</th>
              <th className="p-2 text-left">Profile</th>
              <th className="p-2 text-center w-10">Del</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDD8CE] bg-white">
            {boxes.map((box) => {
              const vol = Math.round(box.lengthIn * box.widthIn * box.heightIn);
              const dimLb = Math.ceil(vol / Math.max(1, divisor));
              const lg = box.lengthIn + 2 * (box.widthIn + box.heightIn);
              const isAhs =
                box.lengthIn > presets.ups_fedex.ahsMaxLongestIn ||
                box.widthIn > presets.ups_fedex.ahsMaxSecondIn ||
                lg > presets.ups_fedex.ahsMaxLengthPlusGirthIn ||
                vol > presets.ups_fedex.ahsMaxCubicVolIn3;
              const isUspsDim = vol > presets.usps.dimMinVolumeIn3;

              return (
                <tr key={box.code} className={box.active ? '' : 'opacity-50 bg-[#F7F5F0]'}>
                  <td className="p-2 text-center">
                    <input
                      type="checkbox"
                      checked={box.active}
                      onChange={() => handleToggle(box.code)}
                      aria-label={`Enable box ${box.code}`}
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                  </td>
                  <td className="p-2 num-spec font-bold text-[#7C4A1D] whitespace-nowrap">
                    {box.code}
                    {box.isCustom && (
                      <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-[#EFF6FF] text-[#1E40AF]">Custom</span>
                    )}
                  </td>
                  {(['lengthIn', 'widthIn', 'heightIn'] as const).map((field) => {
                    const err = getFieldError(box, field);
                    const label = field === 'lengthIn' ? 'Length' : field === 'widthIn' ? 'Width' : 'Height';
                    return (
                      <td key={field} className="p-1.5 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${label} for ${box.code}`}
                          aria-invalid={Boolean(err)}
                          title={err}
                          value={getFieldDisplay(box, field)}
                          onChange={(e) => handleFieldEdit(box.code, field, e.target.value)}
                          onBlur={() => clearFieldRawEdit(box.code, field)}
                          className={`w-14 h-7 px-1 text-right rounded border num-spec ${
                            err
                              ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                              : 'border-transparent hover:border-[#758294] focus:border-[#1D4ED8]'
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="p-2 text-right num-spec text-[#334155]">{vol.toLocaleString()}</td>
                  {(['unitCostUsd', 'tareWeightLb'] as const).map((field) => {
                    const err = getFieldError(box, field);
                    const label = field === 'unitCostUsd' ? 'Unit Cost' : 'Tare Weight';
                    return (
                      <td key={field} className="p-1.5 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${label} for ${box.code}`}
                          aria-invalid={Boolean(err)}
                          title={err}
                          value={getFieldDisplay(box, field)}
                          onChange={(e) => handleFieldEdit(box.code, field, e.target.value)}
                          onBlur={() => clearFieldRawEdit(box.code, field)}
                          className={`w-16 h-7 px-1 text-right rounded border num-spec ${
                            err
                              ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                              : 'border-transparent hover:border-[#758294] focus:border-[#1D4ED8]'
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="p-2 text-right num-spec font-semibold text-[#0F172A]">{dimLb} lb</td>
                  <td className="p-2 whitespace-nowrap">
                    {isAhs ? (
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                        AHS Trigger
                      </span>
                    ) : isUspsDim ? (
                      <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        &gt;1 cu ft USPS
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#475569]">{box.note || 'Standard'}</span>
                    )}
                  </td>
                  <td className="p-2 text-center">
                    {box.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(box.code)}
                        aria-label={`Delete custom box ${box.code}`}
                        className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] rounded"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[#CBD5E1]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
