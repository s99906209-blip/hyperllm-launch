/* ── HyperLLM landing interactions + Stripe checkout ─────────────── */
(function () {
  'use strict';

  // Footer year
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  var cfg = window.HYPERLLM_CONFIG || {};
  var apiBase = (cfg.apiBase || '').replace(/\/$/, '');
  var statusEl = document.getElementById('checkout-status');

  function setStatus(msg, isError) {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.style.color = isError ? '#f87171' : '#22d3ee';
  }

  // Wire every [data-checkout] button to the backend Checkout Session endpoint
  var buttons = document.querySelectorAll('[data-checkout]');
  Array.prototype.forEach.call(buttons, function (btn) {
    btn.addEventListener('click', function () {
      var plan = btn.getAttribute('data-checkout');   // 'pro' | 'team'
      var label = btn.getAttribute('data-plan') || 'plan';
      var original = btn.textContent;

      if (!apiBase) {
        setStatus('Backend not configured. Set apiBase in config.js.', true);
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Redirecting…';
      setStatus('Creating secure Stripe Checkout for ' + label + '…');

      fetch(apiBase + '/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan }),
      })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (data) {
          if (data && data.url) {
            window.location.href = data.url; // Stripe-hosted Checkout
          } else {
            throw new Error('No checkout URL returned');
          }
        })
        .catch(function (err) {
          setStatus('Could not start checkout: ' + err.message, true);
          btn.disabled = false;
          btn.textContent = original;
        });
    });
  });
})();
