import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as core from "../src/index";

// What @checkout/core must keep exporting, so a refactor of index.ts cannot
// silently drop a name the API (apps/api) or the web app (apps/web) imports.

/** Runtime names the apps import from @checkout/core. */
const APP_RUNTIME_EXPORTS = [
  "AnchorAuthRequiredError",
  "CannotReceiveError",
  "ISO3166_ALPHA3_CODES",
  "InvalidCursorError",
  "LINK_STATUSES",
  "NOOP_LOGGER",
  "OffRampDisabledError",
  "OffRampJobNotFoundError",
  "ProfileFieldRejectedError",
  "SEP9_NATURAL_PERSON_FIELDS",
  "SEP9_ORGANIZATION_FIELDS",
  "SEP9_SENSITIVE_FIELD_NAMES",
  "XLM",
  "assertRefundTransition",
  "assetEquals",
  "buildSep7PayUri",
  "createInvoiceSchema",
  "fromStroops",
  "invoiceTotal",
  "isPositiveAmount",
  "linkRefundSummary",
  "listWebhookDeliveriesQuerySchema",
  "matchPayment",
  "registerWebhookSchema",
  "sep9Field",
  "toStroops",
  "txMaxTime",
  "updateInvoiceSchema",
  "validateLinkProtection",
  "validateSep9Value",
] as const;

/**
 * Type-only names the apps import. A namespace import has no runtime value for
 * a type, so these are checked by `pnpm typecheck` (tsconfig includes test/):
 * a name dropped from index.ts fails to compile here.
 */
export type AppTypeExports = [
  core.AnchorCustomer,
  core.AssetRef,
  core.CannotReceiveReason,
  core.InvoiceLineItem,
  core.InvoiceStatus,
  core.KycConsent,
  core.KycConsentRepository,
  core.KycPort,
  core.KycRecord,
  core.LinkRefundSummary,
  core.LinkStatus,
  core.Logger,
  core.MemoType,
  core.NormalizedPayment,
  core.OffRampInitiation,
  core.OffRampJob,
  core.OffRampPort,
  core.PaymentLink,
  core.ProfileField,
  core.RailPort,
  core.Refund,
  core.RefundMemoType,
  core.RefundRepository,
  core.Seller,
  core.SellerRepository,
  core.Sep9Field,
  core.TokenRevocationRepository,
  core.WithdrawTransfer,
];

/**
 * The protected-payment names the API and web need (1.26). Their modules come
 * from #649–#658 and #661, and index.ts exports each once under a
 * `// Protected payments` comment (checked below).
 */
const PROTECTED_PAYMENT_EXPORTS = [
  // protected-order (1.15)
  "PROTECTED_ORDER_STATES",
  "assertProtectedTransition",
  "canTransitionProtected",
  "isProtectedTerminal",
  "protectedOrderViolations",
  // protect-event
  "applyProtectEvent",
  "matchPaidEvent",
  "reduceProtectEvents",
  // order-id
  "ORDER_NONCE_BYTES",
  "newOrderNonce",
  "orderIdFromBytes",
  "orderIdToBytes",
  "protectedOrderId",
  // link-protection (1.18); validateLinkProtection is also in APP_RUNTIME_EXPORTS
  "validateLinkProtection",
  // protected-refund
  "matchRefundEvent",
  "protectedRefundRoute",
  "protectedRefundSummary",
  "protectedRefundable",
  "validateProtectedRefundAmount",
  // seller-record
  "buildSellerRecord",
  // protected-deadlines
  "ACCEPT_CLOSING_MARGIN_SECS",
  "LEDGER_LAG_MARGIN_SECS",
  "acceptDeadlineOf",
  "deadlineMaxTime",
  "deadlineView",
  "ledgerAllows",
  "releaseAtOf",
  // protected-link-status (1.27)
  "canCashOut",
  "hasOpenProtectedOrder",
  "protectedLinkView",
  // ports/protected-payment-fake
  "InMemoryProtectedPayments",
] as const;

