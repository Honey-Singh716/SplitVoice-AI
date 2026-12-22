"""Billing service: plans, subscriptions, payment state machine, providers.

Provider abstraction: PaymentProvider protocol; MockProvider for dev/test,
PaytmProvider stub ready for real credentials (signature verification per
Paytm docs must be implemented with real merchant keys — never faked).
"""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.billing import (
    AudioUsageRecord,
    Invoice,
    OutboxEvent,
    PaymentOrder,
    PaymentTransaction,
    SubscriptionPlan,
    UserSubscription,
    WebhookEvent,
)
from app.models.user import User

# ---------------------------------------------------------------- plans ----

DEFAULT_PLANS = [
    dict(code="free", name="Free", monthly_price_inr=0, yearly_price_inr=0,
         monthly_audio_minutes=30, yearly_audio_minutes=360,
         features={"separation": ["speech", "music"], "export": ["wav"]}),
    dict(code="pro", name="Pro", monthly_price_inr=299, yearly_price_inr=2990,
         monthly_audio_minutes=300, yearly_audio_minutes=3600,
         features={"separation": ["speech", "music"], "export": ["wav"]}),
    dict(code="studio", name="Studio", monthly_price_inr=799, yearly_price_inr=7990,
         monthly_audio_minutes=1200, yearly_audio_minutes=14400,
         features={"separation": ["speech", "music"], "export": ["wav"]}),
]


def ensure_plans(db: Session) -> None:
    for p in DEFAULT_PLANS:
        if not db.scalar(select(SubscriptionPlan).where(SubscriptionPlan.code == p["code"])):
            db.add(SubscriptionPlan(**p))
    db.commit()


def get_plan(db: Session, code: str) -> SubscriptionPlan | None:
    return db.scalar(select(SubscriptionPlan).where(SubscriptionPlan.code == code, SubscriptionPlan.active))


# ------------------------------------------------------- state machine ----

# allowed transitions; SUCCESS/REFUNDED are terminal for payment capture
_ORDER_TRANSITIONS = {
    "created": {"initiated", "cancelled", "expired"},
    "initiated": {"pending_verification", "success", "failed", "cancelled", "expired"},
    "pending_verification": {"success", "failed", "cancelled", "expired"},
    "success": {"refund_pending", "refunded"},
    "failed": set(),
    "cancelled": set(),
    "expired": set(),
    "refund_pending": {"refunded", "success"},
    "refunded": set(),
}


def transition_order(order: PaymentOrder, new_status: str) -> None:
    allowed = _ORDER_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise ValueError(f"Invalid order transition {order.status} -> {new_status}")
    order.status = new_status


# ------------------------------------------------------------- providers --

class PaymentProvider:
    """Provider interface. Real Paytm impl must verify checksums server-side."""
    name = "base"

    def create_order(self, order: PaymentOrder) -> dict:
        raise NotImplementedError

    def verify_payment(self, order: PaymentOrder, payload: dict) -> dict:
        """Return {verified: bool, txn_id, reason}."""
        raise NotImplementedError

    def fetch_status(self, order: PaymentOrder) -> dict:
        raise NotImplementedError


class MockProvider(PaymentProvider):
    """Dev/test provider. Deterministic, clearly labelled SIMULATED."""
    name = "mock"

    def create_order(self, order: PaymentOrder) -> dict:
        order.provider_order_id = f"mock_{order.order_id}"
        # Simulated checkout: frontend posts outcome to /verify
        return {"checkout_url": f"/billing/mock-checkout/{order.order_id}", "simulated": True}

    def verify_payment(self, order: PaymentOrder, payload: dict) -> dict:
        outcome = payload.get("outcome", "success")
        txn_id = f"mocktxn_{order.order_id}_{secrets.token_hex(4)}"
        ok = outcome == "success"
        return {"verified": ok, "txn_id": txn_id if ok else None,
                "reason": None if ok else outcome}

    def fetch_status(self, order: PaymentOrder) -> dict:
        return {"status": "unknown", "simulated": True}


