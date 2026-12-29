import React, { useMemo } from 'react';
import {
  DIMFLEET_ACTIVATION_LIMIT,
  DIMFLEET_BILLING_TYPE,
  DIMFLEET_OPERATOR_NAME,
  DIMFLEET_PRICE_USD,
  DIMFLEET_PRODUCT_NAME,
  DIMFLEET_SUBDOMAIN,
  DIMFLEET_SUPPORT_EMAIL,
} from '../config/checkout';
import { COMPLIANCE_COPY } from '../engine/constants';
import { renderPolarPrivacySection, renderPolarTermsSection } from '../vendor/legal-templates';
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

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|https:\/\/[^\s)]+|support@rigorlabs\.dev)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      if (inner === DIMFLEET_SUPPORT_EMAIL) {
        parts.push(
          <a key={keyIdx++} href={`mailto:${inner}`} className="font-bold text-[#1D4ED8] underline">
            {inner}
          </a>
        );
      } else {
        parts.push(
          <strong key={keyIdx++} className="text-[#0F172A]">
            {inner}
          </strong>
        );
      }
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={keyIdx++} className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('https://')) {
      const cleanUrl = token.replace(/[.,;:]$/, '');
      const trailing = token.slice(cleanUrl.length);
      parts.push(
        <React.Fragment key={keyIdx++}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4ED8] underline break-all"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    } else if (token === DIMFLEET_SUPPORT_EMAIL) {
      parts.push(
        <a key={keyIdx++} href={`mailto:${token}`} className="text-[#1D4ED8] underline">
          {token}
        </a>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const VerbatimLegalMarkdown: React.FC<{ markdown: string }> = ({ markdown }) => {
  const blocks = useMemo(() => markdown.trim().split(/\n\n+/), [markdown]);

  return (
    <div className="space-y-5">
      {blocks.map((block, idx) => {
        const lines = block.split('\n');
        const firstLine = lines[0].trim();

        if (firstLine.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="text-lg font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1.5 pt-2"
            >
              {firstLine.slice(3).trim()}
            </h2>
          );
        }

        if (firstLine.startsWith('### ')) {
          const rawHeading = firstLine.slice(4).trim();
          const anchorMatch = rawHeading.match(/\s*\{#([a-zA-Z0-9_-]+)\}\s*$/);
          const headingId = anchorMatch ? anchorMatch[1] : undefined;
          const headingText = anchorMatch ? rawHeading.slice(0, anchorMatch.index).trim() : rawHeading;
          const bodyLines = lines.slice(1);
          const isList = bodyLines.length > 0 && bodyLines.every((l) => l.trim().startsWith('- '));

          return (
            <section key={idx} className="space-y-2">
              <h3 id={headingId} className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
                {headingText}
              </h3>
              {isList ? (
                <ul className="list-disc pl-5 space-y-1.5">
                  {bodyLines.map((item, i) => (
                    <li key={i}>{renderInlineMarkdown(item.trim().slice(2))}</li>
                  ))}
                </ul>
              ) : (
                bodyLines.length > 0 && <p>{renderInlineMarkdown(bodyLines.join(' '))}</p>
              )}
            </section>
          );
        }

        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1.5">
              {lines.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }

        return <p key={idx}>{renderInlineMarkdown(lines.join(' '))}</p>;
      })}
    </div>
  );
};

export const LegalPages: React.FC<LegalPageProps> = ({ route, onBack, onRequestClearData }) => {
  const polarTermsMarkdown = useMemo(
    () =>
      renderPolarTermsSection({
        productName: DIMFLEET_PRODUCT_NAME,
        priceUsd: DIMFLEET_PRICE_USD,
        billingType: DIMFLEET_BILLING_TYPE,
        activationLimit: DIMFLEET_ACTIVATION_LIMIT,
        supportEmail: DIMFLEET_SUPPORT_EMAIL,
        operatorName: DIMFLEET_OPERATOR_NAME,
      }),
    []
  );

  const polarPrivacyMarkdown = useMemo(
    () =>
      renderPolarPrivacySection({
        productName: DIMFLEET_PRODUCT_NAME,
        subdomain: DIMFLEET_SUBDOMAIN,
        supportEmail: DIMFLEET_SUPPORT_EMAIL,
        operatorName: DIMFLEET_OPERATOR_NAME,
      }),
    []
  );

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
              Operator: {DIMFLEET_OPERATOR_NAME} · Contact: {DIMFLEET_SUPPORT_EMAIL} · Effective: December 28, 2026
            </p>
          </header>

          <div className="bg-[#FBF5EE] border border-[#E7CFAF] rounded-lg p-4 text-xs text-[#334155] space-y-1.5">
            <p className="font-bold text-[#7C4A1D] uppercase tracking-wider text-[11px]">Plain-English Summary</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>DimFleet is a 100% browser-local planning calculator operated by {DIMFLEET_OPERATOR_NAME} — not a carrier or broker.</li>
              <li>Not affiliated with or endorsed by Shopify, UPS, FedEx, USPS, or Amazon.</li>
              <li>Always verify carrier rates/dimensions directly and back up your Shopify CSV before bulk imports.</li>
              <li>DimFleet Pro is a $29 USD one-time digital license (no subscription) processed by Polar Software, Inc. as Merchant of Record with a 14-day refund policy.</li>
            </ul>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#DDD8CE] pb-1">
              1. Operator &amp; Scope of Utility
            </h2>
            <p>
              DimFleet (<span className="num-spec">https://dimfleet.rigorlabs.dev</span>) is operated by{' '}
              <strong>{DIMFLEET_OPERATOR_NAME}</strong> (
              <a href={`mailto:${DIMFLEET_SUPPORT_EMAIL}`} className="text-[#1D4ED8] underline">
                {DIMFLEET_SUPPORT_EMAIL}
              </a>
              ). DimFleet is provided strictly as a client-side informational packaging geometry, dimensional-weight simulation, and CSV formatting utility.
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

          <VerbatimLegalMarkdown markdown={polarTermsMarkdown} />
        </article>
      )}

      {route === '/privacy' && (
        <article className="bg-white border border-[#DDD8CE] rounded-xl p-6 sm:p-8 space-y-6 text-[15px] leading-[1.7] text-[#334155]">
          <header className="border-b border-[#DDD8CE] pb-4">
            <h1 className="text-2xl font-bold text-[#0F172A]">Privacy Policy</h1>
            <p className="text-xs font-mono text-[#475569] mt-1.5">
              Operator: {DIMFLEET_OPERATOR_NAME} · Contact: {DIMFLEET_SUPPORT_EMAIL} · Effective: December 28, 2026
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
              DimFleet runs entirely client-side as a static web application. Your SKU lists, dimensions, actual weights, monthly unit counts, custom corrugated box sizes, editable carrier benchmarks, and minimal non-personal license unlock record are stored solely in your web browser&apos;s{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">localStorage</code> under{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">dimfleet_*</code> and{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">rl_ck_license_dimfleet</code> keys. {DIMFLEET_OPERATOR_NAME} does not operate a backend catalog database and never receives, stores, or inspects your SKU data.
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
              We do not set advertising cookies, do not run third-party behavioral tracking scripts or ad pixels, and do not load third-party external web fonts. Static hosting is delivered over HTTPS via Cloudflare Pages, which processes standard network connection metadata required to serve static files reliably. Cloudflare Pages on{' '}
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">rigorlabs.dev</code> also serves cookie-free{' '}
              <strong>Cloudflare Web Analytics</strong> (
              <code className="font-mono text-xs bg-[#F1EFEA] px-1 py-0.5 rounded">static.cloudflareinsights.com/beacon.min.js</code>
              ) for aggregate pageview and Core Web Vitals telemetry without cookies or cross-site tracking.
            </p>
          </section>

          <VerbatimLegalMarkdown markdown={polarPrivacyMarkdown} />

          <section className="space-y-3 pt-2">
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
              Permissive OSS Policy: MIT / Apache-2.0 / BSD / ISC · Zero GPL / AGPL / LGPL / SSPL / BUSL · Zero npm xlsx · Zero Unpinned CDN Scripts
            </p>
          </header>

          <p className="text-sm">
            DimFleet&apos;s CSV parser, formula-injection sanitizer, 6-axis 3D box-fit engine, Cliff Radar, Box-Fleet Solver, isometric SVG renderer, UI icons, and vendored RigorLabs checkout kit (<code className="font-mono text-xs">checkout-kit.ts</code> / <code className="font-mono text-xs">legal-templates.ts</code>, MIT) are original first-party code authored by RigorLabs. The third-party open-source packages used to build and run DimFleet are listed below:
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
