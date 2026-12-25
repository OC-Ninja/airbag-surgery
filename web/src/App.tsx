import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { ChaosPanel } from './components/ChaosPanel';
import { CheckoutPanel } from './components/CheckoutPanel';
import { ControlPlanePanel } from './components/ControlPlanePanel';
import { OpsPanel } from './components/OpsPanel';
import { SurgeryView } from './components/SurgeryView';
import type { ControlPlaneSnapshot, VendorMode } from './types';

function actBadge(act: ControlPlaneSnapshot['act']): { label: string; cls: string } {
  switch (act) {
    case 'ACT_0_BASELINE':
      return { label: 'ACT 0 · HEALTHY BASELINE', cls: 'pill-green' };
    case 'ACT_1_SHIM_ACTIVE':
      return { label: 'ACT 1 · SHIM ACTIVE (0 LLM)', cls: 'pill-green' };
    case 'ACT_2_SEMANTIC_BLOCKED':
      return { label: 'ACT 2 · SEMANTIC BLOCKED', cls: 'pill-red' };
    case 'ACT_3_PR1_OPEN':
      return { label: 'ACT 3 · SURGERY PR #1 OPEN', cls: 'pill-purple' };
    case 'ACT_3_PR2_OPEN':
      return { label: 'ACT 3 · PR #2 PENDING MERGE', cls: 'pill-amber' };
    case 'ACT_3_SHIM_RETIRED':
      return { label: 'ACT 3 · SHIM RETIRED (0 DEBT)', cls: 'pill-green' };
  }
}

export function App() {
  const [snapshot, setSnapshot] = useState<ControlPlaneSnapshot | null>(null);
  const [tab, setTab] = useState<'console' | 'surgery' | 'ops'>('console');
  const [busy, setBusy] = useState(false);
  const [demoStep, setDemoStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const lastSseAtRef = useRef(0);

  useEffect(() => {
    void api.getState().then(setSnapshot).catch((e) => setError(String(e)));

    const es = new EventSource('/api/events');
    es.addEventListener('state', (ev) => {
      try {
        lastSseAtRef.current = Date.now();
        setSnapshot(JSON.parse((ev as MessageEvent<string>).data) as ControlPlaneSnapshot);
      } catch {
        // Ignore malformed frame
      }
    });
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) {
        setError('Live SSE stream disconnected; refresh or click Reset Demo.');
      }
    };
    return () => {
      es.close();
    };
  }, []);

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
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`${currentStep} failed: ${msg}`);
      } finally {
        setDemoStep(null);
      }
    });

  if (!snapshot) {
    return (
      <div className="app-shell">
        <div className="card">Connecting to Airbag + Surgery Control Plane…</div>
      </div>
    );
  }

  const badge = actBadge(snapshot.act);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-icon">A</div>
          <div>
            <div className="brand-title">Airbag + Surgery</div>
            <div className="brand-sub">Zero-downtime API drift defense · Zero permanent shims</div>
          </div>
        </div>

        <div className="status-pills">
          <span className={`pill ${badge.cls}`}>{badge.label}</span>
          <button
            type="button"
            className={`pill ${snapshot.proxyMode === 'shadow' ? 'pill-amber' : 'pill-green'}`}
            style={{ cursor: 'pointer' }}
            disabled={busy}
            aria-pressed={snapshot.proxyMode === 'shadow'}
            title="Toggle between enforce mode (live shims & blocks) and shadow mode (observe only)"
            onClick={() =>
              void runAction(() => api.setProxyMode(snapshot.proxyMode === 'shadow' ? 'enforce' : 'shadow'))
            }
          >
            {snapshot.proxyMode === 'shadow' ? 'SHADOW · OBSERVE ONLY' : 'ENFORCE MODE'}
          </button>
          <span className="pill pill-blue">
            {snapshot.githubConnected ? 'GITHUB CONNECTED' : 'LOCAL WORKTREE · ZERO SECRETS'}
          </span>
          <button
            type="button"
            className="pill pill-btn pill-btn-accent"
            disabled={busy}
            title="Run the full Act 0 → Act 1 → Act 2 → Act 3 Surgery walkthrough automatically"
            onClick={runGuidedDemo}
          >
            {demoStep ? 'Running Demo…' : 'Run 4-Act Demo'}
          </button>
          <button
            type="button"
            className="pill pill-btn"
            disabled={busy}
            title="Reset shared demo state back to clean Act 0 baseline"
            onClick={() => {
              setDemoStep(null);
              void runAction(() => api.resetDemo());
            }}
          >
            Reset Demo
          </button>
        </div>

        <nav className="tab-bar" role="tablist" aria-label="View switch">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'console'}
            className={`tab-btn ${tab === 'console' ? 'active' : ''}`}
            onClick={() => setTab('console')}
          >
            Live Control Plane
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'surgery'}
            className={`tab-btn ${tab === 'surgery' ? 'active' : ''}`}
            onClick={() => setTab('surgery')}
          >
            Two-Phase Surgery ({snapshot.pullRequests.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ops'}
            className={`tab-btn ${tab === 'ops' ? 'active' : ''}`}
            onClick={() => setTab('ops')}
          >
            Ops &amp; Audit ({snapshot.stagedRules?.length ?? 0})
          </button>
        </nav>
      </header>

      {demoStep && (
        <div
          role="status"
          aria-live="polite"
          className="pill pill-blue"
          style={{ borderRadius: 8, padding: '6px 12px' }}
        >
          Guided Demo: {demoStep}
        </div>
      )}
      {error && <div className="error-banner" role="alert">{error}</div>}

      {tab === 'console' ? (
        <main className="grid-3">
          <CheckoutPanel
            snapshot={snapshot}
            busy={busy}
            onPay={(opts) => void runAction(() => api.pay(opts))}
            onBurst={(opts) => void runAction(() => api.burst(opts))}
          />
          <ControlPlanePanel snapshot={snapshot} />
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
            onReset={() => void runAction(() => api.resetDemo())}
          />
        </main>
      ) : tab === 'surgery' ? (
        <main>
          <SurgeryView
            snapshot={snapshot}
            busy={busy}
            onRunPr1={() => void runAction(() => api.runPr1())}
            onRunDrain={() => void runAction(() => api.runDrain({ v1Count: 0, v2Count: 240, drainDays: 14 }))}
            onMergePr2={(prId) => void runAction(() => api.mergePr2(prId))}
          />
        </main>
      ) : (
        <main>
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
