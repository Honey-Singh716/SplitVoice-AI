"""Billing, subscription, checkout, verify, webhook, and usage tests."""


def test_list_plans(client):
    res = client.get("/api/v1/billing/plans")
    assert res.status_code == 200
    body = res.json()
    assert body["provider"] == "mock"
    codes = [p["code"] for p in body["plans"]]
    assert codes == ["free", "pro", "studio"]


def test_current_defaults_to_free(auth_client_factory):
    c = auth_client_factory("bill-user-free")
    res = c.get("/api/v1/billing/current")
    assert res.status_code == 200
    body = res.json()
    assert body["subscription"]["plan"]["code"] == "free"
    assert body["subscription"]["status"] == "free"
    assert body["usage"]["used_minutes"] == 0.0
    assert body["usage"]["allowed_minutes"] == 30.0


def test_checkout_idempotency_and_verify_success(auth_client_factory):
    c = auth_client_factory("bill-user-pro")
    c.get("/api/v1/billing/plans")

    r1 = c.post(
        "/api/v1/billing/checkout",
        json={"plan": "pro", "billing_period": "monthly"},
        headers={"Idempotency-Key": "idem-key-1"},
    )
    assert r1.status_code == 201
    order = r1.json()
    assert order["simulated"] is True
    assert order["status"] == "initiated"

    # Idempotent replay returns same order_id
    r2 = c.post(
        "/api/v1/billing/checkout",
        json={"plan": "pro", "billing_period": "monthly"},
        headers={"Idempotency-Key": "idem-key-1"},
    )
    assert r2.status_code == 201
    assert r2.json()["order_id"] == order["order_id"]

    # Verify success activates subscription and creates invoice
    v = c.post(
        "/api/v1/billing/payments/verify",
        json={"order_id": order["order_id"], "outcome": "success"},
    )
    assert v.status_code == 200
    assert v.json()["status"] == "success"
    assert v.json()["invoice_id"]

    # Repeated verify is idempotent
    v2 = c.post(
        "/api/v1/billing/payments/verify",
        json={"order_id": order["order_id"], "outcome": "success"},
    )
    assert v2.status_code == 200
    assert v2.json()["already_processed"] is True

    # Current subscription is now active Pro
    cur = c.get("/api/v1/billing/current").json()
    assert cur["subscription"]["plan"]["code"] == "pro"
    assert cur["subscription"]["status"] == "active"

    # Invoice and order appear in listings
    invs = c.get("/api/v1/billing/invoices").json()["invoices"]
    assert len(invs) == 1
    assert invs[0]["plan_name"] == "Pro"

    orders = c.get("/api/v1/billing/orders").json()["orders"]
    assert len(orders) == 1
    assert orders[0]["status"] == "success"

    # Cancel active subscription
    cancel = c.post("/api/v1/billing/subscription/cancel", json={"reason": "testing"})
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "cancelled"


def test_webhook_activates_order_and_is_idempotent(client, auth_client_factory):
    c = auth_client_factory("bill-user-wh")
    c.get("/api/v1/billing/plans")

    order_id = c.post(
        "/api/v1/billing/checkout",
        json={"plan": "studio", "billing_period": "yearly"},
    ).json()["order_id"]

    payload = {
        "provider": "mock",
        "event_id": "evt_test_1",
        "order_id": order_id,
        "status": "success",
        "txn_id": "txn_wh_1",
    }
    w1 = client.post("/api/v1/billing/payments/webhook", json=payload)
    assert w1.status_code == 200
    assert w1.json()["ok"] is True

    # Duplicate webhook is ignored
    w2 = client.post("/api/v1/billing/payments/webhook", json=payload)
    assert w2.status_code == 200
    assert w2.json()["duplicate"] is True

    cur = c.get("/api/v1/billing/current").json()
    assert cur["subscription"]["plan"]["code"] == "studio"
    assert cur["subscription"]["status"] == "active"


def test_payment_method_and_usage(auth_client_factory):
    c = auth_client_factory("bill-user-pm")
    pm = c.get("/api/v1/billing/payment-method")
    assert pm.status_code == 200
    assert pm.json()["has_method"] is False
    assert pm.json()["provider"] == "mock"

    usage = c.get("/api/v1/billing/usage")
    assert usage.status_code == 200
    assert usage.json()["allowed_minutes"] == 30.0