class PaytmProvider(PaymentProvider):
    """Real Paytm Payment Gateway integration.

    Uses Paytm's Initiate Transaction API and Transaction Status API v3.
    Requires `paytmchecksum` package and merchant credentials in `.env`:
      PAYMENT_PROVIDER=paytm
      PAYTM_MID=...
      PAYTM_MERCHANT_KEY=...
      PAYTM_WEBSITE=WEBSTAGING   # or DEFAULT in production
      PAYTM_INDUSTRY=Retail
      PAYTM_CALLBACK_URL=...
    """
    name = "paytm"

    def __init__(self) -> None:
        settings = get_settings()
        self.mid = getattr(settings, "paytm_mid", "") or ""
        self.key = getattr(settings, "paytm_merchant_key", "") or ""
        self.website = getattr(settings, "paytm_website", "") or "WEBSTAGING"
        self.industry = getattr(settings, "paytm_industry", "") or "Retail"
        self.callback = getattr(settings, "paytm_callback_url", "") or ""

    def _ready(self) -> bool:
        return bool(self.mid and self.key)

    @property
    def _base_url(self) -> str:
        if self.website.upper() == "DEFAULT" or get_settings().is_production:
            return "https://securegw.paytm.in"
        return "https://securegw-stage.paytm.in"

    @staticmethod
    def _checksum_module():
        try:
            import paytmchecksum  # type: ignore[import-not-found]
            return paytmchecksum
        except ImportError as e:
            raise RuntimeError(
                "paytmchecksum is not installed. Run: pip install paytmchecksum"
            ) from e

    def create_order(self, order: PaymentOrder) -> dict:
        if not self._ready():
            raise RuntimeError("Paytm credentials not configured in backend/.env")
        import httpx

        checksum = self._checksum_module()
        amount_str = f"{Decimal(str(order.amount_inr)):.2f}"
        body = {
            "requestType": "Payment",
            "mid": self.mid,
            "websiteName": self.website,
            "orderId": order.order_id,
            "callbackUrl": self.callback,
            "txnAmount": {"value": amount_str, "currency": order.currency or "INR"},
            "userInfo": {"custId": str(order.user_id)},
        }
        signature = checksum.generateSignature(json.dumps(body), self.key)
        payload = {"body": body, "head": {"signature": signature}}
        url = (
            f"{self._base_url}/theia/api/v1/initiateTransaction"
            f"?mid={self.mid}&orderId={order.order_id}"
        )
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()

        resp_body = data.get("body", {})
        result_info = resp_body.get("resultInfo", {})
        if result_info.get("resultStatus") != "S":
            raise RuntimeError(
                f"Paytm initiateTransaction failed: {result_info.get('resultMsg', 'unknown error')}"
            )
        txn_token = resp_body.get("txnToken", "")
        order.provider_order_id = order.order_id
        checkout_url = (
            f"{self._base_url}/theia/api/v1/showPaymentPage"
            f"?mid={self.mid}&orderId={order.order_id}&txnToken={txn_token}"
        )
        return {
            "checkout_url": checkout_url,
            "txn_token": txn_token,
            "mid": self.mid,
            "order_id": order.order_id,
            "amount": amount_str,
            "simulated": False,
        }

    def fetch_status(self, order: PaymentOrder) -> dict:
        if not self._ready():
            return {"status": "unavailable", "verified": False}
        import httpx

        checksum = self._checksum_module()
        body = {"mid": self.mid, "orderId": order.order_id}
        signature = checksum.generateSignature(json.dumps(body), self.key)
        payload = {"body": body, "head": {"signature": signature}}
        url = f"{self._base_url}/v3/order/status"
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            return resp.json().get("body", {})

    def verify_payment(self, order: PaymentOrder, payload: dict) -> dict:
        if not self._ready():
            return {"verified": False, "reason": "provider_not_configured"}

        # Optional callback checksum verification when CHECKSUMHASH is present
        checksum_hash = payload.get("CHECKSUMHASH")
        if checksum_hash:
            checksum = self._checksum_module()
            params = {k: v for k, v in payload.items() if k != "CHECKSUMHASH"}
            if not checksum.verifySignature(params, self.key, checksum_hash):
                return {"verified": False, "reason": "invalid_checksum"}

        # Always confirm server-to-server with Paytm's /v3/order/status API
        status_body = self.fetch_status(order)
        result_status = status_body.get("resultInfo", {}).get("resultStatus")
        txn_id = status_body.get("txnId")
        paid_amount = Decimal(str(status_body.get("txnAmount", "0")))
        expected_amount = Decimal(str(order.amount_inr))

        if result_status == "TXN_SUCCESS" and paid_amount == expected_amount and txn_id:
            return {"verified": True, "txn_id": txn_id, "reason": None}
        return {
            "verified": False,
            "txn_id": txn_id,
            "reason": status_body.get("resultInfo", {}).get("resultMsg") or result_status or "verification_failed",
        }


