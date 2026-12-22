import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Landmark, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import {
  cancelBillingSubscription,
  createBillingCheckout,
  getBillingCurrent,
  getBillingInvoices,
  getBillingPlans,
  verifyBillingPayment,
  type BillingPlan,
} from "../lib/endpoints";
import { PageHeader } from "../components/AppLayout";
import { Badge, ErrorState, Spinner } from "../components/ui/Feedback";
import Modal from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const PLAN_TAGLINES: Record<string, string> = {
  free: "Try a short recording",
  pro: "For regular creators",
  studio: "For longer sessions",
};

/** Plan & billing page — ported from VoiceSplit-Workspace.html reference
 *  and wired to /api/v1/billing/*. */
export default function BillingPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [annual, setAnnual] = useState(false);
  const [reviewPlan, setReviewPlan] = useState<BillingPlan | null>(null);
  const [reviewKey, setReviewKey] = useState<string>("");
  const [paymentModal, setPaymentModal] = useState(false);

  const openReview = (p: BillingPlan) => {
    setReviewPlan(p);
    setReviewKey(crypto.randomUUID());
  };

  const plansQ = useQuery({ queryKey: ["billing-plans"], queryFn: getBillingPlans });
  const currentQ = useQuery({ queryKey: ["billing-current"], queryFn: getBillingCurrent });
  const invoicesQ = useQuery({ queryKey: ["billing-invoices"], queryFn: getBillingInvoices });

  const period: "monthly" | "yearly" = annual ? "yearly" : "monthly";
  const currentCode = currentQ.data?.subscription.plan.code ?? "free";
  const isActivePaid = currentQ.data?.subscription.status === "active" && currentCode !== "free";
  const isMock = (plansQ.data?.provider ?? "mock") === "mock";

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["billing-current"] });
    qc.invalidateQueries({ queryKey: ["billing-invoices"] });
  };

  const checkoutM = useMutation({
    mutationFn: async (plan: BillingPlan) => {
      const order = await createBillingCheckout(plan.code, period, reviewKey || crypto.randomUUID());
      if (order.simulated) {
        await verifyBillingPayment(order.order_id, "success");
      } else if (order.checkout_url) {
        window.location.href = order.checkout_url;
      }
      return order;
    },
    onSuccess: (order, plan) => {
      if (order.simulated) {
        refresh();
        setReviewPlan(null);
        toast("success", `${plan.name} plan activated (simulated).`);
      }
    },
    onError: (e: Error) => toast("error", e.message),
  });

  const cancelM = useMutation({
    mutationFn: () => cancelBillingSubscription("User cancelled from billing page"),
    onSuccess: () => {
      refresh();
      toast("info", "Subscription cancelled.");
    },
    onError: (e: Error) => toast("error", e.message),
  });

  if (plansQ.isLoading || currentQ.isLoading) return <Spinner />;
  if (plansQ.error) {
    return <ErrorState message={(plansQ.error as Error).message} onRetry={() => plansQ.refetch()} />;
  }

  const plans = plansQ.data?.plans ?? [];
  const invoices = invoicesQ.data?.invoices ?? [];
  const usage = currentQ.data?.usage;

  return (
    <div>
      <PageHeader
        title="Plan & billing"
        subtitle={
          isMock
            ? "Illustrative pricing in INR. Simulated checkout enabled (no live charges)."
            : "Manage your subscription, audio allowance, and invoices."
        }
      />

      {/* Billing period toggle */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">Choose your plan</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`rounded-[10px] border px-4 py-2 text-sm font-medium transition ${
              !annual
                ? "border-[#265244] bg-[#15362e] text-[#71efbc]"
                : "border-[#314042] bg-[#182324] text-mist-300 hover:bg-[#223132]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`rounded-[10px] border px-4 py-2 text-sm font-medium transition ${
              annual
                ? "border-[#265244] bg-[#15362e] text-[#71efbc]"
                : "border-[#314042] bg-[#182324] text-mist-300 hover:bg-[#223132]"
            }`}
          >
            Yearly · 2 months off
          </button>
        </div>
      </div>

      {/* Plans 3-column grid */}
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const isPro = p.code === "pro";
          const isCurrent = p.code === currentCode;
          const price = annual ? p.yearly_price_inr : p.monthly_price_inr;
          const savings = p.monthly_price_inr * 2;
          return (
            <article
              key={p.code}
              className={`flex flex-col gap-3.5 rounded-[17px] border p-6 ${
                isPro
                  ? "border-[#428f76] bg-gradient-to-br from-[#14342d] to-[#101a19]"
                  : "border-[#253133] bg-[#111a1b]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-semibold tracking-tight">{p.name}</h3>
                {isCurrent && <Badge tone="green">Current</Badge>}
              </div>
              <small className="text-sm text-mist-400">
                {PLAN_TAGLINES[p.code] ?? "Audio separation plan"}
              </small>
              <div>
                <b className="text-[29px] font-semibold tracking-tight">{rupees(price)}</b>{" "}
                <small className="text-sm text-mist-400">/ {annual ? "year" : "month"}</small>
              </div>
              <small className="text-xs text-mist-400">
                {annual && p.monthly_price_inr > 0
                  ? `Save ${rupees(savings)} per year`
                  : "Monthly audio allowance"}
              </small>
              <p className="text-sm leading-8 text-mist-300">
                ✓ {p.monthly_audio_minutes} minutes / month
                <br />✓ Speech &amp; music
                <br />✓ WAV export
              </p>
              <button
                type="button"
                disabled={isCurrent || p.code === "free" || checkoutM.isPending}
                onClick={() => openReview(p)}
                className={`mt-auto w-full ${isPro ? "btn-primary" : "btn-secondary"}`}
              >
                {isCurrent
                  ? `Selected · ${p.name}`
                  : p.code === "free"
                    ? "Free plan"
                    : `Review ${p.name}`}
              </button>
            </article>
          );
        })}
      </div>

      {/* Allowance + cancel active subscription */}
      {usage && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-semibold">
              Current allowance: {usage.used_minutes} / {usage.allowed_minutes} min
            </p>
            <p className="mt-1 text-xs text-mist-400">
              Active plan: {currentQ.data?.subscription.plan.name} ({currentQ.data?.subscription.status})
            </p>
          </div>
          {isActivePaid && (
            <button
              type="button"
              onClick={() => cancelM.mutate()}
              disabled={cancelM.isPending}
              className="btn-danger text-sm"
            >
              {cancelM.isPending ? "Cancelling…" : "Cancel subscription"}
            </button>
          )}
        </div>
      )}

      {/* Payment method + Invoices */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <article className="rounded-[17px] border border-[#253133] bg-[#111a1b] p-6">
          <h3 className="text-lg font-semibold">Payment method</h3>
          <p className="mt-1 text-sm text-mist-400">No method added</p>
          <button
            type="button"
            onClick={() => setPaymentModal(true)}
            className="btn-secondary mt-4 text-sm"
          >
            Payment options →
          </button>
        </article>

        <article className="rounded-[17px] border border-[#253133] bg-[#111a1b] p-6">
          <h3 className="text-lg font-semibold">Invoices</h3>
          {invoices.length === 0 ? (
            <p className="mt-1 text-sm text-mist-400">
              No invoices yet. Receipts appear here after a successful payment.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-ink-800">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{inv.invoice_number}</p>
                    <p className="text-xs text-mist-400">
                      {inv.plan_name} · {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{rupees(inv.amount_inr)}</p>
                    <Badge tone="green">{inv.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Review & checkout modal */}
      <Modal
        open={reviewPlan !== null}
        onClose={() => setReviewPlan(null)}
        title="Review plan"
      >
        {reviewPlan && (
          <div className="space-y-4">
            <p className="text-sm text-mist-300">
              {reviewPlan.name} · {reviewPlan.monthly_audio_minutes} minutes per month
            </p>
            <div className="flex items-center justify-between border-t border-ink-800 pt-4 text-sm">
              <span>{annual ? "Yearly" : "Monthly"} subtotal</span>
              <b className="text-lg">
                {rupees(annual ? reviewPlan.yearly_price_inr : reviewPlan.monthly_price_inr)}
              </b>
            </div>
            <p className="text-xs text-mist-400">
              {isMock
                ? "Simulated checkout mode: this activates the plan in your local session with no real charge."
                : "Confirm to proceed to checkout."}
            </p>
            <button
              type="button"
              disabled={checkoutM.isPending}
              onClick={() => checkoutM.mutate(reviewPlan)}
              className="btn-primary w-full"
            >
              {checkoutM.isPending ? "Processing…" : `Activate ${reviewPlan.name}`}
            </button>
          </div>
        )}
      </Modal>

      {/* Payment options modal */}
      <Modal
        open={paymentModal}
        onClose={() => setPaymentModal(false)}
        title="Payment options"
      >
        <div className="space-y-4">
          <p className="text-sm text-mist-300">
            {isMock
              ? "Simulated mode is active. When Paytm credentials are added to backend/.env, checkout supports these payment methods:"
              : "All transactions are processed securely on Paytm’s hosted checkout using these supported methods:"}
          </p>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              { icon: Smartphone, title: "UPI", desc: "GPay, PhonePe, Paytm UPI & QR" },
              { icon: CreditCard, title: "Cards", desc: "Visa, Mastercard & RuPay" },
              { icon: Landmark, title: "NetBanking", desc: "All major Indian banks" },
              { icon: Wallet, title: "Paytm Wallet", desc: "Instant wallet checkout" },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-xl border border-ink-700 bg-[#142021] p-3"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-500/15 text-accent-300">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-mist-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#265244] bg-[#102620] p-3 text-xs text-mist-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden />
            <p>
              VoiceSplit never stores your card number, CVV, or UPI PIN. Every checkout uses an{" "}
              <span className="font-medium text-accent-300">Idempotency-Key</span> to prevent double
              charges.
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Badge tone={isMock ? "amber" : "green"}>
              Provider: {isMock ? "Simulated (dev)" : (plansQ.data?.provider ?? "paytm").toUpperCase()}
            </Badge>
            <button
              type="button"
              onClick={() => setPaymentModal(false)}
              className="btn-secondary text-sm"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
