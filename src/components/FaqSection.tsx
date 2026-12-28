import React from 'react';
import { FAQ_ITEMS } from '../engine/constants';
import { IconChevronDown } from './Icons';

export const FaqSection: React.FC = () => {
  return (
    <section
      id="faq"
      aria-label="Frequently Asked Questions"
      className="bg-white border border-[#DDD8CE] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4 no-print"
    >
      <div>
        <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#7C4A1D]">
          05 / TECHNICAL REFERENCE &amp; FAQ
        </p>
        <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] mt-0.5">
          Frequently Asked Questions: DIM Weight, Carrier Cliffs &amp; Shopify CSVs
        </h2>
      </div>

      <div className="divide-y divide-[#DDD8CE] border-t border-b border-[#DDD8CE]">
        {FAQ_ITEMS.map((item, idx) => (
          <details key={idx} className="group py-3.5" open={idx === 0}>
            <summary className="flex items-center justify-between gap-3 cursor-pointer list-none font-semibold text-sm text-[#0F172A] hover:text-[#1D4ED8]">
              <h3>{item.q}</h3>
              <IconChevronDown className="w-4 h-4 shrink-0 text-[#475569] transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2.5 text-sm text-[#334155] leading-relaxed pr-6">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
};