def get_provider(name: str | None = None) -> PaymentProvider:
    name = name or getattr(get_settings(), "payment_provider", "mock") or "mock"
    if name == "paytm":
        return PaytmProvider()
    return MockProvider()


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


# ------------------------------------------------------------ subscriptions

def current_subscription(db: Session, user_id: str) -> UserSubscription | None:
    return db.scalar(
        select(UserSubscription)
        .where(UserSubscription.user_id == user_id)
        .order_by(UserSubscription.created_at.desc())
        .limit(1)
    )


def effective_plan(db: Session, user_id: str) -> SubscriptionPlan:
    """Free plan unless an active paid subscription exists."""
    sub = current_subscription(db, user_id)
    now = datetime.now(UTC)
    if sub and sub.status == "active" and (sub.current_period_end is None or _as_utc(sub.current_period_end) > now):
        plan = db.get(SubscriptionPlan, sub.plan_id)
        if plan:
            return plan
    free_plan = get_plan(db, "free")
    if free_plan:
        return free_plan
    ensure_plans(db)
    return get_plan(db, "free") or SubscriptionPlan(**DEFAULT_PLANS[0])


# ------------------------------------------------------------- checkout ----

def create_checkout(
    db: Session, user: User, plan_code: str, billing_period: str,
    idempotency_key: str | None,
) -> PaymentOrder:
    if billing_period not in ("monthly", "yearly"):
        raise ValueError("billing_period must be monthly or yearly")
    plan = get_plan(db, plan_code)
    if not plan:
        raise ValueError("Unknown or inactive plan")

    # idempotent replay: same key + same user returns original order
    if idempotency_key:
        existing = db.scalar(
            select(PaymentOrder).where(
                PaymentOrder.user_id == user.id,
                PaymentOrder.idempotency_key == idempotency_key,
            )
        )
        if existing:
            if existing.plan_id != plan.id or existing.billing_period != billing_period:
                raise ValueError("Idempotency key reused with different parameters")
            return existing

    amount = Decimal(str(plan.monthly_price_inr if billing_period == "monthly" else plan.yearly_price_inr))
    if amount <= 0:
        raise ValueError("Free plan does not require checkout")

    # one active subscription at a time
    sub = current_subscription(db, user.id)
    if sub and sub.status in ("active", "pending"):
        raise ValueError("An active subscription already exists; cancel it first")

    order = PaymentOrder(
        user_id=user.id, plan_id=plan.id, provider=getattr(get_settings(), "payment_provider", "mock") or "mock",
        order_id=f"vs_{secrets.token_hex(12)}", amount_inr=float(amount),
        billing_period=billing_period, idempotency_key=idempotency_key,
        status="created",
    )
    db.add(order)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        if idempotency_key:
            existing = db.scalar(
                select(PaymentOrder).where(
                    PaymentOrder.user_id == user.id,
                    PaymentOrder.idempotency_key == idempotency_key,
                )
            )
            if existing:
                if existing.plan_id != plan.id or existing.billing_period != billing_period:
                    raise ValueError("Idempotency key reused with different parameters")
                return existing
        raise

    sub = UserSubscription(
        user_id=user.id, plan_id=plan.id, status="pending",
        billing_period=billing_period, provider=order.provider,
    )
    db.add(sub)
    db.flush()
    order.subscription_id = sub.id

    provider = get_provider(order.provider)
    info = provider.create_order(order)
    order.checkout_url = info.get("checkout_url")
    transition_order(order, "initiated")
    db.commit()
    db.refresh(order)
    return order


