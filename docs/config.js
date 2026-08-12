/**
 * HyperLLM frontend config.
 *
 * Fill these in AFTER you deploy the backend and create test-mode Prices.
 * This file is safe to commit — it holds only PUBLIC values (the Stripe
 * publishable key is meant to be public; the SECRET key lives on the backend).
 */
window.HYPERLLM_CONFIG = {
  // Base URL of the deployed backend (Railway / Replit / Fly). No trailing slash.
  // For local dev: 'http://localhost:4242'
  apiBase: 'http://localhost:4242',

  // Stripe TEST publishable key (starts with pk_test_...). Optional here —
  // the backend creates the Checkout Session; the frontend just redirects.
  publishableKey: 'pk_test_replace_me',
};
