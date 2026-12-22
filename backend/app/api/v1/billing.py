"""Billing API: plans, subscription, checkout, payments, invoices, usage."""
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.billing import Invoice, PaymentOrder, SubscriptionPlan, UserSubscription
from app.models.user import User
from app.services import billing

router = APIRouter(prefix="/billing", tags=["billing"])


def _current_user_dep(user=Depends(get_current_user)) -> User:
    return user


class CheckoutRequest(BaseModel):
    plan: str = Field(min_length=1, max_length=32)
    billing_period: str = Field(default="monthly", pattern="^(monthly|yearly)$")


class VerifyRequest(BaseModel):
    order_id: str
    outcome: str | None = None  # mock provider only: success|failed|cancelled


class CancelRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=300)


def _plan_out(p: SubscriptionPlan) -> dict:
    return {
        "code": p.code, "name": p.name,
        "monthly_price_inr": float(p.monthly_price_inr),
        "yearly_price_inr": float(p.yearly_price_inr),
        "monthly_audio_minutes": p.monthly_audio_minutes,
        "yearly_audio_minutes": p.yearly_audio_minutes,
        "features": p.features,
    }


def _sub_out(db: Session, sub: UserSubscription | None, plan: SubscriptionPlan) -> dict:
    return {
        "plan": _plan_out(plan),
        "status": sub.status if sub else "free",
        "billing_period": sub.billing_period if sub else "monthly",
        "started_at": sub.started_at.isoformat() if sub and sub.started_at else None,
        "current_period_end": sub.current_period_end.isoformat() if sub and sub.current_period_end else None,
        "cancel_at_period_end": bool(sub.cancel_at_period_end) if sub else False,
    }


@router.get("/plans")
def list_plans(db: Session = Depends(get_db)):
    billing.ensure_plans(db)
    plans = db.scalars(select(SubscriptionPlan).where(SubscriptionPlan.active).order_by(SubscriptionPlan.monthly_price_inr)).all()
    return {"plans": [_plan_out(p) for p in plans], "provider": get_settings().payment_provider}


@router.get("/current")
def current(db: Session = Depends(get_db), user: User = Depends(_current_user_dep)):
    billing.ensure_plans(db)
    sub = billing.current_subscription(db, user.id)
    plan = billing.effective_plan(db, user.id)
    used, allowed = billing.allowance_seconds(db, user.id)
    return {"subscription": _sub_out(db, sub, plan),
            "usage": {"used_seconds": used, "allowed_seconds": allowed,
                      "used_minutes": round(used / 60, 1), "allowed_minutes": round(allowed / 60, 1)}}


@router.post("/checkout", status_code=201)
def checkout(body: CheckoutRequest, db: Session = Depends(get_db),
             user: User = Depends(_current_user_dep),
             idempotency_key: str | None = Header(default=None, alias="Idempotency-Key")):
    try:
        order = billing.create_checkout(db, user, body.plan, body.billing_period, idempotency_key)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e)) from e
    return {"order_id": order.order_id, "status": order.status,
            "amount_inr": float(order.amount_inr), "currency": order.currency,
            "billing_period": order.billing_period, "checkout_url": order.checkout_url,
            "simulated": order.provider == "mock"}


@router.post("/payments/verify")
def verify(body: VerifyRequest, db: Session = Depends(get_db), user: User = Depends(_current_user_dep)):
    try:
        return billing.verify_checkout(db, user, body.order_id, {"outcome": body.outcome})
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e


@router.post("/payments/webhook")
async def webhook(request: Request, db: Session = Depends(get_db)):
    payload = await request.json()
    provider = payload.get("provider", "mock")
    # mock provider: mark signature valid only in non-production
    if provider == "mock" and not get_settings().is_production:
        payload["_signature_valid"] = True
    return billing.handle_webhook(db, provider, payload)