def _apply_success(db: Session, order: PaymentOrder, txn_id: str, payload: dict) -> Invoice:
    """Atomic: transaction row + subscription activation + invoice + outbox.
    Caller must hold order row lock and have verified provider status."""
    if order.status == "success":
        inv = db.scalar(select(Invoice).where(Invoice.order_id == order.id))
        if inv:
            return inv
        raise RuntimeError("Order marked success without invoice")

    transition_order(order, "success")
    order.provider_payment_id = txn_id

    txn = PaymentTransaction(
        order_id=order.id, user_id=order.user_id, provider=order.provider,
        provider_txn_id=txn_id, amount_inr=float(order.amount_inr),
        currency=order.currency, status="success", kind="payment", raw=payload,
    )
    db.add(txn)
    db.flush()

    plan = db.get(SubscriptionPlan, order.plan_id)
    now = datetime.now(UTC)
    period_months = 12 if order.billing_period == "yearly" else 1
    sub = db.get(UserSubscription, order.subscription_id) if order.subscription_id else None
    if sub is None:
        sub = UserSubscription(user_id=order.user_id, plan_id=order.plan_id,
                               billing_period=order.billing_period, provider=order.provider)
        db.add(sub)
        db.flush()
        order.subscription_id = sub.id

    # extend from current period end if renewing, else from now
    base = _as_utc(sub.current_period_end) if sub.current_period_end and _as_utc(sub.current_period_end) > now else now
    sub.status = "active"
    sub.current_period_start = now
    sub.current_period_end = base + timedelta(days=30 * period_months)
    sub.cancel_at_period_end = False
    sub.version += 1

    inv = Invoice(
        user_id=order.user_id, order_id=order.id, transaction_id=txn.id,
        invoice_number=f"INV-{order.order_id[-10:].upper()}",
        plan_name=plan.name if plan else "Plan", amount_inr=float(order.amount_inr),
        currency=order.currency, status="paid",
    )
    db.add(inv)
    db.add(OutboxEvent(event_type="subscription.activated", aggregate_id=sub.id,
                       payload={"user_id": order.user_id, "plan": plan.code if plan else None}))
    db.commit()
    return inv


def verify_checkout(db: Session, user: User, order_id: str, payload: dict) -> dict:
    """Frontend return / explicit verify. Only provider-verified success counts."""
    order = db.scalar(
        select(PaymentOrder).where(PaymentOrder.order_id == order_id, PaymentOrder.user_id == user.id)
        .with_for_update()
    )
    if not order:
        raise LookupError("Order not found")
    if order.status == "success":
        return {"status": "success", "already_processed": True}
    if order.status in ("failed", "cancelled", "expired", "refunded"):
        return {"status": order.status}

    provider = get_provider(order.provider)
    res = provider.verify_payment(order, payload)
    if not res.get("verified"):
        if order.status in ("created", "initiated", "pending_verification"):
            transition_order(order, "failed")
            order.failure_reason = res.get("reason")
            if order.subscription_id:
                sub = db.get(UserSubscription, order.subscription_id)
                if sub and sub.status == "pending":
                    sub.status = "payment_failed"
            db.add(OutboxEvent(event_type="payment.failed", aggregate_id=order.id,
                               payload={"reason": res.get("reason")}))
            db.commit()
        return {"status": order.status, "reason": res.get("reason")}

    inv = _apply_success(db, order, res["txn_id"], payload)
    return {"status": "success", "invoice_id": inv.id}


