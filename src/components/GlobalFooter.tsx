import React from 'react';
import { COMPLIANCE_COPY } from '../engine/constants';
import { IconTrash } from './Icons';

interface GlobalFooterProps {
  onNavigate: (path: string) => void;
  onRequestClearData: () => void;
}

export const GlobalFooter: React.FC<GlobalFooterProps> = ({ onNavigate, onRequestClearData }) => {
  const linkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="bg-white border-t border-[#CBD5E1] mt-10 py-8 px-4 sm:px-6 text-xs text-[#475569] no-print">
      <div className="max-w-[1360px] mx-auto">
        {/* Verbatim DF-C2 Counsel Section 5.1 #1 Non-Affiliation & Planning Estimates Disclaimer */}
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg p-4 space-y-2 leading-relaxed">
          <p>
            <strong className="text-[#0F172A]">Independent Tool Notice:</strong>{' '}
            {COMPLIANCE_COPY.independentToolNotice}
          </p>
          <p>
            <strong className="text-[#0F172A]">Planning Estimates Only:</strong>{' '}
            {COMPLIANCE_COPY.planningEstimatesOnly}
          </p>
        </div>

        {/* Bottom Utility & Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-5">
          <p className="text-[#475569] font-medium">
            © 2026 RigorLabs (operated by Itamar Shubin) · DimFleet (<span className="num-spec">dimfleet.rigorlabs.dev</span>) · 100% Client-Side Packaging Utility
          </p>

          <nav aria-label="Legal and utility links" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href="/terms"
              onClick={(e) => linkClick(e, '/terms')}
              className="text-[#334155] hover:text-[#1D4ED8] underline underline-offset-2 py-1"
            >
              Terms of Service
            </a>
            <a
              href="/privacy"
              onClick={(e) => linkClick(e, '/privacy')}
              className="text-[#334155] hover:text-[#1D4ED8] underline underline-offset-2 py-1"
            >
              Privacy Policy
            </a>
            <a
              href="/licenses"
              onClick={(e) => linkClick(e, '/licenses')}
              className="text-[#334155] hover:text-[#1D4ED8] underline underline-offset-2 py-1"
            >
              Open-Source Licenses
            </a>
            <a
              href="/health.json"
              className="text-[#334155] hover:text-[#1D4ED8] underline underline-offset-2 py-1"
            >
              Status
            </a>
            <a
              href="mailto:support@rigorlabs.dev"
              className="text-[#334155] hover:text-[#1D4ED8] underline underline-offset-2 py-1"
            >
              support@rigorlabs.dev
            </a>
          </nav>

          <button
            type="button"
            onClick={onRequestClearData}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded border border-[#94A3B8] text-[#334155] hover:bg-[#FEF2F2] hover:text-[#991B1B] hover:border-[#DC2626] font-medium transition-colors"
          >
            <IconTrash className="w-3.5 h-3.5" />
            Clear Local Data
          </button>
        </div>
      </div>
    </footer>
  );
};
