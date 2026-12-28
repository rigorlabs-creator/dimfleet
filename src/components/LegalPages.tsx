import React from 'react';
import { COMPLIANCE_COPY } from '../engine/constants';
import { IconTrash } from './Icons';

interface LegalPageProps {
  route: '/terms' | '/privacy' | '/licenses';
  onBack: () => void;
  onRequestClearData: () => void;
}

const OSS_PACKAGES = [
  {
    name: 'preact',
    version: '^11.3.0',
    scope: 'Runtime (React-compatible via preact/compat)',
    license: 'MIT',
    copyright: 'Copyright (c) 2015-present Jason Miller.',
    text: 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, subject to the MIT License terms.',
  },
  {
    name: 'react',
    version: '^19.0.0',
    scope: 'Runtime',
    license: 'MIT',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
    text: 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, subject to the MIT License terms.',
  },
  {
    name: 'react-dom',
    version: '^19.0.0',
    scope: 'Runtime',
    license: 'MIT',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
    text: 'Licensed under the MIT License. Distributed in the browser bundle without modification.',
  },
  {
    name: 'tailwindcss',
    version: '^4.1.0',
    scope: 'Build / Styling',
    license: 'MIT',
    copyright: 'Copyright (c) Tailwind Labs, Inc.',
    text: 'Licensed under the MIT License. Used at build time to compile static utility CSS.',
  },
  {
    name: '@tailwindcss/vite',
    version: '^4.1.0',
    scope: 'Build Plugin',
    license: 'MIT',
    copyright: 'Copyright (c) Tailwind Labs, Inc.',
    text: 'Licensed under the MIT License. Build-time Vite integration plugin.',
  },
  {
    name: 'vite',
    version: '^6.2.0',
    scope: 'Build Tool',
    license: 'MIT',
    copyright: 'Copyright (c) 2019-present, VoidZero Inc. and Vite contributors.',
    text: 'Licensed under the MIT License. Used to bundle static HTML/CSS/JS assets.',
  },
  {
    name: '@vitejs/plugin-react',
    version: '^4.3.4',
    scope: 'Build Plugin',
    license: 'MIT',
    copyright: 'Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors.',
    text: 'Licensed under the MIT License.',
  },
  {
    name: 'typescript',
    version: '^5.7.3',
    scope: 'Type Checking (Build)',
    license: 'Apache-2.0',
    copyright: 'Copyright (c) Microsoft Corporation.',
    text: 'Licensed under the Apache License, Version 2.0. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0.',
  },
  {
    name: 'vitest',
    version: '^3.0.8',
    scope: 'Test Runner (Dev)',
    license: 'MIT',
    copyright: 'Copyright (c) 2021-Present VoidZero Inc.',
    text: 'Licensed under the MIT License. Used strictly during development and automated unit testing.',
  },
  {
    name: '@types/react & @types/react-dom',
    version: '^19.0.0',
    scope: 'Type Definitions (Dev)',
    license: 'MIT',
    copyright: 'Copyright (c) DefinitelyTyped contributors.',
    text: 'Licensed under the MIT License.',
  },
];