def handle_webhook(db: Session, provider_name: str, payload: dict) -> dict:
    """Record event idempotently, then apply verified status transitions."""
    event_id = payload.get("event_id") or payload.get("txn_id") or hashlib.sha256(
        json.dumps(payload, sort_keys=True).encode()
    ).hexdigest()[:32]
    evt = WebhookEvent(provider=provider_name, event_id=str(event_id),
                       event_type=payload.get("event_type"), payload=payload,
                       signature_valid=bool(payload.get("_signature_valid", False)))
    try:
        db.add(evt)
        db.flush()
    except Exception:
        db.rollback()
        return {"ok": True, "duplicate": True}

    order_id = payload.get("order_id")
    if order_id:
        order = db.scalar(select(PaymentOrder).where(PaymentOrder.order_id == order_id).with_for_update())
        if order and payload.get("status") == "success" and order.status != "success":
            if provider_name == "mock":
                txn_id = payload.get("txn_id") or f"wh_{event_id}"
                _apply_success(db, order, txn_id, payload)
            elif provider_name == "paytm":
                res = get_provider("paytm").verify_payment(order, payload)
                if res.get("verified") and res.get("txn_id"):
                    _apply_success(db, order, res["txn_id"], payload)
            elif payload.get("_signature_valid"):
                txn_id = payload.get("txn_id") or f"wh_{event_id}"
                _apply_success(db, order, txn_id, payload)
    evt.processed = True
    db.commit()
    return {"ok": True}


# ------------------------------------------------------------- usage quota --

def period_bounds(sub: UserSubscription | None) -> tuple[datetime, datetime]:
    now = datetime.now(UTC)
    if sub and sub.status == "active" and sub.current_period_start:
        start = _as_utc(sub.current_period_start)
        end = _as_utc(sub.current_period_end) if sub.current_period_end else (start + timedelta(days=30))
        if start <= now <= end:
            return start, end
    # free plan: monthly window anchored to day 1 of current month (UTC)
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    end = (start + timedelta(days=32)).replace(day=1)
    return start, end


def allowance_seconds(db: Session, user_id: str) -> tuple[float, float]:
    """Return (used_seconds_in_period, allowed_seconds)."""
    plan = effective_plan(db, user_id)
    sub = current_subscription(db, user_id)
    start, end = period_bounds(sub)
    used = db.scalar(
        select(func.coalesce(func.sum(AudioUsageRecord.seconds_final), 0))
        .where(AudioUsageRecord.user_id == user_id,
               AudioUsageRecord.status == "finalized",
               AudioUsageRecord.created_at >= start,
               AudioUsageRecord.created_at < end)
    ) or 0
    reserved = db.scalar(
        select(func.coalesce(func.sum(AudioUsageRecord.seconds_reserved), 0))
        .where(AudioUsageRecord.user_id == user_id,
               AudioUsageRecord.status == "reserved",
               AudioUsageRecord.created_at >= start,
               AudioUsageRecord.created_at < end)
    ) or 0
    # yearly plans get yearly minutes spread check: use plan minutes for the period
    minutes = plan.monthly_audio_minutes if (not sub or sub.billing_period == "monthly") else plan.yearly_audio_minutes // 12
    # simpler: yearly total allowance over the year — enforce monthly-equivalent
    return float(used + reserved), minutes * 60.0


def reserve_usage(db: Session, user_id: str, job_id: str, seconds: float) -> AudioUsageRecord:
    """Lock-free check + insert; unique(job_id) prevents double counting."""
    used, allowed = allowance_seconds(db, user_id)
    if used + seconds > allowed:
        from fastapi import HTTPException
        raise HTTPException(status_code=402, detail="Monthly audio allowance exceeded.")
    sub = current_subscription(db, user_id)
    start, _ = period_bounds(sub)
    rec = AudioUsageRecord(user_id=user_id, job_id=job_id,
                           seconds_reserved=seconds, status="reserved",
                           period_start=start)
    db.add(rec)
    db.commit()
    return rec


def finalize_usage(db: Session, job_id: str, actual_seconds: float) -> None:
    rec = db.scalar(select(AudioUsageRecord).where(AudioUsageRecord.job_id == job_id))
    if rec and rec.status == "reserved":
        rec.status = "finalized"
        rec.seconds_final = actual_seconds
        rec.finalized_at = datetime.now(UTC)
        db.commit()


def release_usage(db: Session, job_id: str) -> None:
    rec = db.scalar(select(AudioUsageRecord).where(AudioUsageRecord.job_id == job_id))
    if rec and rec.status == "reserved":
        rec.status = "released"
        db.commit()