@router.post("/payments/callback")
async def paytm_callback(request: Request, db: Session = Depends(get_db)):
    """Handle Paytm hosted-checkout form POST redirect."""
    form = await request.form()
    payload = dict(form)
    order_id = payload.get("ORDERID") or payload.get("order_id")
    if not order_id:
        raise HTTPException(status_code=400, detail="Missing ORDERID in Paytm callback")
    order = db.scalar(select(PaymentOrder).where(PaymentOrder.order_id == order_id))
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    user = db.get(User, order.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return billing.verify_checkout(db, user, order_id, payload)


@router.post("/payments/{order_id}/cancel")
def cancel_order(order_id: str, db: Session = Depends(get_db), user: User = Depends(_current_user_dep)):
    order = db.scalar(select(PaymentOrder).where(PaymentOrder.order_id == order_id, PaymentOrder.user_id == user.id))
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.status in ("success", "refunded"):
        raise HTTPException(status_code=409, detail="Cannot cancel a completed payment")
    if order.status in ("created", "initiated", "pending_verification"):
        billing.transition_order(order, "cancelled")
        if order.subscription_id:
            sub = db.get(UserSubscription, order.subscription_id)
            if sub and sub.status == "pending":
                sub.status = "cancelled"
        db.commit()
    return {"status": order.status}


@router.get("/invoices")
def invoices(db: Session = Depends(get_db), user: User = Depends(_current_user_dep)):
    rows = db.scalars(select(Invoice).where(Invoice.user_id == user.id).order_by(Invoice.issued_at.desc())).all()
    return {"invoices": [{
        "id": i.id, "invoice_number": i.invoice_number, "plan_name": i.plan_name,
        "amount_inr": float(i.amount_inr), "currency": i.currency,
        "status": i.status, "issued_at": i.issued_at.isoformat() if i.issued_at else None,
    } for i in rows]}


@router.get("/orders")
def orders(db: Session = Depends(get_db), user: User = Depends(_current_user_dep),
           limit: int = Query(default=20, le=100)):
    rows = db.scalars(select(PaymentOrder).where(PaymentOrder.user_id == user.id)
                      .order_by(PaymentOrder.created_at.desc()).limit(limit)).all()
    return {"orders": [{
        "order_id": o.order_id, "status": o.status, "amount_inr": float(o.amount_inr),
        "billing_period": o.billing_period, "provider": o.provider,
        "simulated": o.provider == "mock",
        "created_at": o.created_at.isoformat() if o.created_at else None,
    } for o in rows]}


@router.get("/payment-method")
def payment_method(user: User = Depends(_current_user_dep)):
    # Paytm does not expose stored payment methods via API — report honestly.
    return {"provider": get_settings().payment_provider, "has_method": False,
            "message": "No payment method stored. Paytm does not expose saved instruments."}


@router.post("/subscription/cancel")
def cancel_subscription(db: Session = Depends(get_db), user: User = Depends(_current_user_dep),
                       body: CancelRequest | None = None):
    sub = billing.current_subscription(db, user.id)
    if not sub or sub.status != "active":
        raise HTTPException(status_code=404, detail="No active subscription")
    # No auto-renewal exists (manual renewal model) — cancel ends at period end.
    sub.cancel_at_period_end = True
    sub.status = "cancelled"
    from app.models.billing import OutboxEvent
    db.add(OutboxEvent(
        event_type="subscription.cancelled", aggregate_id=sub.id,
        payload={"user_id": user.id, "reason": (body.reason if body else None)}))
    db.commit()
    return {"status": sub.status, "current_period_end": sub.current_period_end.isoformat() if sub.current_period_end else None}


@router.get("/usage")
def usage(db: Session = Depends(get_db), user: User = Depends(_current_user_dep)):
    used, allowed = billing.allowance_seconds(db, user.id)
    sub = billing.current_subscription(db, user.id)
    start, end = billing.period_bounds(sub)
    return {"used_seconds": used, "allowed_seconds": allowed,
            "used_minutes": round(used / 60, 1), "allowed_minutes": round(allowed / 60, 1),
            "period_start": start.isoformat(), "period_end": end.isoformat()}