export const LegalPages: React.FC<LegalPageProps> = ({ route, onBack, onRequestClearData }) => {
  return (
    <main id="main-workbench" className="max-w-[760px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline mb-6"
      >
        ← Back to DimFleet Workbench
      </button>

      {route === '/terms' && (
        <article className="bg-white border border-[#DDD8CE] rounded-xl p-6 sm:p-8 space-y-6 text-[15px] leading-[1.7] text-[#334155]">
          <header className="border-b border-[#DDD8CE] pb-4">
            <h1 className="text-2xl font-bold text-[#0F172A]">Terms of Service</h1>
            <p className="text-xs font-mono text-[#475569] mt-1.5">
              Operator: RigorLabs · Contact: support@rigorlabs.dev · Effective: December 28, 2026
            </p>
          </header>

          <div className="bg-[#FBF5EE] border border-[#E7CFAF] rounded-lg p-4 text-xs text-[#334155] space-y-1.5">
            <p className="font-bold text-[#7C4A1D] uppercase tracking-wider text-[11px]">Plain-English Summary</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>DimFleet is a 100% browser-local planning calculator operated by RigorLabs — not a carrier or broker.</li>
              <li>Not affiliated with or endorsed by Shopify, UPS, FedEx, USPS, or Amazon.</li>
              <li>Always verify carrier rates/dimensions directly and back up your Shopify CSV before bulk imports.</li>
              <li>DimFleet Pro Pack is a $29 USD one-time digital license (not a subscription) with a 14-day refund policy.</li>
            </ul>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              1. Operator &amp; Scope of Utility
            </h2>
            <p>
              DimFleet (<span className="num-spec">https://dimfleet.rigorlabs.dev</span>) is operated by{' '}
              <strong>RigorLabs</strong> (<a href="mailto:support@rigorlabs.dev" className="text-[#1D4ED8] underline">support@rigorlabs.dev</a>).
              DimFleet is provided strictly as a client-side informational packaging geometry, dimensional-weight simulation, and CSV formatting utility.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              2. Non-Affiliation &amp; Nominative Fair Use
            </h2>
            <p>{COMPLIANCE_COPY.independentToolNotice}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              3. Planning Estimates &amp; Non-Advice Boundary
            </h2>
            <p>{COMPLIANCE_COPY.planningEstimatesOnly}</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              4. User Verification, Data Rights &amp; Shopify Backup Duty
            </h2>
            <p>
              You retain sole responsibility for verifying all calculations, carton dimensions, weights, and exported CSV files before ordering corrugated inventory or updating store settings. When using the Shopify &ldquo;DIM-Adjusted Weight&rdquo; CSV export, you agree to back up your existing Shopify product CSV and test on 1–3 sample SKUs before bulk importing, as inflating weights can alter synced weights in shipping label apps and 3PL integrations. You represent that you have rights to any SKU data you load locally in your browser.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              5. DimFleet Pro Pack ($29 One-Time Digital License) &amp; 14-Day Refund Policy
            </h2>
            <p>
              The DimFleet Free Tier is available at $0 for unlimited single-SKU checks and up to 5 SKUs in batch mode. The{' '}
              <strong>DimFleet Pro Pack</strong> is offered as a <strong>$29 USD one-time payment</strong> (not a recurring subscription) granting a single-business/operator browser-local Pro License Key. When live self-serve checkout opens, applicable sales tax or VAT will be handled by our designated Merchant of Record. We offer a plain-English{' '}
              <strong>14-day refund policy</strong> for defective or unused Pro License Keys, or any broader refund rights required by mandatory consumer law — simply email{' '}
              <a href="mailto:support@rigorlabs.dev" className="text-[#1D4ED8] underline">support@rigorlabs.dev</a>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              6. &ldquo;AS-IS&rdquo; Warranty Disclaimer &amp; Limitation of Liability
            </h2>
            <p>
              DimFleet is provided on an <strong>&ldquo;AS-IS&rdquo;</strong> and <strong>&ldquo;AS-AVAILABLE&rdquo;</strong> basis without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, or carrier invoice parity. To the maximum extent permitted by applicable law, RigorLabs shall not be liable for any indirect, incidental, special, consequential, or lost-profit damages, carrier billing adjustments, or store configuration errors. RigorLabs&apos; aggregate liability for any claim arising out of or relating to DimFleet shall not exceed the total amount you actually paid to RigorLabs in the twelve (12) months preceding the claim (or <strong>$0 USD</strong> for Free Tier use).
            </p>
          </section>
        </article>
      )}

      {route === '/privacy' && (
        <article className="bg-white border border-[#DDD8CE] rounded-xl p-6 sm:p-8 space-y-6 text-[15px] leading-[1.7] text-[#334155]">
          <header className="border-b border-[#DDD8CE] pb-4">
            <h1 className="text-2xl font-bold text-[#0F172A]">Privacy Policy</h1>
            <p className="text-xs font-mono text-[#475569] mt-1.5">
              Operator: RigorLabs · Contact: support@rigorlabs.dev · Effective: December 28, 2026
            </p>
          </header>

          <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg p-4 text-sm text-[#065F46] font-medium">
            Your SKU catalogs, dimensions, weights, and custom box libraries stay 100% inside your browser&apos;s{' '}
            <code className="font-mono">localStorage</code> and never leave your device.
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              1. 100% Browser-Local Storage (Zero Server Catalog Uploads)
            </h2>
            <p>
              DimFleet runs entirely client-side as a static web application. Your SKU lists, dimensions, actual weights, monthly unit counts, custom corrugated box sizes, editable carrier benchmarks, and locally validated Pro License Key are stored solely in your web browser&apos;s{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">localStorage</code> under{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">dimfleet_*</code> keys. RigorLabs does not operate a backend catalog database and never receives, stores, or inspects your SKU data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              2. Read-Only URL-Hash Audit Sharing
            </h2>
            <p>
              If you choose to click <strong>Share Audit Link</strong>, DimFleet encodes only non-sensitive operational packaging data (SKU codes/names, dimensions, weights, padding, monthly units, active preset ID, and custom box dimensions) directly into the browser URL fragment (<code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">#audit=...</code>). URL fragments are processed client-side and are not transmitted to RigorLabs servers. Pro license keys and personal contact details are strictly excluded from shared links.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              3. Zero Advertising Cookies, Trackers, or External Font Calls
            </h2>
            <p>
              We do not set advertising cookies, do not run third-party behavioral tracking scripts or ad pixels, and do not load third-party external web fonts. Static hosting is delivered over HTTPS via Cloudflare Pages, which processes standard network connection metadata required to serve static files reliably.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              4. Day-1 Pro Priority Access Email Path (<code className="font-mono text-sm">mailto:</code>)
            </h2>
            <p>
              Before live self-serve checkout opens, requesting priority checkout access uses a standard{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">mailto:support@rigorlabs.dev</code>{' '}
              email link from your own email client — DimFleet stores zero waitlist PII on any server database or KV store. If you email us at{' '}
              <a href="mailto:support@rigorlabs.dev" className="text-[#1D4ED8] underline">support@rigorlabs.dev</a>, we use your email address solely to reply to your inquiry or send your requested one-time $29 checkout link (no newsletters, no third-party selling). You may request deletion of email correspondence at any time under GDPR/CCPA by emailing{' '}
              <a href="mailto:support@rigorlabs.dev" className="text-[#1D4ED8] underline">support@rigorlabs.dev</a>, and priority-access correspondence is deleted within 90 days after fulfillment.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              5. Erase Your Local Browser Data
            </h2>
            <p>
              You can clear every locally stored DimFleet SKU, custom box, edited preset, and license key from this browser at any time with one click:
            </p>
            <button
              type="button"
              onClick={onRequestClearData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#FEF2F2] border border-[#DC2626] text-[#991B1B] hover:bg-[#FEE2E2] text-xs font-bold"
            >
              <IconTrash className="w-4 h-4" />
              Clear Local Data Now
            </button>
          </section>
        </article>
      )}

      {route === '/licenses' && (
        <article className="bg-white border border-[#DDD8CE] rounded-xl p-6 sm:p-8 space-y-6 text-[15px] leading-[1.7] text-[#334155]">
          <header className="border-b border-[#DDD8CE] pb-4">
            <h1 className="text-2xl font-bold text-[#0F172A]">Open-Source Licenses &amp; Notices</h1>
            <p className="text-xs font-mono text-[#475569] mt-1.5">
              Permissive OSS Policy: MIT / Apache-2.0 / BSD / ISC · Zero GPL / AGPL / LGPL / SSPL / BUSL · Zero npm xlsx
            </p>
          </header>

          <p className="text-sm">
            DimFleet&apos;s CSV parser, formula-injection sanitizer, 6-axis 3D box-fit engine, Cliff Radar, Box-Fleet Solver, isometric SVG renderer, and UI icons are original first-party code authored by RigorLabs. The third-party open-source packages used to build and run DimFleet are listed below:
          </p>

          <div className="overflow-x-auto border border-[#DDD8CE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F1EFEA] text-[#475569] uppercase text-[10px] tracking-wider">
                  <th className="p-2.5 text-left">Package</th>
                  <th className="p-2.5 text-left">Version</th>
                  <th className="p-2.5 text-left">Scope</th>
                  <th className="p-2.5 text-left">License</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD8CE]">
                {OSS_PACKAGES.map((pkg) => (
                  <tr key={pkg.name}>
                    <td className="p-2.5">
                      <div className="num-spec font-bold text-[#0F172A]">{pkg.name}</div>
                      <details className="mt-1">
                        <summary className="text-[11px] text-[#1D4ED8] cursor-pointer hover:underline">
                          View copyright &amp; notice
                        </summary>
                        <div className="mt-1.5 p-2 rounded bg-[#F7F5F0] text-[11px] text-[#334155] space-y-1">
                          <p className="font-semibold">{pkg.copyright}</p>
                          <p>{pkg.text}</p>
                        </div>
                      </details>
                    </td>
                    <td className="p-2.5 num-spec">{pkg.version}</td>
                    <td className="p-2.5">{pkg.scope}</td>
                    <td className="p-2.5">
                      <span className="num-spec font-semibold px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]">
                        {pkg.license}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </main>
  );
};
