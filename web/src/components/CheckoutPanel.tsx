import { useState } from 'react';
import { SESSION_ID } from '../api';
import type { ControlPlaneSnapshot } from '../types';

interface Props {
  snapshot: ControlPlaneSnapshot;
  busy: boolean;
  callerVersion: 'v1' | 'v2';
  onChangeCallerVersion: (v: 'v1' | 'v2') => void;
  onPay: (opts: { amount?: number; currency?: 'USD' | 'JPY'; phone?: string; callerVersion?: 'v1' | 'v2' }) => void;
  onBurst: (opts: { count: number; currency?: 'USD' | 'JPY'; callerVersion?: 'v1' | 'v2' }) => void;
}

export function CheckoutPanel({ snapshot, busy, callerVersion, onChangeCallerVersion, onPay, onBurst }: Props) {
  const [customAmount, setCustomAmount] = useState('49.99');
  const [customCurrency, setCustomCurrency] = useState<'USD' | 'JPY'>('USD');
  const [customPhone, setCustomPhone] = useState('+1-555-0198');
  const [copiedCurl, setCopiedCurl] = useState(false);

  const last = snapshot.lastResponse;
  const lastBody = (last?.body ?? null) as Record<string, unknown> | null;
  const lastErr = lastBody && typeof lastBody.error === 'object' ? (lastBody.error as { message?: string }) : null;
  const activeRule = snapshot.activeRules[0] ?? snapshot.retiredRules[0]?.rule;
  const renameOp = activeRule?.response_ops.find((op) => op.op === 'rename');
  const unwrapOp = activeRule?.response_ops.find((op) => op.op === 'unwrap');
  const routeRewrite = activeRule?.route_rewrite?.to_path;
  const isShadow = snapshot.proxyMode === 'shadow';
  const parsedAmount = Number(customAmount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleCopyCurl = async () => {
    const origin = typeof window === 'undefined' ? 'http://127.0.0.1:3100' : window.location.origin;
    const payload = JSON.stringify({
      amount: amountValid ? parsedAmount : 49.99,
      currency: customCurrency,
      phone: customPhone.trim() || '+1-555-0198',
      callerVersion,
    });
    const sessionHdr = SESSION_ID === 'default' ? '' : ` -H "x-airbag-session: ${SESSION_ID}"`;
    const cmd = `curl -sS -X POST "${origin}/api/checkout/pay" -H "Content-Type: application/json"${sessionHdr} -d '${payload}'`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <section className={`card ${isShadow ? 'shadow-active' : ''}`} aria-label="Checkout App">
      <div className="card-header">
        <div>
          <div className="step-kicker">Step 1 · Simulate Caller</div>
          <h2 className="card-heading">Checkout App</h2>
          <p className="card-sub">
            {isShadow ? 'Observe-only dry run — traffic is never altered' : 'Send live payment traffic through the Airbag proxy'}
          </p>
        </div>
        <span className={`pill ${isShadow ? 'pill-amber' : 'pill-muted'}`}>
          {isShadow ? 'SHADOW DRY-RUN' : 'PartnerPay · REST'}
        </span>
      </div>

      <div className="plan-box">
        <div>
          <div className="plan-name">Pro Team Plan (Monthly)</div>
          <div className="plan-sub">Sample checkout client behind Airbag proxy</div>
        </div>
        <div className="plan-row">
          <span className="plan-sub">Expected Amount</span>
          <span className="plan-price tabular-nums">$49.99 USD</span>
        </div>
        <div className="plan-row">
          <span className="plan-sub">Customer Phone</span>
          <span className="mono">{customPhone || '+1-555-0198'}</span>
        </div>
        <div className="plan-row">
          <span className="plan-sub">Caller Version</span>
          <span className={`mono ${callerVersion === 'v2' ? 'caller-ver-v2' : 'caller-ver-v1'}`}>
            {callerVersion === 'v2' ? 'v2 (hdr: v2)' : 'v1 (legacy)'}
          </span>
        </div>
      </div>

      <div>
        <div className="card-title" style={{ marginBottom: 4 }}>Caller Contract</div>
        <div className="caller-toggle" role="group" aria-label="Caller schema version">
          <button
            type="button"
            className={`caller-btn ${callerVersion === 'v1' ? 'active' : ''}`}
            aria-pressed={callerVersion === 'v1'}
            onClick={() => onChangeCallerVersion('v1')}
          >
            v1 (legacy)
          </button>
          <button
            type="button"
            className={`caller-btn ${callerVersion === 'v2' ? 'active' : ''}`}
            aria-pressed={callerVersion === 'v2'}
            onClick={() => onChangeCallerVersion('v2')}
          >
            v2 (hdr: v2)
          </button>
        </div>
      </div>

      <button
        type="button"
        className="btn-primary"
        disabled={busy}
        onClick={() => onPay({ amount: 49.99, currency: 'USD', phone: customPhone || '+1-555-0198', callerVersion })}
      >
        {busy ? 'Processing…' : isShadow ? 'Send $49.99 (Shadow)' : 'Pay $49.99'}
      </button>

      <div className="btn-secondary-row">
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          title="Send 10 back-to-back payments with zero LLM calls"
          onClick={() => onBurst({ count: 10, currency: 'USD', callerVersion })}
        >
          10× Burst (0 LLM)
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          title="Verify zero-decimal JPY currency does not trigger a false 100× alert"
          onClick={() => onPay({ amount: 7500, currency: 'JPY', phone: customPhone || '+1-555-0198', callerVersion })}
        >
          Pay ¥7500 JPY
        </button>
      </div>

      <div aria-live="polite">
        {last ? (
          <div
            className={`outcome-box ${
              last.headers['x-airbag-mode'] === 'shadow'
                ? 'outcome-shadow'
                : last.blocked
                  ? 'outcome-blocked'
                  : last.shimmed
                    ? 'outcome-shim'
                    : 'outcome-ok'
            }`}
          >
            <div className="outcome-title">
              {last.headers['x-airbag-mode'] === 'shadow'
                ? last.headers['x-airbag-shadow-would-block']
                  ? `200 OK · SHADOW (WOULD BLOCK: ${last.headers['x-airbag-shadow-would-block']})`
                  : `200 OK · SHADOW (WOULD SHIM)`
                : last.blocked
                  ? `BLOCKED BEFORE CHARGE · HTTP ${last.status}`
                  : last.shimmed
                    ? `200 OK · AUTO-RECOVERED (0 LLM)`
                    : last.callerVersion === 'v2'
                      ? `200 OK · V2 HEADER BYPASS`
                      : `200 OK · PAYMENT SUCCEEDED`}
            </div>
            {last.blocked ? (
              <div className="outcome-meta">
                Airbag blocked settlement: {lastErr?.message ?? 'Vendor payload failed safety guard.'} Converted to
                HTTP {last.status} with X-Airbag-No-Retry: {last.headers['x-airbag-no-retry'] ?? 'true'}.
              </div>
            ) : last.shimmed ? (
              <>
                <div className="transform-diff" aria-label="Before and after transformation">
                  {routeRewrite && (
                    <div className="transform-row">
                      <span className="transform-from">/v1/charge</span>
                      <span className="transform-arrow">→</span>
                      <span className="transform-to">{routeRewrite}</span>
                    </div>
                  )}
                  {unwrapOp && (
                    <div className="transform-row">
                      <span className="transform-from">{String(unwrapOp.from)}.*</span>
                      <span className="transform-arrow">→</span>
                      <span className="transform-to">flat v1 body</span>
                    </div>
                  )}
                  {renameOp && (
                    <div className="transform-row">
                      <span className="transform-from">{String(renameOp.from)}</span>
                      <span className="transform-arrow">→</span>
                      <span className="transform-to">{String(renameOp.to)}</span>
                    </div>
                  )}
                </div>
                <div className="outcome-meta">X-Airbag-Transform-Id: {last.headers['x-airbag-transform-id']}</div>
                <div className="outcome-meta tabular-nums">
                  Overhead: {last.overheadMs.toFixed(2)} ms · LLM calls: 0
                </div>
              </>
            ) : (
              <>
                <div className="outcome-meta tabular-nums">
                  Caller: {last.callerVersion} · Overhead: {last.overheadMs.toFixed(2)} ms
                </div>
                {last.headers['x-airbag-caller-mode'] && (
                  <div className="outcome-meta">Mode: {last.headers['x-airbag-caller-mode']}</div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="outcome-box">
            <div className="plan-sub">Click “Pay $49.99” to send a live payment through the Airbag proxy.</div>
          </div>
        )}
      </div>

      <details className="drawer">
        <summary className="drawer-summary">
          <span>Custom Request</span>
          <span className="mono">amount · phone · curl</span>
        </summary>
        <div className="drawer-body">
          <div className="field-grid">
            <div>
              <label className="input-label" htmlFor="custom-amount">Amount</label>
              <input
                id="custom-amount"
                className="input-ctrl"
                type="number"
                min="0.01"
                step="0.01"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="input-label" htmlFor="custom-currency">Currency</label>
              <select
                id="custom-currency"
                className="input-ctrl"
                value={customCurrency}
                onChange={(e) => setCustomCurrency(e.target.value as 'USD' | 'JPY')}
              >
                <option value="USD">USD</option>
                <option value="JPY">JPY</option>
              </select>
            </div>
          </div>
          <div>
            <label className="input-label" htmlFor="custom-phone">Phone (E.164)</label>
            <input
              id="custom-phone"
              className="input-ctrl"
              type="text"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
            />
          </div>
          <div className="btn-secondary-row">
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || !amountValid}
              onClick={() => onPay({ amount: parsedAmount, currency: customCurrency, phone: customPhone, callerVersion })}
            >
              Send Custom
            </button>
            <button type="button" className="btn-secondary" onClick={() => void handleCopyCurl()}>
              {copiedCurl ? '✓ Copied curl' : 'Copy curl'}
            </button>
          </div>
        </div>
      </details>

      <details className="drawer">
        <summary className="drawer-summary">
          <span>Safety Policy Allowlist</span>
          <span className="mono">airbag.policy.yaml</span>
        </summary>
        <div className="drawer-body policy-box">
          <div>default_action: <span className="policy-warn">{snapshot.policySummary.defaultAction}</span></div>
          <div className="policy-safe">safe_to_auto_shim: {snapshot.policySummary.safeToAutoShim.join(', ')}</div>
          <div className="policy-lock">
            critical_never_auto_heal: {snapshot.policySummary.criticalNeverAutoHeal.join(', ')}
          </div>
        </div>
      </details>
    </section>
  );
}
