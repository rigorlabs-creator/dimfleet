import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DIMFLEET_PRODUCT_SLUG,
  createDimFleetCheckoutConfig,
} from './config/checkout';
import {
  COMPLIANCE_COPY,
  FREE_BATCH_SKU_LIMIT,
  SAMPLE_CATALOGS,
  STORAGE_KEYS,
  cloneDefaultBoxes,
  cloneDefaultPresets,
} from './engine/constants';
import {
  evaluateSku,
  runCliffRadar,
  solveOptimalBoxFleet,
  sortDimsDesc,
  validateSku,
} from './engine/calculator';
import { decodeShareAuditHash, encodeShareAuditHash } from './engine/share';
import {
  clearLicenseStorage,
  getStoredLicense,
  initCheckoutKit,
  type CheckoutKitInstance,
} from './vendor/checkout-kit';
import type {
  AllPresets,
  CarrierPresetId,
  CliffCandidate,
  SkuCliffResult,
  SkuEvaluation,
  SkuRecord,
  StockBox,
} from './engine/types';
import { BoxFleetSolverPanel } from './components/BoxFleetSolverPanel';
import { CliffRadarPanel } from './components/CliffRadarPanel';
import { FaqSection } from './components/FaqSection';
import { GlobalFooter } from './components/GlobalFooter';
import {
  DimFleetLogo,
  IconDownload,
  IconLink,
  IconPrinter,
  IconTrash,
} from './components/Icons';
import { IsometricVisualizer } from './components/IsometricVisualizer';
import { LegalPages } from './components/LegalPages';
import {
  ClearDataModal,
  FleetSpecExportModal,
  ShareAuditModal,
  ShopifyExportModal,
  type ProTriggerSource,
} from './components/Modals';
import { PackStationSheet } from './components/PackStationSheet';
import { PresetsPanel } from './components/PresetsPanel';
import { SkuCatalogPanel, type WorkspaceTab } from './components/SkuCatalogPanel';

type RoutePath = '/' | '/terms' | '/privacy' | '/licenses';

function normalizeRoute(pathname: string): RoutePath {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/terms') return '/terms';
  if (clean === '/privacy') return '/privacy';
  if (clean === '/licenses') return '/licenses';
  return '/';
}

let skuIdCounter = 0;

