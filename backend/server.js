/**
 * HyperLLM — Stripe backend
 * ---------------------------------------------------------------------------
 * Runs the parts GitHub Pages can't: creating Checkout Sessions (needs the
 * SECRET key) and receiving Stripe webhooks (needs a live server + signature
 * verification). Deploy to Railway / Replit / Fly / Render.
 *
 * Endpoints:
 *   GET  /                              health check
 *   GET  /health                        health check (JSON)
 *   POST /api/create-checkout-session   { plan: 'pro' | 'team' } -> { url }
 *   POST /api/webhook                    Stripe events (raw body, verified)
 */
'use strict';

const express = require('express');
const cors = require('cors');
const Stripe = require('stripe');

const {
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  STRIPE_PRICE_PRO,
  STRIPE_PRICE_TEAM,
  FRONTEND_URL = 'http://localhost:3000',
  PORT = 4242,
} = process.env;

if (!STRIPE_SECRET_KEY) {
  console.error('✖ STRIPE_SECRET_KEY is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });
const app = express();

// Allow the static frontend (GitHub Pages) to call this API.
app.use(cors({ origin: FRONTEND_URL === '*' ? true : FRONTEND_URL.split(',').map((s) => s.trim()) }));

// Map friendly plan names -> Stripe Price IDs (created in test mode).
const PRICE_BY_PLAN = {
  pro: STRIPE_PRICE_PRO,
  team: STRIPE_PRICE_TEAM,
};

/* ── Health ─────────────────────────────────────────────────────────── */
app.get('/', (_req, res) => res.type('text/plain').send('HyperLLM Stripe backend — OK'));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'hyperllm-stripe', ts: Date.now() }));

/* ── Create Checkout Session ────────────────────────────────────────── */
// JSON body parser applies to everything EXCEPT the webhook (declared after).
app.post('/api/create-checkout-session', express.json(), async (req, res) => {
  try {
    const plan = String((req.body && req.body.plan) || '').toLowerCase();
    const priceId = PRICE_BY_PLAN[plan];

    if (!priceId) {
      return res.status(400).json({
        error: `Unknown or unconfigured plan "${plan}". Set STRIPE_PRICE_PRO / STRIPE_PRICE_TEAM.`,
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${FRONTEND_URL.split(',')[0]}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${FRONTEND_URL.split(',')[0]}/cancel.html`,
      metadata: { plan },
    });

    return res.json({ id: session.id, url: session.url });
  } catch (err) {
    console.error('create-checkout-session error:', err.message);
    return res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

/* ── Webhook listener ───────────────────────────────────────────────── */
// MUST use the raw body so Stripe's signature check works.
app.post('/api/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    if (!STRIPE_WEBHOOK_SECRET) throw new Error('STRIPE_WEBHOOK_SECRET not set');
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('⚠ Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the events you care about.
  switch (event.type) {
    case 'checkout.session.completed': {
      const s = event.data.object;
      console.log(`✓ Checkout completed — plan=${s.metadata?.plan} customer=${s.customer} email=${s.customer_details?.email}`);
      // TODO: provision the workspace, send a welcome email, grant entitlements.
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object;
      console.log(`✓ Subscription ${event.type} — status=${sub.status} customer=${sub.customer}`);
      // TODO: sync plan/entitlements to your database.
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      console.log(`✓ Subscription cancelled — customer=${sub.customer}`);
      // TODO: revoke access at period end.
      break;
    }
    case 'invoice.payment_failed': {
      const inv = event.data.object;
      console.log(`⚠ Payment failed — customer=${inv.customer}`);
      // TODO: dunning email / grace period.
      break;
    }
    default:
      console.log(`· Unhandled event: ${event.type}`);
  }

  // Acknowledge receipt so Stripe stops retrying.
  return res.json({ received: true });
});

app.listen(PORT, () => {
  console.log(`▲ HyperLLM Stripe backend listening on :${PORT}`);
  console.log(`  frontend allowed: ${FRONTEND_URL}`);
});
