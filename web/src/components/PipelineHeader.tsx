import type { ControlPlaneSnapshot, VendorMode } from '../types';

interface Props {
  snapshot: ControlPlaneSnapshot;
  onFocusCheckout: () => void;
  onFocusInspector: () => void;
  onOpenSurgeryTab: () => void;
}

function vendorSummary(mode: VendorMode): { label: string; tone: 'green' | 'amber' | 'red' } {
  switch (mode) {
    case 'v1':
      return { label: 'v1 Healthy ($49.99)', tone: 'green' };
    case 'v1_jpy':
      return { label: 'v1 Healthy (JPY ¥7500)', tone: 'green' };
    case 'v2_structural':
      return { label: 'v2 Structural Break', tone: 'amber' };
    case 'v2_semantic':
      return { label: 'v2.1 Silent 100× Bug', tone: 'red' };
    case 'v2_epoch_ms':
      return { label: 'v2 Epoch ms Shift', tone: 'red' };
    case 'v2_error_200':
      return { label: 'v2 HTTP 200 {error}', tone: 'red' };
    case 'v2_ambiguous':
      return { label: 'v2 Ambiguous Fields', tone: 'amber' };
  }
}

function nextStepHint(snapshot: ControlPlaneSnapshot): { text: string; showSurgeryBtn: boolean } {
  const pr1 = snapshot.pullRequests.find((p) => p.phase === 'pr1_migrate');
  const pr2 = snapshot.pullRequests.find((p) => p.phase === 'pr2_delete_shim');
  if (snapshot.retiredRules.length > 0 || pr2?.status === 'merged') {
    return {
      text: 'Lifecycle complete: temporary shim retired cleanly with zero tech debt. Inspect PR diffs or click Reset Demo to replay.',
      showSurgeryBtn: true,
    };
  }
  if (pr2 && pr2.status === 'open') {
    return {
      text: 'PR #2 is ready after 14d zero-v1 drain. Open Two-Phase Surgery to merge PR #2 and retire the temporary shim.',
      showSurgeryBtn: true,
    };
  }
  if (pr1) {
    return {
      text: 'PR #1 migrated the caller to v2 with dual-mode safety. Click Simulate 14d Drain → PR #2 when ready to retire the shim.',
      showSurgeryBtn: true,
    };
  }
  if (snapshot.act === 'ACT_2_SEMANTIC_BLOCKED') {
    return {
      text: 'Airbag blocked an unsafe HTTP-200 semantic anomaly before settlement. Inspect the comparison below or switch Vendor to Act 1.',
      showSurgeryBtn: false,
    };
  }
  if (snapshot.activeRules.length > 0) {
    return {
      text: 'Structural drift auto-healed with 0 LLM calls. Try Act 2 (Silent 100× Bug) to see fail-closed blocking, or click Run Surgery PR #1.',
      showSurgeryBtn: false,
    };
  }
  if (snapshot.vendorMode !== 'v1' && snapshot.vendorMode !== 'v1_jpy') {
    return {
      text: 'Vendor drift armed! Click Pay $49.99 in Step 1 to see how Airbag responds in real time.',
      showSurgeryBtn: false,
    };
  }
  return {
    text: 'Click Pay $49.99 in Step 1 for a healthy baseline, then switch Vendor to Act 1 (Structural Break) — or click Run Guided Demo above.',
    showSurgeryBtn: false,
  };
}

function FlowArrow({ tone }: { tone: 'green' | 'amber' | 'red' | 'purple' }) {
  return (
    <span className={`pipeline-connector tone-${tone}`} aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 8h11" />
        <path d="m9 4 4 4-4 4" />
      </svg>
    </span>
  );
}

export function PipelineHeader({ snapshot, onFocusCheckout, onFocusInspector, onOpenSurgeryTab }: Props) {
  const vendor = vendorSummary(snapshot.vendorMode);
  const pr1 = snapshot.pullRequests.find((p) => p.phase === 'pr1_migrate');
  const pr2 = snapshot.pullRequests.find((p) => p.phase === 'pr2_delete_shim');
  const retired = snapshot.retiredRules.length > 0;
  const proxyTone: 'green' | 'amber' | 'red' =
    snapshot.act === 'ACT_2_SEMANTIC_BLOCKED'
      ? 'red'
      : snapshot.proxyMode === 'shadow'
        ? 'amber'
        : snapshot.activeRules.length > 0
          ? 'green'
          : 'green';
  const surgeryTone: 'green' | 'amber' | 'purple' = retired ? 'green' : pr2 || pr1 ? 'purple' : 'amber';
  const surgeryLabel = retired
    ? 'Shim Retired (0 Debt)'
    : pr2
      ? 'PR #2 Ready to Merge'
      : pr1
        ? 'PR #1 Open · Draining'
        : snapshot.activeRules.length > 0
          ? 'PR #1 Ready to Generate'
          : 'Idle (No Drift Yet)';
  const guidance = nextStepHint(snapshot);

  return (
    <section className="pipeline-strip" aria-label="Live request flow pipeline">
      <div className="pipeline-flow">
        <button type="button" className="pipeline-node" onClick={onFocusCheckout}>
          <span className="pipeline-step">1 · Caller App</span>
          <span className="pipeline-meta tabular-nums">
            {snapshot.lastResponse
              ? `${snapshot.lastResponse.callerVersion} · HTTP ${snapshot.lastResponse.status}`
              : 'Ready · $49.99 USD'}
          </span>
        </button>

        <FlowArrow tone={proxyTone} />

        <button type="button" className={`pipeline-node tone-${proxyTone}`} onClick={onFocusInspector}>
          <span className="pipeline-step">2 · Airbag Proxy</span>
          <span className="pipeline-meta tabular-nums">
            {snapshot.proxyMode === 'shadow' ? 'Shadow' : 'Enforce'} · {snapshot.activeRules.length} shim(s) · 0 LLM
          </span>
        </button>

        <FlowArrow tone={vendor.tone} />

        <button type="button" className={`pipeline-node tone-${vendor.tone}`} onClick={onFocusInspector}>
          <span className="pipeline-step">3 · Vendor API</span>
          <span className="pipeline-meta">{vendor.label}</span>
        </button>

        <FlowArrow tone={surgeryTone} />

        <button type="button" className={`pipeline-node tone-${surgeryTone}`} onClick={onOpenSurgeryTab}>
          <span className="pipeline-step">4 · Surgery PRs</span>
          <span className="pipeline-meta">{surgeryLabel}</span>
        </button>
      </div>

      <div className="next-step-bar" role="status" aria-live="polite">
        <div>
          <span className="next-step-label">Next step:</span>
          <span>{guidance.text}</span>
        </div>
        {guidance.showSurgeryBtn && (
          <button type="button" className="btn-quiet" onClick={onOpenSurgeryTab}>
            View Surgery PRs ({snapshot.pullRequests.length})
          </button>
        )}
      </div>
    </section>
  );
}
