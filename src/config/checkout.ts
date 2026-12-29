import type { CheckoutKitConfig, CheckoutMode } from '../vendor/checkout-kit';
import {
  DEFAULT_LICENSE_WORKER_URL,
  DEFAULT_SUPPORT_EMAIL,
} from '../vendor/checkout-kit';
import { DEFAULT_LEGAL_OPERATOR_NAME } from '../vendor/legal-templates';

/**
 * DimFleet Self-Serve Checkout Configuration — 1-File Go-Live Switch
 *
 * HARD GATE (RIG-34 / RIG-35 / RIG-39):
 * Keep CHECKOUT_MODE = "waitlist" until Itamar completes Polar.sh onboarding,
 * Counsel issues Gate 2 PASS, and Itamar grants explicit written Go-Live approval.
 *
 * To flip DimFleet to live Polar Hosted Checkout later, update ONLY:
 *   1. CHECKOUT_MODE = "live"
 *   2. POLAR_CHECKOUT_URL = "https://buy.polar.sh/<verified-live-checkout-link>"
 */
export const CHECKOUT_MODE: CheckoutMode = 'waitlist';
export const POLAR_CHECKOUT_URL = '';

export const DIMFLEET_PRODUCT_SLUG = 'dimfleet';
export const DIMFLEET_PRODUCT_NAME = 'DimFleet';
export const DIMFLEET_SUBDOMAIN = 'dimfleet.rigorlabs.dev';
export const DIMFLEET_PRICE_USD = 29;
export const DIMFLEET_BILLING_TYPE = 'one_time' as const;
export const DIMFLEET_ACTIVATION_LIMIT = '3 active browsers/devices';
export const DIMFLEET_OPERATOR_NAME = DEFAULT_LEGAL_OPERATOR_NAME;
export const DIMFLEET_SUPPORT_EMAIL = DEFAULT_SUPPORT_EMAIL;
export const DIMFLEET_LICENSE_WORKER_URL = DEFAULT_LICENSE_WORKER_URL;

export const DIMFLEET_FREE_LIMITS: string[] = [
  'Unlimited single-SKU 3D fit & Cliff Radar checks',
  'Up to 5 SKUs in batch catalog & 3–5 Box Solver',
  '3-row previews of Shopify & Box-Fleet CSV exports',
  'Pack-Station Wall Chart PDF (≤5 SKUs, neutral footer)',
];

export const DIMFLEET_PRO_FEATURES: string[] = [
  'Unlimited browser-local CSV import (up to 2,000 SKUs)',
  'Full Shopify DIM-Adjusted Weight CSV export',
  'Full 23-column Box-Fleet Spec CSV export',
  'Unbranded Pack-Station Wall Chart PDFs (up to 3 devices)',
];

export function createDimFleetCheckoutConfig(
  overrides: Partial<CheckoutKitConfig> = {}
): CheckoutKitConfig {
  return {
    productSlug: DIMFLEET_PRODUCT_SLUG,
    productName: DIMFLEET_PRODUCT_NAME,
    subtitle: 'Unlock unlimited local SKU imports, full CSV exports, and unbranded Pack-Station PDFs.',
    priceUsd: DIMFLEET_PRICE_USD,
    billingType: DIMFLEET_BILLING_TYPE,
    freeLimits: DIMFLEET_FREE_LIMITS,
    proFeatures: DIMFLEET_PRO_FEATURES,
    checkoutMode: CHECKOUT_MODE,
    checkoutUrl: POLAR_CHECKOUT_URL || undefined,
    supportEmail: DIMFLEET_SUPPORT_EMAIL,
    licenseWorkerUrl: DIMFLEET_LICENSE_WORKER_URL,
    termsUrl: '/terms',
    privacyUrl: '/privacy',
    ...overrides,
  };
}
