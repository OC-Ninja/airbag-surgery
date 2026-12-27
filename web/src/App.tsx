import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { api, SESSION_ID } from './api';
import { ChaosPanel } from './components/ChaosPanel';
import { CheckoutPanel } from './components/CheckoutPanel';
import { ControlPlanePanel } from './components/ControlPlanePanel';
import { OpsPanel } from './components/OpsPanel';
import { PipelineHeader } from './components/PipelineHeader';
import { SurgeryView } from './components/SurgeryView';
import type { ControlPlaneSnapshot, VendorMode } from './types';

type TopTab = 'console' | 'surgery' | 'ops';
type SseStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';
const TOP_TABS: TopTab[] = ['console', 'surgery', 'ops'];

function actBadge(snapshot: ControlPlaneSnapshot): { label: string; dot: string } {
  switch (snapshot.act) {
    case 'ACT_0_BASELINE':
      return { label: 'Act 0 · Healthy Baseline', dot: 'dot-green' };
    case 'ACT_1_SHIM_ACTIVE':
      return { label: 'Act 1 · Auto-Shim Active', dot: 'dot-green' };
    case 'ACT_2_SEMANTIC_BLOCKED': {
      const kind = snapshot.lastResponse?.headers['x-airbag-blocked-kind'] ?? '';
      if (kind.includes('semantic_epoch')) return { label: 'Act 2 · Epoch Shift Blocked', dot: 'dot-red' };
      if (kind.includes('semantic_error_envelope')) return { label: 'Act 2 · 200 {error} Blocked', dot: 'dot-red' };
      if (kind.includes('duplicate_key')) return { label: 'Act 2 · Duplicate Key Blocked', dot: 'dot-red' };
      if (kind.includes('ambiguous') || snapshot.vendorMode === 'v2_ambiguous') {
        return { label: 'Act 2 · Ambiguous Drift Blocked', dot: 'dot-red' };
      }
      return { label: 'Act 2 · 100× Bug Blocked', dot: 'dot-red' };
    }
    case 'ACT_3_PR1_OPEN':
      return { label: 'Act 3 · Surgery PR #1 Open', dot: 'dot-purple' };
    case 'ACT_3_PR2_OPEN':
      return { label: 'Act 3 · PR #2 Pending Merge', dot: 'dot-amber' };
    case 'ACT_3_SHIM_RETIRED':
      return { label: 'Act 3 · Shim Retired (0 Debt)', dot: 'dot-green' };
  }
}

