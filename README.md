# HyperLLM — Launch Kit

A production-shaped launch bundle for **HyperLLM**, an AI development platform:

| Piece | What | Where it runs |
|---|---|---|
| **10-section landing site** | `frontend/index.html` + `styles.css` + `app.js` | GitHub Pages (static) |
| **10-slide pitch deck** | `frontend/deck.html` | GitHub Pages (static) |
| **Stripe backend** | `backend/server.js` — Checkout Session + webhook listener | Railway / Replit / Fly (needs a server) |

> **Why the split?** GitHub Pages serves static files only — it cannot run a server, so it cannot host Stripe **webhooks** or create Checkout Sessions (which need your *secret* key). Those run in `backend/` on a real host. The static site calls the backend over HTTPS.

---

## 1. Frontend — GitHub Pages

The site is plain HTML/CSS/JS with relative paths, so it works under a subpath
(e.g. `https://USER.github.io/hyperllm-launch/frontend/`).

**Deploy:** pushing to `main` triggers `.github/workflows/deploy-pages.yml`,
which publishes the `frontend/` folder to GitHub Pages. Enable it once under
**Settings → Pages → Source: GitHub Actions**.

After the backend is live, edit **`frontend/config.js`**:

```js
window.HYPERLLM_CONFIG = {
  apiBase: 'https://your-backend.up.railway.app', // no trailing slash
  publishableKey: 'pk_test_...',
};
```

## 2. Backend — Stripe (test mode)

```bash
cd backend
cp .env.example .env      # fill in your Stripe TEST keys + price IDs
npm install
npm start                 # → http://localhost:4242
```

Set these env vars (locally in `.env`, or on your host):

| Var | What |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (from `stripe listen` or the Dashboard) |
| `STRIPE_PRICE_PRO` | recurring test Price for the $29 plan |
| `STRIPE_PRICE_TEAM` | recurring test Price for the $99 plan |
| `FRONTEND_URL` | your Pages URL (for CORS + success/cancel redirects) |

### Create test products/prices (once)

```bash
stripe products create --name "HyperLLM Pro"
stripe prices create --product prod_xxx --unit-amount 2900 --currency usd --recurring interval=month
stripe products create --name "HyperLLM Team"
stripe prices create --product prod_yyy --unit-amount 9900 --currency usd --recurring interval=month
```

### Test webhooks locally

```bash
stripe listen --forward-to localhost:4242/api/webhook
# copy the whsec_... it prints into STRIPE_WEBHOOK_SECRET, then:
stripe trigger checkout.session.completed
```

## 3. End-to-end test

1. Backend running + `config.js` pointing at it.
2. Open the site, go to **Pricing**, click **Subscribe**.
3. Pay with test card **`4242 4242 4242 4242`**, any future expiry, any CVC.
4. You land on `success.html`; the backend logs `checkout.session.completed`.

---

## Handled webhook events

`checkout.session.completed` · `customer.subscription.created` ·
`customer.subscription.updated` · `customer.subscription.deleted` ·
`invoice.payment_failed`

Each has a `TODO` in `backend/server.js` where you plug in provisioning,
entitlements, and emails.