/** Names whose module has not landed yet: each becomes a real check when it does. */
const PENDING_PROTECTED_PAYMENT_EXPORTS = [
  // seller-record wording, 1.22 (#656)
  "sellerRecordLines",
] as const;

/** The protected-payment types, checked by `pnpm typecheck` like AppTypeExports. */
export type ProtectedPaymentTypeExports = [
  core.ActionWindow,
  core.ApplyResult,
  core.BuildSellerRecordOptions,
  core.DeadlineOrder,
  core.LinkProtection,
  core.LinkProtectionCandidate,
  core.LinkProtectionRejection,
  core.LinkProtectionResult,
  core.PendingRefund,
  core.PreparedPayCandidate,
  core.ProtectEvent,
  core.ProtectRejection,
  core.ProtectedAction,
  core.ProtectedLinkInput,
  core.ProtectedLinkProtectionState,
  core.ProtectedLinkTone,
  core.ProtectedLinkView,
  core.ProtectedOrder,
  core.ProtectedOrderRepository,
  core.ProtectedOrderState,
  core.ProtectedOrderStatusInput,
  core.ProtectedPaymentPort,
  core.ProtectedPreparedTx,
  core.ProtectedPreparedTxRepository,
  core.ProtectionBounds,
  core.RefundableOrder,
  core.SellerRecord,
  core.SellerRecordCount,
  core.SellerRecordEventInput,
  core.SellerRecordGap,
  core.SellerRecordOrderInput,
  core.SellerRecordSource,
];

/** The modules index.ts must export once, under `// Protected payments`. */
const PROTECTED_PAYMENT_MODULES = [
  "./domain/protected-order",
  "./domain/protect-event",
  "./domain/order-id",
  "./domain/link-protection",
  "./domain/protected-refund",
  "./domain/seller-record",
  "./domain/protected-deadlines",
  "./domain/protected-link-status",
  "./ports/protected-payment-fake",
];

const indexSource = readFileSync(
  fileURLToPath(new URL("../src/index.ts", import.meta.url)),
  "utf8",
);

/** The `export * from` paths in the block that starts at `heading`, up to the next blank line. */
function exportedFromBlock(source: string, heading: string): string[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((line) => line.startsWith(heading));
  if (at < 0) return [];
  const end = lines.findIndex((line, i) => i > at && line.trim() === "");
  return lines
    .slice(at, end < 0 ? undefined : end)
    .flatMap((line) =>
      [...line.matchAll(/^export \* from "([^"]+)";/g)].map((m) => m[1] ?? ""),
    );
}

describe("@checkout/core public exports", () => {
  it.each(APP_RUNTIME_EXPORTS)("exports %s", (name) => {
    expect(core).toHaveProperty(name);
    expect((core as Record<string, unknown>)[name]).toBeDefined();
  });

  it("exports nothing whose name starts with _ (a test-only or internal helper)", () => {
    expect(Object.keys(core).filter((name) => name.startsWith("_"))).toEqual([]);
  });

  it.each(PROTECTED_PAYMENT_EXPORTS)(
    "exports the protected-payment name %s",
    (name) => {
      expect(core).toHaveProperty(name);
      expect((core as Record<string, unknown>)[name]).toBeDefined();
    },
  );

  for (const name of PENDING_PROTECTED_PAYMENT_EXPORTS) {
    it.todo(`exports ${name} (lands with its protected-payment module)`);
  }

  it("exports each protected-payment module once, all under // Protected payments", () => {
    expect(exportedFromBlock(indexSource, "// Protected payments")).toEqual(
      PROTECTED_PAYMENT_MODULES,
    );
    for (const path of PROTECTED_PAYMENT_MODULES) {
      const times = indexSource.split(`from "${path}";`).length - 1;
      expect(times, path).toBe(1);
    }
  });
});