export function App() {
  const [snapshot, setSnapshot] = useState<ControlPlaneSnapshot | null>(null);
  const [tab, setTab] = useState<TopTab>('console');
  const [callerVersion, setCallerVersion] = useState<'v1' | 'v2'>('v1');
  const [busy, setBusy] = useState(false);
  const [demoStep, setDemoStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sseStatus, setSseStatus] = useState<SseStatus>('connecting');
  const [sessionCopied, setSessionCopied] = useState(false);
  const inFlightRef = useRef(false);
  const lastSseAtRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const checkoutRef = useRef<HTMLDivElement | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void api.getState().then(setSnapshot).catch((e) => setError(String(e)));

    const esUrl = SESSION_ID === 'default' ? '/api/events' : `/api/events?session=${encodeURIComponent(SESSION_ID)}`;
    const es = new EventSource(esUrl);
    let hasConnected = false;

    es.onopen = () => {
      setSseStatus('live');
      if (hasConnected) {
        void api.getState().then(setSnapshot).catch(() => undefined);
      }
      hasConnected = true;
    };
    es.addEventListener('state', (ev) => {
      try {
        lastSseAtRef.current = Date.now();
        setSseStatus('live');
        setSnapshot(JSON.parse((ev as MessageEvent<string>).data) as ControlPlaneSnapshot);
      } catch {
        // Ignore malformed frame
      }
    });
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) {
        setSseStatus('offline');
        setError('Live SSE stream disconnected; refresh or click Reset Demo.');
      } else {
        setSseStatus('reconnecting');
      }
    };
    return () => {
      es.close();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') setTab('console');
      else if (e.key === '2') setTab('surgery');
      else if (e.key === '3') setTab('ops');
      else if (e.key === 'r') void api.getState().then(setSnapshot).catch(() => undefined);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const idx = TOP_TABS.indexOf(tab);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TOP_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TOP_TABS.length) % TOP_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TOP_TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TOP_TABS[nextIdx]!);
    tabRefs.current[nextIdx]?.focus();
  };

  const copySessionLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setSessionCopied(true);
      setTimeout(() => setSessionCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const runAction = async (fn: () => Promise<unknown>) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setError(null);
    setBusy(true);
    try {
      const startedAt = Date.now();
      await fn();
      const latest = await api.getState();
      if (lastSseAtRef.current <= startedAt) {
        setSnapshot(latest);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const runGuidedDemo = () =>
    void runAction(async () => {
      let currentStep = 'Resetting to Act 0';
      try {
        setTab('console');
        setDemoStep(`${currentStep}…`);
        await api.resetDemo();
        await api.setProxyMode('enforce');
        currentStep = 'Act 0: USD + JPY baseline';
        setDemoStep(`${currentStep}…`);
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v1' });
        await api.pay({ amount: 7500, currency: 'JPY', callerVersion: 'v1' });
        currentStep = 'Act 1: Healing structural drift (0 LLM)';
        setDemoStep(`${currentStep}…`);
        await api.setMode('v2_structural');
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v1' });
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v2' });
        currentStep = 'Act 2: Blocking 100× bug (HTTP 422)';
        setDemoStep(`${currentStep}…`);
        await api.setMode('v2_semantic');
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v1' });
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v1' });
        currentStep = 'Act 3: Opening Surgery PR #1';
        setDemoStep(`${currentStep}…`);
        await api.setMode('v2_structural');
        await api.runPr1();
        currentStep = 'Act 3: 14d drain → Merging PR #2';
        setDemoStep(`${currentStep}…`);
        const drain = await api.runDrain({ v1Count: 0, v2Count: 240, drainDays: 14 });
        if (!drain.pr2) {
          throw new Error(drain.drainCheck.reason || 'PR #2 was not generated after drain check.');
        }
        await api.mergePr2(drain.pr2.prId);
        currentStep = 'Verifying migrated v2 caller (0 shims)';
        setDemoStep(`${currentStep}…`);
        setCallerVersion('v2');
        await api.pay({ amount: 49.99, currency: 'USD', callerVersion: 'v2' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`${currentStep} failed: ${msg}`);
      } finally {
        setDemoStep(null);
      }
    });

  if (!snapshot) {
    return (
      <div className="app-shell" role="status" aria-busy="true" aria-label="Loading Airbag Control Plane">
        <div className="skeleton" style={{ height: 64 }} />
        <div className="skeleton" style={{ height: 84 }} />
        <div className="grid-3">
          <div className="skeleton" style={{ height: 420 }} />
          <div className="skeleton" style={{ height: 420 }} />
          <div className="skeleton" style={{ height: 420 }} />
        </div>
      </div>
    );
  }

  const badge = actBadge(snapshot);
  const isEnforce = snapshot.proxyMode === 'enforce';
  const stagedCount = snapshot.stagedRules?.length ?? 0;
  const shortSession = SESSION_ID === 'default' ? 'default' : SESSION_ID.slice(0, 8);
  const sseLabel =
    sseStatus === 'live' ? 'Live' : sseStatus === 'reconnecting' ? 'Reconnecting…' : sseStatus === 'offline' ? 'Offline' : 'Connecting';

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <header className="topbar">
        <div className="topbar-row">
          <div className="brand-group">
            <div className="brand-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Airbag + Surgery</h1>
              <div className="brand-sub">Zero-downtime API drift defense · Zero permanent shims</div>
            </div>
          </div>

          <div className="status-group" aria-label="Read-only system status">
            <span className="status-badge">
              <span className={`status-dot ${badge.dot}`} aria-hidden="true" />
              <span>{badge.label}</span>
            </span>
            <span className="status-badge">
              <span className="status-dot dot-blue" aria-hidden="true" />
              <span>{snapshot.githubConnected ? 'GITHUB CONNECTED' : 'LOCAL WORKTREE · ZERO SECRETS'}</span>
            </span>
            <span className={`status-badge sse-${sseStatus}`} aria-label={`Live stream status: ${sseLabel}`}>
              <span
                className={`status-dot ${sseStatus === 'live' ? 'dot-green dot-pulse' : sseStatus === 'reconnecting' ? 'dot-amber' : 'dot-red'}`}
                aria-hidden="true"
              />
              <span>{sseLabel}</span>
            </span>
            <button
              type="button"
              className="session-pill"
              title="Your isolated sandbox workspace URL — click to copy link"
              onClick={() => void copySessionLink()}
            >
              <span>Sandbox: {shortSession}</span>
              <span>{sessionCopied ? '✓ Copied' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        <div className="topbar-row">
          <nav
            className="tab-bar"
            role="tablist"
            aria-label="Workspace views"
            onKeyDown={handleTabKeyDown}
          >
            <button
              ref={(el) => { tabRefs.current[0] = el; }}
              id="tab-console"
              type="button"
              role="tab"
              tabIndex={tab === 'console' ? 0 : -1}
              aria-selected={tab === 'console'}
              aria-controls="panel-console"
              className={`tab-btn ${tab === 'console' ? 'active' : ''}`}
              onClick={() => setTab('console')}
            >
              Live Control Plane<span className="kbd-hint" aria-hidden="true">1</span>
            </button>
            <button
              ref={(el) => { tabRefs.current[1] = el; }}
              id="tab-surgery"
              type="button"
              role="tab"
              tabIndex={tab === 'surgery' ? 0 : -1}
              aria-selected={tab === 'surgery'}
              aria-controls="panel-surgery"
              className={`tab-btn ${tab === 'surgery' ? 'active' : ''}`}
              onClick={() => setTab('surgery')}
            >
              Two-Phase Surgery ({snapshot.pullRequests.length})<span className="kbd-hint" aria-hidden="true">2</span>
            </button>
            <button
              ref={(el) => { tabRefs.current[2] = el; }}
              id="tab-ops"
              type="button"
              role="tab"
              tabIndex={tab === 'ops' ? 0 : -1}
              aria-selected={tab === 'ops'}
              aria-controls="panel-ops"
              className={`tab-btn ${tab === 'ops' ? 'active' : ''}`}
              onClick={() => setTab('ops')}
            >
              {stagedCount > 0 ? `Ops & Audit (${stagedCount} staged)` : 'Ops & Audit'}
              <span className="kbd-hint" aria-hidden="true">3</span>
            </button>
          </nav>

          <div className="controls-group" aria-label="Global controls">
            <button
              type="button"
              role="switch"
              aria-checked={isEnforce}
              className="mode-switch"
              disabled={busy}
              title="Switch between Enforce Mode (heals & blocks traffic) and Shadow Mode (observe only)"
              onClick={() => void runAction(() => api.setProxyMode(isEnforce ? 'shadow' : 'enforce'))}
            >
              <span>{isEnforce ? 'Enforce Mode' : 'Shadow (Observe)'}</span>
              <span className={`switch-track ${isEnforce ? 'on' : 'shadow'}`} aria-hidden="true">
                <span className="switch-thumb" />
              </span>
            </button>

            <button
              type="button"
              className="btn-accent"
              disabled={busy}
              title="Automatically replay Act 0 → Act 1 → Act 2 → Act 3 Surgery end-to-end"
              onClick={runGuidedDemo}
            >
              {demoStep ? 'Running Demo…' : 'Run Guided Demo'}
            </button>

            <button
              type="button"
              className="btn-quiet"
              disabled={busy}
              title="Reset demo state back to clean Act 0 baseline"
              onClick={() => {
                setDemoStep(null);
                void runAction(() => api.resetDemo());
              }}
            >
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      {demoStep && (
        <div role="status" aria-live="polite" className="status-banner">
          <span className="status-dot dot-blue dot-pulse" aria-hidden="true" />
          <span>Guided Demo: {demoStep}</span>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-quiet" onClick={() => setError(null)} aria-label="Dismiss error">
            Dismiss ×
          </button>
        </div>
      )}

      {tab === 'console' && (
        <PipelineHeader
          snapshot={snapshot}
          onFocusCheckout={() => checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
          onFocusInspector={() => inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
          onOpenSurgeryTab={() => setTab('surgery')}
        />
      )}

      {tab === 'console' ? (
        <main id="main-content" role="tabpanel" aria-labelledby="tab-console" className="grid-3">
          <div ref={checkoutRef}>
            <CheckoutPanel
              snapshot={snapshot}
              busy={busy}
              callerVersion={callerVersion}
              onChangeCallerVersion={setCallerVersion}
              onPay={(opts) => void runAction(() => api.pay(opts))}
              onBurst={(opts) => void runAction(() => api.burst(opts))}
            />
          </div>
          <div ref={inspectorRef}>
            <ControlPlanePanel snapshot={snapshot} />
          </div>
          <ChaosPanel
            snapshot={snapshot}
            busy={busy}
            onSetMode={(mode: VendorMode) => void runAction(() => api.setMode(mode))}
            onRunPr1={() =>
              void runAction(async () => {
                await api.runPr1();
                setTab('surgery');
              })
            }
            onRunDrain={() =>
              void runAction(async () => {
                await api.runDrain({ v1Count: 0, v2Count: 240, drainDays: 14 });
                setTab('surgery');
              })
            }
            onOpenSurgeryTab={() => setTab('surgery')}
          />
        </main>
      ) : tab === 'surgery' ? (
        <main id="main-content" role="tabpanel" aria-labelledby="tab-surgery">
          <SurgeryView
            snapshot={snapshot}
            busy={busy}
            onRunPr1={() => void runAction(() => api.runPr1())}
            onRunDrain={() => void runAction(() => api.runDrain({ v1Count: 0, v2Count: 240, drainDays: 14 }))}
            onMergePr2={(prId) => void runAction(() => api.mergePr2(prId))}
          />
        </main>
      ) : (
        <main id="main-content" role="tabpanel" aria-labelledby="tab-ops">
          <OpsPanel
            snapshot={snapshot}
            busy={busy}
            onPromoteRule={(endpoint) => void runAction(() => api.promoteShadowRule(endpoint))}
          />
        </main>
      )}
    </div>
  );
}
