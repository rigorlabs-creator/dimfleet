import { describe, expect, it } from 'vitest';
import {
  CHECKOUT_MODE,
  DIMFLEET_ACTIVATION_LIMIT,
  DIMFLEET_BILLING_TYPE,
  DIMFLEET_LICENSE_WORKER_URL,
  DIMFLEET_OPERATOR_NAME,
  DIMFLEET_PRICE_USD,
  DIMFLEET_PRODUCT_NAME,
  DIMFLEET_PRODUCT_SLUG,
  DIMFLEET_SUBDOMAIN,
  DIMFLEET_SUPPORT_EMAIL,
  POLAR_CHECKOUT_URL,
  createDimFleetCheckoutConfig,
} from './config/checkout';
import {
  REVALIDATION_INTERVAL_MS,
  assertSafeCheckoutUrl,
  clearLicenseStorage,
  getLicenseStorageKey,
  getStoredLicense,
  initCheckoutKit,
  saveStoredLicense,
} from './vendor/checkout-kit';
import {
  renderPolarPrivacySection,
  renderPolarTermsSection,
} from './vendor/legal-templates';

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  keys(): string[] {
    return Array.from(this.map.keys());
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('DimFleet Checkout Config & Go-Live Safety Gates (RIG-39 / RIG-51)', () => {
  it('enforces CHECKOUT_MODE = "waitlist" and locked policy constants in production config', () => {
    expect(CHECKOUT_MODE).toBe('waitlist');
    expect(POLAR_CHECKOUT_URL).toBe('');
    expect(DIMFLEET_PRODUCT_SLUG).toBe('dimfleet');
    expect(DIMFLEET_PRICE_USD).toBe(29);
    expect(DIMFLEET_BILLING_TYPE).toBe('one_time');
    expect(DIMFLEET_ACTIVATION_LIMIT).toBe('3 active browsers/devices');
    expect(DIMFLEET_OPERATOR_NAME).toBe('RigorLabs (operated by Itamar Shubin)');
    expect(DIMFLEET_SUPPORT_EMAIL).toBe('support@rigorlabs.dev');
    expect(DIMFLEET_LICENSE_WORKER_URL).toBe('https://license.rigorlabs.dev');
  });

  it('(a) unlocks valid dimfleet key and persists only minimal non-PII entitlement record', async () => {
    const storage = new MemoryStorage();
    const events: boolean[] = [];
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> | null = null;

    const fetchImpl: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({
        valid: true,
        product: 'dimfleet',
        status: 'granted',
        activation_id: 'act_df_001',
        expires_at: null,
        // Even if an upstream response leaked PII fields, kit must never persist them
        customer: { email: 'buyer@example.com', name: 'Jane Doe' },
        email: 'buyer@example.com',
      });
    };

    const kit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        fetchImpl,
        hostname: 'dimfleet.rigorlabs.dev',
        onEntitlementChange: (isPro) => events.push(isPro),
      })
    );

    expect(kit.isPro()).toBe(false);
    const ok = await kit.validateKey('POLAR-DF-VALID-9999');

    expect(ok).toBe(true);
    expect(kit.isPro()).toBe(true);
    expect(kit.getState()).toBe('unlocked');
    expect(events).toEqual([true]);
    expect(capturedUrl).toBe('https://license.rigorlabs.dev/v1/license/validate');
    expect(capturedBody).toEqual({
      product_slug: 'dimfleet',
      key: 'POLAR-DF-VALID-9999',
    });

    const storageKey = getLicenseStorageKey('dimfleet');
    const raw = storage.getItem(storageKey);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(Object.keys(parsed).sort()).toEqual([
      'activation_id',
      'benefit_id',
      'key',
      'last_validated_at',
      'product_slug',
    ]);
    expect(parsed.product_slug).toBe('dimfleet');
    expect(parsed.key).toBe('POLAR-DF-VALID-9999');
    expect(raw).not.toContain('buyer@example.com');
    expect(raw).not.toContain('Jane Doe');
    expect(raw).not.toContain('customer');
  });

  it('(b) rejects cross-product key (stockistsheet / product_mismatch) on dimfleet', async () => {
    const storage = new MemoryStorage();
    const fetchImpl: typeof fetch = async () =>
      jsonResponse({
        valid: false,
        reason: 'product_mismatch',
      });

    const kit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        fetchImpl,
        hostname: 'dimfleet.rigorlabs.dev',
      })
    );

    const ok = await kit.validateKey('POLAR-SS-OTHER-PRODUCT');
    expect(ok).toBe(false);
    expect(kit.isPro()).toBe(false);
    expect(kit.getState()).toBe('error_product_mismatch');
    expect(getStoredLicense('dimfleet', storage)).toBeNull();
    expect(kit.renderMarkup()).toContain('different RigorLabs product');
  });

  it('(c) immediately locks Pro and wipes entitlement on revoked or expired key (direct & 24h revalidation)', async () => {
    const storage = new MemoryStorage();
    saveStoredLicense(
      {
        key: 'POLAR-DF-REVOKED-01',
        product_slug: 'dimfleet',
        benefit_id: 'ben_df',
        last_validated_at: Date.now() - REVALIDATION_INTERVAL_MS - 60_000,
      },
      storage
    );

    const entitlementChanges: boolean[] = [];
    const fetchImpl: typeof fetch = async () =>
      jsonResponse({ valid: false, reason: 'revoked' });

    const kit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        fetchImpl,
        hostname: 'dimfleet.rigorlabs.dev',
        onEntitlementChange: (isPro) => entitlementChanges.push(isPro),
      })
    );

    expect(kit.isPro()).toBe(true);
    const stillValid = await kit.revalidateIfStale();
    expect(stillValid).toBe(false);
    expect(kit.isPro()).toBe(false);
    expect(kit.getState()).toBe('error_revoked_or_expired');
    expect(getStoredLicense('dimfleet', storage)).toBeNull();
    expect(entitlementChanges).toEqual([false]);

    // Also verify direct expired submission locks & clears
    const expiredKit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        fetchImpl: async () => jsonResponse({ valid: false, reason: 'expired' }),
        hostname: 'dimfleet.rigorlabs.dev',
      })
    );
    const ok = await expiredKit.validateKey('POLAR-DF-EXPIRED-02');
    expect(ok).toBe(false);
    expect(expiredKit.getState()).toBe('error_revoked_or_expired');
    expect(getStoredLicense('dimfleet', storage)).toBeNull();
  });

  it('(d) waitlist mode renders truthful waitlist CTA + license unlock; live mode renders buy.polar.sh + §3.3 disclosures + sandbox safeguard', () => {
    const storage = new MemoryStorage();

    // 1. Waitlist mode (default)
    const waitlistKit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        hostname: 'dimfleet.rigorlabs.dev',
      })
    );
    const waitlistHtml = waitlistKit.renderMarkup();
    expect(waitlistHtml).toContain('Request Priority Checkout Access');
    expect(waitlistHtml).toContain('mailto:support@rigorlabs.dev');
    expect(waitlistHtml).toContain('Already have a license key?');
    expect(waitlistHtml).toContain('$29 USD');
    expect(waitlistHtml).toContain('One-time payment (no subscription)');
    expect(waitlistHtml).toContain('Applicable sales tax/VAT calculated at checkout by Polar (Merchant of Record).');
    expect(waitlistHtml).toContain('Instant license key delivered on screen &amp; by email via Polar.');
    expect(waitlistHtml).toContain('14-day refund policy');
    expect(waitlistHtml).toContain('href="/terms"');
    expect(waitlistHtml).toContain('href="/privacy"');
    expect(waitlistHtml).not.toContain('buy.polar.sh');
    expect(waitlistHtml).not.toContain('sandbox.polar.sh');

    // 2. Live mode (1-file config override)
    const liveUrl = 'https://buy.polar.sh/polar_cl_dimfleet_live_test';
    const liveKit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        checkoutMode: 'live',
        checkoutUrl: liveUrl,
        storage,
        hostname: 'dimfleet.rigorlabs.dev',
      })
    );
    const liveHtml = liveKit.renderMarkup();
    expect(liveHtml).toContain(`href="${liveUrl}"`);
    expect(liveHtml).toContain('target="_blank"');
    expect(liveHtml).toContain('rel="noopener noreferrer"');
    expect(liveHtml).toContain('$29 USD');
    expect(liveHtml).toContain('One-time payment (no subscription)');
    expect(liveHtml).toContain('Applicable sales tax/VAT calculated at checkout by Polar (Merchant of Record).');
    expect(liveHtml).toContain('Instant license key delivered on screen &amp; by email via Polar.');
    expect(liveHtml).toContain('14-day refund policy');
    expect(liveHtml).toContain('href="/terms"');
    expect(liveHtml).toContain('href="/privacy"');

    // 3. Runtime safeguard refuses sandbox.polar.sh on *.rigorlabs.dev
    expect(() =>
      assertSafeCheckoutUrl(
        'https://sandbox.polar.sh/polar_cl_test',
        'live',
        'dimfleet.rigorlabs.dev'
      )
    ).toThrow(/Refusing sandbox Polar URL/);

    expect(() =>
      assertSafeCheckoutUrl(
        'https://sandbox-api.polar.sh/v1/checkouts',
        'waitlist',
        'dimfleet.rigorlabs.dev'
      )
    ).toThrow(/Refusing sandbox Polar URL/);

    expect(() =>
      assertSafeCheckoutUrl('', 'live', 'dimfleet.rigorlabs.dev')
    ).toThrow(/requires a verified https:\/\/buy\.polar\.sh/);
  });

  it('(e) Clear Local Data wipes license storage via clearLicenseStorage() with zero PII stored', async () => {
    const storage = new MemoryStorage();
    const kit = initCheckoutKit(
      createDimFleetCheckoutConfig({
        storage,
        fetchImpl: async () =>
          jsonResponse({ valid: true, product: 'dimfleet', status: 'granted' }),
        hostname: 'dimfleet.rigorlabs.dev',
      })
    );

    await kit.validateKey('POLAR-DF-CLEAR-TEST');
    expect(kit.isPro()).toBe(true);
    expect(storage.getItem(getLicenseStorageKey('dimfleet'))).not.toBeNull();

    clearLicenseStorage('dimfleet', storage);
    expect(storage.getItem(getLicenseStorageKey('dimfleet'))).toBeNull();
    expect(getStoredLicense('dimfleet', storage)).toBeNull();
  });

  it('(f) Polar MoR /terms and /privacy legal templates have zero [BRACKETED] placeholders or Lemon Squeezy references', () => {
    const terms = renderPolarTermsSection({
      productName: DIMFLEET_PRODUCT_NAME,
      priceUsd: DIMFLEET_PRICE_USD,
      billingType: DIMFLEET_BILLING_TYPE,
      activationLimit: DIMFLEET_ACTIVATION_LIMIT,
      supportEmail: DIMFLEET_SUPPORT_EMAIL,
      operatorName: DIMFLEET_OPERATOR_NAME,
    });

    const privacy = renderPolarPrivacySection({
      productName: DIMFLEET_PRODUCT_NAME,
      subdomain: DIMFLEET_SUBDOMAIN,
      supportEmail: DIMFLEET_SUPPORT_EMAIL,
      operatorName: DIMFLEET_OPERATOR_NAME,
    });

    // Zero unresolved [BRACKETED] placeholders
    expect(terms).not.toMatch(/\[[^\]]+\]/);
    expect(privacy).not.toMatch(/\[[^\]]+\]/);

    // Zero double-wrapped operator name
    expect(terms).not.toContain('RigorLabs (RigorLabs');
    expect(privacy).not.toContain('RigorLabs (RigorLabs');

    // Zero Lemon Squeezy references
    expect(terms.toLowerCase()).not.toContain('lemon squeezy');
    expect(privacy.toLowerCase()).not.toContain('lemon squeezy');

    // Verbatim mandatory terms clauses
    expect(terms).toContain('Polar Software, Inc.');
    expect(terms).toContain('https://polar.sh/legal/terms');
    expect(terms).toContain('RigorLabs (operated by Itamar Shubin)');
    expect(terms).toContain('$29 USD');
    expect(terms).toContain('3 active browsers/devices');
    expect(terms).toContain('14 calendar days');
    expect(terms).toContain('support@rigorlabs.dev');

    // Verbatim mandatory privacy clauses (A + B1 + C)
    expect(privacy).toContain('Polar Software, Inc.');
    expect(privacy).toContain('https://polar.sh/legal/privacy');
    expect(privacy).toContain('RigorLabs (operated by Itamar Shubin)');
    expect(privacy).toContain('buy.polar.sh');
    expect(privacy).toContain('dimfleet.rigorlabs.dev');
    expect(privacy).toContain('https://license.rigorlabs.dev');
    expect(privacy).toContain('Clear Local Data');
    expect(privacy).toContain('support@rigorlabs.dev');
  });
});