function generateUniqueSkuId(): string {
  skuIdCounter += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sku-${crypto.randomUUID()}`;
  }
  return `sku-${Date.now()}-${skuIdCounter}`;
}

const DEFAULT_SINGLE_SKU: SkuRecord = {
  id: 'single-quick-check',
  sku: 'QUICK-SKU-01',
  name: 'Quick Check Sample Parcel',
  lengthIn: 14.5,
  widthIn: 11.5,
  heightIn: 8.5,
  actualWeightLb: 2.8,
  monthlyUnits: 300,
  paddingIn: 0.5,
};

function makeSampleSkus(sampleId: 'candle_home' | 'apparel_cushion' | 'amazon_fba'): SkuRecord[] {
  const sample = SAMPLE_CATALOGS.find((s) => s.id === sampleId) ?? SAMPLE_CATALOGS[0];
  return sample.skus.map((item, idx) => ({
    ...item,
    id: `${sample.id}-${idx + 1}`,
  }));
}

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeReadString(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function App() {
  const [route, setRoute] = useState<RoutePath>(() => normalizeRoute(window.location.pathname));

  // Initial state hydration: URL hash (#audit=...) takes read-only priority, else localStorage, else Sample Catalog 1
  const initialShared = useMemo(() => decodeShareAuditHash(window.location.hash), []);
  const [isSharedReadOnly, setIsSharedReadOnly] = useState<boolean>(initialShared !== null);

  const [skus, setSkus] = useState<SkuRecord[]>(() => {
    if (initialShared) return initialShared.skus;
    const saved = safeReadJson<SkuRecord[]>(STORAGE_KEYS.SKUS);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return makeSampleSkus('candle_home');
  });

  const [singleSku, setSingleSku] = useState<SkuRecord>(() => ({ ...DEFAULT_SINGLE_SKU }));
  const [resetNonce, setResetNonce] = useState(0);
  const skipNextPersistRef = useRef(false);

  const [boxes, setBoxes] = useState<StockBox[]>(() => {
    if (initialShared && initialShared.customBoxes.length > 0) {
      return [...cloneDefaultBoxes(), ...initialShared.customBoxes];
    }
    const saved = safeReadJson<StockBox[]>(STORAGE_KEYS.BOXES);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return cloneDefaultBoxes();
  });

  const [presets, setPresets] = useState<AllPresets>(() => {
    const saved = safeReadJson<AllPresets>(STORAGE_KEYS.PRESETS);
    if (saved && saved.ups_fedex && saved.usps && saved.amazon_fba) return saved;
    return cloneDefaultPresets();
  });

  const [carrierId, setCarrierId] = useState<CarrierPresetId>(() => {
    if (initialShared) return initialShared.carrierId;
    const saved = safeReadString(STORAGE_KEYS.CARRIER);
    if (saved === 'usps' || saved === 'amazon_fba' || saved === 'ups_fedex') return saved;
    return 'ups_fedex';
  });

  const [fleetK, setFleetK] = useState<3 | 4 | 5>(() => {
    if (initialShared) return initialShared.fleetK;
    const saved = Number(safeReadString(STORAGE_KEYS.FLEET_K));
    if (saved === 3 || saved === 4 || saved === 5) return saved;
    return 4;
  });

  const [activeSampleId, setActiveSampleId] = useState<string | null>(() => {
    if (initialShared) return null;
    const saved = safeReadString(STORAGE_KEYS.ACTIVE_SAMPLE);
    return saved ?? 'candle_home';
  });

  const [isPro, setIsPro] = useState<boolean>(() =>
    Boolean(getStoredLicense(DIMFLEET_PRODUCT_SLUG))
  );
  const checkoutKitRef = useRef<CheckoutKitInstance | null>(null);
  const checkoutPillRef = useRef<HTMLSpanElement | null>(null);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('batch');
  const [selectedSkuId, setSelectedSkuId] = useState<string | null>(() => skus[2]?.id ?? skus[0]?.id ?? null);
  const [previewCliffCandidate, setPreviewCliffCandidate] = useState<CliffCandidate | null>(null);

  // Modals & notifications
  const [shopifyModalOpen, setShopifyModalOpen] = useState(false);
  const [fleetSpecModalOpen, setFleetSpecModalOpen] = useState(false);
  const [packPreviewOpen, setPackPreviewOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; undoSkus?: SkuRecord[]; undoCarrier?: CarrierPresetId } | null>(null);

  const notify = (message: string, undo?: { skus: SkuRecord[]; carrier: CarrierPresetId }) => {
    setToast({ message, undoSkus: undo?.skus, undoCarrier: undo?.carrier });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.undoSkus ? 8000 : 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // History API navigation
  useEffect(() => {
    const onPop = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (path: string) => {
    const [rawPathname, rawHash] = path.split('#');
    const target = normalizeRoute(rawPathname || '/');
    const hashSuffix = rawHash ? `#${rawHash}` : '';
    const fullTarget = `${target}${hashSuffix}`;
    if (`${window.location.pathname}${window.location.hash}` !== fullTarget) {
      window.history.pushState({}, '', fullTarget);
    }
    setRoute(target);
    if (rawHash) {
      window.requestAnimationFrame(() => {
        const anchorEl = document.getElementById(rawHash);
        if (anchorEl) {
          anchorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Mount shared RigorLabs checkout-kit (Polar.sh MoR + https://license.rigorlabs.dev)
  useEffect(() => {
    const kit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        onEntitlementChange: (nextIsPro) => {
          setIsPro(nextIsPro);
        },
      }),
      {
        pillContainer: checkoutPillRef.current,
      }
    );
    checkoutKitRef.current = kit;
    setIsPro(kit.isPro());
    void kit.revalidateIfStale();

    const handleModalLegalLink = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('[data-rl-ck-backdrop] a[href^="/"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      e.preventDefault();
      kit.close();
      navigate(href);
    };

    document.addEventListener('click', handleModalLegalLink);
    return () => {
      document.removeEventListener('click', handleModalLegalLink);
      kit.destroy();
      checkoutKitRef.current = null;
    };
  }, []);

  // Persist to localStorage (only when NOT in read-only shared snapshot mode and not immediately after Clear Local Data)
  useEffect(() => {
    if (isSharedReadOnly) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.SKUS, JSON.stringify(skus));
      window.localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(boxes));
      window.localStorage.setItem(STORAGE_KEYS.PRESETS, JSON.stringify(presets));
      window.localStorage.setItem(STORAGE_KEYS.CARRIER, carrierId);
      window.localStorage.setItem(STORAGE_KEYS.FLEET_K, String(fleetK));
      if (activeSampleId) {
        window.localStorage.setItem(STORAGE_KEYS.ACTIVE_SAMPLE, activeSampleId);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.ACTIVE_SAMPLE);
      }
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [skus, boxes, presets, carrierId, fleetK, activeSampleId, isSharedReadOnly]);

  // Core Engine Computation (pure, memoized)
  const validBatchSkus = useMemo(() => skus.filter((s) => validateSku(s, skus).valid), [skus]);

  const batchEvaluations = useMemo(
    () => validBatchSkus.map((sku) => evaluateSku(sku, boxes, carrierId, presets)),
    [validBatchSkus, boxes, carrierId, presets]
  );

  const singleSkuEval = useMemo(() => {
    if (!validateSku(singleSku).valid) return null;
    return evaluateSku(singleSku, boxes, carrierId, presets);
  }, [singleSku, boxes, carrierId, presets]);

  const evalBySkuId = useMemo(() => {
    const map: Record<string, SkuEvaluation> = {};
    batchEvaluations.forEach((ev) => {
      map[ev.sku.id] = ev;
    });
    if (singleSkuEval) map[singleSku.id] = singleSkuEval;
    return map;
  }, [batchEvaluations, singleSkuEval, singleSku.id]);

  const batchCliffs = useMemo(
    () =>
      validBatchSkus.map((sku, idx) => runCliffRadar(sku, batchEvaluations[idx], boxes, carrierId, presets)),
    [validBatchSkus, batchEvaluations, boxes, carrierId, presets]
  );

  const singleSkuCliff = useMemo(() => {
    if (!singleSkuEval) return null;
    return runCliffRadar(singleSku, singleSkuEval, boxes, carrierId, presets);
  }, [singleSku, singleSkuEval, boxes, carrierId, presets]);

  const cliffBySkuId = useMemo(() => {
    const map: Record<string, SkuCliffResult> = {};
    batchCliffs.forEach((c) => {
      map[c.skuId] = c;
    });
    if (singleSkuCliff) map[singleSku.id] = singleSkuCliff;
    return map;
  }, [batchCliffs, singleSkuCliff, singleSku.id]);

  const fleetResult = useMemo(
    () => solveOptimalBoxFleet(validBatchSkus, boxes, carrierId, presets, fleetK),
    [validBatchSkus, boxes, carrierId, presets, fleetK]
  );

  const fleetAssignedEvals = useMemo(
    () => batchEvaluations.map((ev) => fleetResult.assignmentsBySkuId[ev.sku.id] ?? ev),
    [batchEvaluations, fleetResult]
  );

  const activeVisualizerEval = useMemo(() => {
    if (workspaceTab === 'single') return singleSkuEval;
    if (selectedSkuId && evalBySkuId[selectedSkuId]) return evalBySkuId[selectedSkuId];
    return batchEvaluations[0] ?? null;
  }, [workspaceTab, singleSkuEval, selectedSkuId, evalBySkuId, batchEvaluations]);

  const activeVisualizerCliff = useMemo(() => {
    if (!activeVisualizerEval) return null;
    return cliffBySkuId[activeVisualizerEval.sku.id] ?? null;
  }, [activeVisualizerEval, cliffBySkuId]);

  // Share link computation (DF-C6: strictly non-sensitive payload, zero license key / PII)
  const shareResult = useMemo(() => {
    if (!shareModalOpen) return null;
    const encoded = encodeShareAuditHash(carrierId, fleetK, validBatchSkus, boxes);
    if (!encoded.ok) return { url: null, error: encoded.error };
    return {
      url: `${window.location.origin}/${encoded.hash}`,
      error: null,
    };
  }, [shareModalOpen, carrierId, fleetK, validBatchSkus, boxes]);

  // Handlers
  const exitSharedReadOnly = () => {
    setIsSharedReadOnly(false);
    if (window.location.hash.startsWith('#audit=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const openProModal = (_trigger: ProTriggerSource, _detectedCount?: number) => {
    checkoutKitRef.current?.open();
  };

  const handleLoadSample = (sampleId: 'candle_home' | 'apparel_cushion' | 'amazon_fba') => {
    const sample = SAMPLE_CATALOGS.find((s) => s.id === sampleId);
    if (!sample) return;
    const prevSkus = skus;
    const prevCarrier = carrierId;
    const nextSkus = makeSampleSkus(sampleId);
    exitSharedReadOnly();
    setSkus(nextSkus);
    setCarrierId(sample.defaultCarrier);
    setActiveSampleId(sampleId);
    setSelectedSkuId(nextSkus[2]?.id ?? nextSkus[0]?.id ?? null);
    setPreviewCliffCandidate(null);
    setWorkspaceTab('batch');
    notify(`Loaded ${sample.name} (${sample.skus.length} SKUs).`, activeSampleId === null ? { skus: prevSkus, carrier: prevCarrier } : undefined);
  };

  const handleUpdateSku = (id: string, patch: Partial<SkuRecord>) => {
    exitSharedReadOnly();
    setActiveSampleId(null);
    setPreviewCliffCandidate(null);
    setSkus((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleAddSku = () => {
    let blockedCount: number | null = null;
    let addedId: string | null = null;
    setSkus((prev) => {
      if (!isPro && prev.length >= FREE_BATCH_SKU_LIMIT) {
        blockedCount = prev.length + 1;
        return prev;
      }
      const existingCodes = new Set(prev.map((s) => s.sku.toUpperCase()));
      let nextNum = prev.length + 1;
      let code = `SKU-${String(nextNum).padStart(3, '0')}`;
      while (existingCodes.has(code)) {
        nextNum += 1;
        code = `SKU-${String(nextNum).padStart(3, '0')}`;
      }
      const id = generateUniqueSkuId();
      addedId = id;
      const newItem: SkuRecord = {
        id,
        sku: code,
        name: 'New Product',
        lengthIn: 10,
        widthIn: 8,
        heightIn: 5,
        actualWeightLb: 1.5,
        monthlyUnits: 100,
        paddingIn: 0.5,
      };
      return [...prev, newItem];
    });
    if (blockedCount !== null) {
      openProModal('>5 SKU CSV Import', blockedCount);
      return;
    }
    exitSharedReadOnly();
    setActiveSampleId(null);
    if (addedId) setSelectedSkuId(addedId);
    setPreviewCliffCandidate(null);
  };

  const handleDuplicateSku = (id: string) => {
    let blockedCount: number | null = null;
    let duplicatedId: string | null = null;
    setSkus((prev) => {
      if (!isPro && prev.length >= FREE_BATCH_SKU_LIMIT) {
        blockedCount = prev.length + 1;
        return prev;
      }
      const src = prev.find((s) => s.id === id);
      if (!src) return prev;
      const copyId = generateUniqueSkuId();
      duplicatedId = copyId;
      const copy: SkuRecord = {
        ...src,
        id: copyId,
        sku: `${src.sku}-COPY`.slice(0, 64),
      };
      return [...prev, copy];
    });
    if (blockedCount !== null) {
      openProModal('>5 SKU CSV Import', blockedCount);
      return;
    }
    if (!duplicatedId) return;
    exitSharedReadOnly();
    setActiveSampleId(null);
    setSelectedSkuId(duplicatedId);
  };

  const handleDeleteSku = (id: string) => {
    exitSharedReadOnly();
    setActiveSampleId(null);
    setSkus((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (selectedSkuId === id) {
        setSelectedSkuId(next[0]?.id ?? null);
        setPreviewCliffCandidate(null);
      }
      return next;
    });
  };

  const handleAddFittedCustomBox = (sku: SkuRecord) => {
    const [reqL, reqW, reqH] = sortDimsDesc(
      sku.lengthIn + 2 * sku.paddingIn,
      sku.widthIn + 2 * sku.paddingIn,
      sku.heightIn + 2 * sku.paddingIn
    );
    const L = Math.max(1, Math.ceil(reqL));
    const W = Math.max(1, Math.ceil(reqW));
    const H = Math.max(1, Math.ceil(reqH));
    let code = `CUST-${L}x${W}x${H}`;
    let idx = 2;
    while (boxes.some((b) => b.code === code)) {
      code = `CUST-${L}x${W}x${H}-${idx}`;
      idx++;
    }
    const estCost = Math.round((0.5 + (L * W * H) / 2500) * 100) / 100;
    const estTare = Math.round((0.25 + (L * W * H) / 3500) * 100) / 100;
    setBoxes((prev) => [
      ...prev,
      {
        code,
        lengthIn: L,
        widthIn: W,
        heightIn: H,
        unitCostUsd: Math.min(25, estCost),
        tareWeightLb: Math.min(10, estTare),
        note: `Fitted for ${sku.sku}`,
        active: true,
        isCustom: true,
      },
    ]);
    notify(`Added custom box ${code} (${L}×${W}×${H}") to your box library.`);
  };

  const handleClearLocalData = () => {
    skipNextPersistRef.current = true;
    try {
      Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore
    }
    clearLicenseStorage(DIMFLEET_PRODUCT_SLUG);
    checkoutKitRef.current?.clearLicense();
    if (window.location.hash) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    const freshSkus = makeSampleSkus('candle_home');
    setIsSharedReadOnly(false);
    setSkus(freshSkus);
    setSingleSku({ ...DEFAULT_SINGLE_SKU });
    setBoxes(cloneDefaultBoxes());
    setPresets(cloneDefaultPresets());
    setCarrierId('ups_fedex');
    setFleetK(4);
    setActiveSampleId('candle_home');
    setIsPro(false);
    setSelectedSkuId(freshSkus[2]?.id ?? freshSkus[0]?.id ?? null);
    setPreviewCliffCandidate(null);
    setResetNonce((n) => n + 1);
    notify('All local DimFleet data cleared from this browser.');
  };

  const carrierLabel =
    carrierId === 'usps'
      ? 'USPS Priority / Ground'
      : carrierId === 'amazon_fba'
      ? 'Amazon FBA US'
      : 'UPS / FedEx Ground';

  return (
    <div className="min-h-screen flex flex-col bg-drafting-grid text-[#0F172A]">
      {/* Skip Link */}
      <a
        href="#main-workbench"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F172A] focus:text-white focus:rounded-md text-xs font-semibold"
      >
        Skip to main workbench
      </a>

      {/* Top Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DDD8CE] no-print">
        <div className="max-w-[1360px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 shrink-0"
          >
            <DimFleetLogo className="w-7 h-7" />
            <span className="text-[16px] font-bold tracking-tight text-[#0F172A]">DimFleet</span>
          </a>

          {route === '/' && (
            <nav aria-label="Primary sections" className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#475569]">
              <a href="#catalog" className="hover:text-[#0F172A]">
                Catalog
              </a>
              <a href="#cliff-radar" className="hover:text-[#0F172A]">
                Cliff Radar
              </a>
              <a href="#box-fleet" className="hover:text-[#0F172A]">
                Box-Fleet
              </a>
              <a href="#pack-sheet" className="hover:text-[#0F172A]">
                Exports
              </a>
              <a href="#faq" className="hover:text-[#0F172A]">
                FAQ
              </a>
            </nav>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isPro && (
              <span className="hidden sm:inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]">
                Free · 5 SKUs
              </span>
            )}

            {route === '/' && (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md border border-[#DDD8CE] bg-white text-xs font-semibold text-[#334155] hover:border-[#758294]"
              >
                <IconLink className="w-3.5 h-3.5" />
                Share
              </button>
            )}

            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-md border border-[#DDD8CE] bg-white text-xs font-medium text-[#475569] hover:text-[#991B1B] hover:border-[#DC2626]"
            >
              <IconTrash className="w-3.5 h-3.5" />
              Clear Local Data
            </button>

            <span ref={checkoutPillRef} className="inline-flex shrink-0" />
          </div>
        </div>

        {/* Mobile Horizontal Anchor Pill Strip (< lg) */}
        {route === '/' && (
          <nav
            aria-label="Mobile section shortcuts"
            className="lg:hidden border-t border-[#DDD8CE] bg-[#F7F5F0] px-3 py-1.5 flex items-center gap-3 overflow-x-auto no-scrollbar text-xs font-semibold text-[#475569]"
          >
            <a href="#catalog" className="whitespace-nowrap hover:text-[#0F172A]">
              Catalog
            </a>
            <a href="#cliff-radar" className="whitespace-nowrap hover:text-[#0F172A]">
              Cliff Radar
            </a>
            <a href="#box-fleet" className="whitespace-nowrap hover:text-[#0F172A]">
              Box-Fleet
            </a>
            <a href="#pack-sheet" className="whitespace-nowrap hover:text-[#0F172A]">
              Exports &amp; Print
            </a>
            <a href="#faq" className="whitespace-nowrap hover:text-[#0F172A]">
              FAQ
            </a>
          </nav>
        )}
      </header>

      {/* Screen-reader live toast region */}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 max-w-sm no-print">
        {toast && (
          <div className="bg-[#0F172A] text-white text-xs px-4 py-3 rounded-lg shadow-lg border border-[#334155] flex items-center gap-3">
            <span className="leading-snug">{toast.message}</span>
            {toast.undoSkus && (
              <button
                type="button"
                onClick={() => {
                  setSkus(toast.undoSkus!);
                  if (toast.undoCarrier) setCarrierId(toast.undoCarrier);
                  setActiveSampleId(null);
                  setToast(null);
                }}
                className="shrink-0 font-bold text-[#93C5FD] hover:underline"
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {route !== '/' ? (
        <div className="flex-1">
          <LegalPages
            route={route}
            onBack={() => navigate('/')}
            onRequestClearData={() => setClearModalOpen(true)}
          />
        </div>
      ) : (
        <main id="main-workbench" className="flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5 no-print">
          {/* Read-only Shared Snapshot Banner (DF-C6) */}
          {isSharedReadOnly && (
            <div className="p-3.5 rounded-lg bg-[#EFF6FF] border border-[#1D4ED8] text-xs text-[#1E40AF] flex flex-wrap items-center justify-between gap-3">
              <span>
                <strong>Viewing a shared read-only DimFleet packaging audit</strong> decoded from this URL hash. Click{' '}
                <strong>Edit Local Copy</strong> to save changes into your browser.
              </span>
              <button
                type="button"
                onClick={() => {
                  exitSharedReadOnly();
                  notify('Saved shared snapshot to your local browser workspace.');
                }}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF]"
              >
                Edit Local Copy
              </button>
            </div>
          )}

          {/* Compact High-Trust Hero Band */}
          <section className="bg-white border border-[#DDD8CE] rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#FBF5EE] border border-[#E7CFAF] text-[#7C4A1D]">
                100% Browser-Local · No Account Required · Editable Carrier &amp; FBA Benchmarks
              </span>
            </div>

            <div className="space-y-2 max-w-4xl">
              <h1 className="text-2xl sm:text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#0F172A]">
                Stop Paying to Ship Air. Optimize Your Box Fleet &amp; Catch DIM-Weight Cliffs in Seconds.
              </h1>
              <p className="text-sm text-[#334155] leading-relaxed">
                Audit multi-SKU dimensional (DIM) weight across editable UPS, FedEx, USPS, and Amazon FBA planning benchmarks. Run 6-axis 3D box fitting, flag 0.25&quot;–1.0&quot; packaging cliffs, solve your optimal 3–5 stock box fleet, and prep Shopify DIM-adjusted weight CSVs — entirely inside your browser.
              </p>
            </div>

            {/* 1-Click Sample Catalog Switcher */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-[#475569] mr-1">Try a Sample Catalog (1-Click):</span>
              {SAMPLE_CATALOGS.map((sample) => {
                const active = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample.id)}
                    title={sample.subtitle}
                    className={`px-3 py-2 min-h-[40px] rounded-md border text-xs transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E40AF] font-semibold'
                        : 'bg-white border-[#DDD8CE] text-[#334155] hover:border-[#758294] font-medium'
                    }`}
                  >
                    {sample.shortName} (5 SKUs)
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  exitSharedReadOnly();
                  setActiveSampleId(null);
                  setSkus([]);
                  setSelectedSkuId(null);
                  setPreviewCliffCandidate(null);
                  setWorkspaceTab('batch');
                }}
                className="px-3 py-2 min-h-[40px] rounded-md border border-[#DDD8CE] bg-[#F7F5F0] text-xs font-medium text-[#475569] hover:text-[#0F172A]"
              >
                Start Blank
              </button>
            </div>

            {/* 3 Crisp Trust Badges */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#DDD8CE] text-xs">
              <div>
                <strong className="text-[#0F172A]">100% Browser-Local Privacy:</strong>{' '}
                <span className="text-[#475569]">Zero server uploads, zero accounts, zero ad trackers. Data stays in your browser.</span>
              </div>
              <div>
                <strong className="text-[#0F172A]">6-Axis 3D Fit + Cliff Radar:</strong>{' '}
                <span className="text-[#475569]">Tests all 6 orientations with void fill and sweeps -0.25&quot;, -0.50&quot;, and -1.00&quot; trims.</span>
              </div>
              <div>
                <strong className="text-[#0F172A]">Free Up to 5 SKUs · $29 One-Time Pro:</strong>{' '}
                <span className="text-[#475569]">No monthly shipping-app subscriptions. Unlock full CSVs &amp; unbranded PDFs once.</span>
              </div>
            </div>
          </section>

          {/* Mandatory Transparent Pre-Upload Free vs. Pro Disclosure Strip (DF-C8) */}
          <div className="bg-white border border-[#DDD8CE] rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="text-[#334155]">
              <strong className="text-[#0F172A]">Free Tier ($0):</strong> Unlimited single-SKU checks · Up to{' '}
              <strong>5 SKUs</strong> batch · Full Cliff Radar, 3D Fit Visualizer, 3–5 Box Solver &amp; Share Audit Link
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[#334155]">
              <span>
                <strong className="text-[#0F172A]">Pro Pack ($29 One-Time, Not a Subscription):</strong> &gt;5 SKU CSV import · Shopify DIM-Weight CSV · Box-Fleet Spec CSV · Unbranded PDF
              </span>
              <button
                type="button"
                onClick={() => openProModal('Header CTA')}
                className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                View Pro Details →
              </button>
            </div>
          </div>

          {/* Main 2-Column Workbench (Desktop 1fr + 420px Sticky Rail; Mobile Stacked Zero-Overflow) */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
            {/* Left Primary Workbench Column */}
            <div className="space-y-5 min-w-0">
              <SkuCatalogPanel
                activeTab={workspaceTab}
                onChangeTab={(tab) => {
                  setWorkspaceTab(tab);
                  setPreviewCliffCandidate(null);
                }}
                skus={skus}
                singleSku={singleSku}
                onChangeSingleSku={setSingleSku}
                evalBySkuId={evalBySkuId}
                cliffBySkuId={cliffBySkuId}
                selectedSkuId={selectedSkuId}
                onSelectSku={(id) => {
                  setSelectedSkuId(id);
                  setPreviewCliffCandidate(null);
                }}
                onUpdateSku={handleUpdateSku}
                onAddSku={handleAddSku}
                onDuplicateSku={handleDuplicateSku}
                onDeleteSku={handleDeleteSku}
                onReplaceSkus={(next) => {
                  exitSharedReadOnly();
                  setActiveSampleId(null);
                  setSkus(next);
                  setSelectedSkuId(next[0]?.id ?? null);
                  setPreviewCliffCandidate(null);
                }}
                onAddFittedCustomBox={handleAddFittedCustomBox}
                boxes={boxes}
                carrierId={carrierId}
                presets={presets}
                onChangeBoxes={(next) => {
                  exitSharedReadOnly();
                  setBoxes(next);
                }}
                onResetBoxes={() => {
                  exitSharedReadOnly();
                  setBoxes(cloneDefaultBoxes());
                  notify('Restored default 25-box corrugated stock library.');
                }}
                isPro={isPro}
                onOpenProModal={(trig, count) => openProModal(trig, count)}
                onLoadSample={handleLoadSample}
                onNotify={(msg) => notify(msg)}
                resetNonce={resetNonce}
              />

              {/* Mobile Visualizer slot appears right below SKU table on < lg */}
              <div className="lg:hidden">
                <IsometricVisualizer
                  idPrefix="mobile"
                  evaluation={activeVisualizerEval}
                  cliffResult={activeVisualizerCliff}
                  boxes={boxes}
                  carrierId={carrierId}
                  presets={presets}
                  previewCliffCandidate={previewCliffCandidate}
                  onClearPreviewCliff={() => setPreviewCliffCandidate(null)}
                  onSelectPreviewCliff={setPreviewCliffCandidate}
                  onAddFittedCustomBox={handleAddFittedCustomBox}
                />
              </div>

              <PresetsPanel
                carrierId={carrierId}
                presets={presets}
                onChangeCarrier={(next) => {
                  exitSharedReadOnly();
                  setCarrierId(next);
                  setPreviewCliffCandidate(null);
                }}
                onChangePresets={(next) => {
                  exitSharedReadOnly();
                  setPresets(next);
                }}
                onResetPresets={() => {
                  exitSharedReadOnly();
                  setPresets(cloneDefaultPresets());
                  notify('Reset carrier & Amazon FBA benchmarks to default planning values.');
                }}
                resetNonce={resetNonce}
              />

              <CliffRadarPanel
                evals={batchEvaluations}
                cliffs={batchCliffs}
                onInspectCliff={(skuId, cand) => {
                  setWorkspaceTab('batch');
                  setSelectedSkuId(skuId);
                  setPreviewCliffCandidate(cand);
                  notify(
                    cand
                      ? `Previewing ${cand.summaryLabel} in 3D Visualizer.`
                      : 'Selected SKU in 3D Visualizer.'
                  );
                }}
              />

              <BoxFleetSolverPanel
                carrierId={carrierId}
                fbaUsesBoxes={presets.amazon_fba.evaluateInsideStockBox}
                fleetK={fleetK}
                onChangeFleetK={setFleetK}
                fleetResult={fleetResult}
                onSelectSku={(id) => {
                  setWorkspaceTab('batch');
                  setSelectedSkuId(id);
                  setPreviewCliffCandidate(null);
                }}
                onSwitchToParcelMode={() => setCarrierId('ups_fedex')}
                onEnableFbaBoxMode={() =>
                  setPresets({
                    ...presets,
                    amazon_fba: { ...presets.amazon_fba, evaluateInsideStockBox: true },
                  })
                }
              />

              {/* 04 / Export & Pack-Station Action Bar */}
              <section
                id="pack-sheet"
                aria-label="Exports, Printable Wall Chart and Share Link"
                className="bg-white border border-[#DDD8CE] rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-3.5"
              >
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#7C4A1D]">
                    04 / EXPORTS, PACK-STATION WALL CHART &amp; SHAREABLE AUDIT
                  </p>
                  <h2 className="text-base sm:text-lg font-semibold text-[#0F172A]">
                    Operational Exports &amp; Warehouse Handoff
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Card 1: Shopify DIM-Adjusted Weight CSV */}
                  <div className="p-3.5 rounded-lg border border-[#DDD8CE] bg-[#F7F5F0]/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0F172A]">Shopify &ldquo;DIM-Adjusted Weight&rdquo; CSV</h3>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0F172A] text-white">
                          {isPro ? 'Pro Ready' : 'Pro · Preview'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                        Export sanitized RFC-4180 Shopify product CSV rows mapping variants to{' '}
                        <span className="num-spec">Variant Grams</span>. Includes mandatory pre-download backup warning.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShopifyModalOpen(true)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <IconDownload className="w-4 h-4" />
                      {isPro ? 'Open Shopify CSV Export' : 'Preview Shopify CSV (3 Rows)'}
                    </button>
                  </div>

                  {/* Card 2: Full Box-Fleet Spec CSV */}
                  <div className="p-3.5 rounded-lg border border-[#DDD8CE] bg-[#F7F5F0]/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0F172A]">Full Box-Fleet Spec CSV</h3>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0F172A] text-white">
                          {isPro ? 'Pro Ready' : 'Pro · Preview'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                        23-column 3PL &amp; corrugated box-vendor spec sheet with orientation, void %, billable weights, and Cliff Radar actions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFleetSpecModalOpen(true)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#758294] hover:bg-[#F1EFEA] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <IconDownload className="w-4 h-4" />
                      {isPro ? 'Export Full Box-Fleet Spec CSV' : 'Preview Box-Fleet Spec CSV'}
                    </button>
                  </div>

                  {/* Card 3: Printable Pack-Station Cheat Sheet */}
                  <div className="p-3.5 rounded-lg border border-[#DDD8CE] bg-[#F7F5F0]/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0F172A]">Pack-Station Wall Chart PDF</h3>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]">
                          {isPro ? 'Unbranded Pro' : 'Free ≤5 SKUs'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                        Free print sheets include up to 5 SKUs with a subtle neutral footer (
                        <span className="num-spec">dimfleet.rigorlabs.dev</span>). Pro ($29 one-time) removes the footer for unbranded warehouse wall charts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPackPreviewOpen(true)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#758294] hover:bg-[#F1EFEA] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <IconPrinter className="w-4 h-4" />
                      Preview &amp; Print Pack-Station Chart
                    </button>
                  </div>

                  {/* Card 4: Share Audit Link (DF-C6) */}
                  <div className="p-3.5 rounded-lg border border-[#DDD8CE] bg-[#F7F5F0]/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#0F172A]">Read-Only Share Audit Link</h3>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]">
                          Zero Server Storage
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                        {COMPLIANCE_COPY.urlHashNotice}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShareModalOpen(true)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#758294] hover:bg-[#F1EFEA] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <IconLink className="w-4 h-4" />
                      Copy Share Audit Link
                    </button>
                  </div>
                </div>
              </section>

              {/* 05 / High-Intent SEO FAQ Section (6 Visible Q&As matching FAQPage JSON-LD) */}
              <FaqSection />
            </div>

            {/* Right Sticky Isometric SVG Visualizer Rail (Desktop >= lg) */}
            <div className="hidden lg:block">
              <IsometricVisualizer
                idPrefix="desktop"
                evaluation={activeVisualizerEval}
                cliffResult={activeVisualizerCliff}
                boxes={boxes}
                carrierId={carrierId}
                presets={presets}
                previewCliffCandidate={previewCliffCandidate}
                onClearPreviewCliff={() => setPreviewCliffCandidate(null)}
                onSelectPreviewCliff={setPreviewCliffCandidate}
                onAddFittedCustomBox={handleAddFittedCustomBox}
              />
            </div>
          </div>
        </main>
      )}

      {/* Printable Pack-Station Wall Chart + On-Screen Preview Modal (only on / so legal pages print cleanly) */}
      {route === '/' && (
        <PackStationSheet
          carrierId={carrierId}
          presets={presets}
          evals={batchEvaluations}
          fleetResult={fleetResult}
          cliffBySkuId={cliffBySkuId}
          isPro={isPro}
          previewOpen={packPreviewOpen}
          onClosePreview={() => setPackPreviewOpen(false)}
          onOpenProModal={() => openProModal('Unbranded Pack-Station PDF')}
        />
      )}

      {/* Global Footer (Rendered on EVERY route: /, /terms, /privacy, /licenses) */}
      <GlobalFooter onNavigate={navigate} onRequestClearData={() => setClearModalOpen(true)} />

      {/* Modals */}
      <ShopifyExportModal
        open={shopifyModalOpen}
        onClose={() => setShopifyModalOpen(false)}
        evals={batchEvaluations}
        isPro={isPro}
        onOpenProModal={() => openProModal('Shopify DIM-Adjusted Weight CSV')}
        onNotify={(msg) => notify(msg)}
      />

      <FleetSpecExportModal
        open={fleetSpecModalOpen}
        onClose={() => setFleetSpecModalOpen(false)}
        evals={fleetAssignedEvals}
        cliffBySkuId={cliffBySkuId}
        carrierLabel={carrierLabel}
        isPro={isPro}
        onOpenProModal={() => openProModal('Box-Fleet Spec CSV')}
        onNotify={(msg) => notify(msg)}
      />

      <ShareAuditModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        shareUrl={shareResult?.url ?? null}
        shareError={shareResult?.error ?? null}
        onNotify={(msg) => notify(msg)}
      />

      <ClearDataModal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        onConfirmClear={handleClearLocalData}
      />
    </div>
  );
}

export default App;
