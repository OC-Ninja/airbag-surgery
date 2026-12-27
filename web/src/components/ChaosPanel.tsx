import type { ControlPlaneSnapshot, VendorMode } from '../types';

interface Props {
  snapshot: ControlPlaneSnapshot;
  busy: boolean;
  onSetMode: (mode: VendorMode) => void;
  onRunPr1: () => void;
  onRunDrain: () => void;
  onOpenSurgeryTab: () => void;
}

const PRIMARY_MODES: Array<{ mode: VendorMode; name: string; analogy: string; desc: string; hint: string; tone: 'green' | 'amber' | 'red' }> = [
  { mode: 'v1', name: 'Act 0 · Healthy Baseline (v1)', analogy: 'Normal day', desc: 'Standard flat response ($49.99 USD)', hint: 'Send a payment to confirm normal traffic flows untouched.', tone: 'green' },
  { mode: 'v2_structural', name: 'Act 1 · Structural Break (v2)', analogy: 'Breaking update', desc: 'URL moved, JSON wrapped, phone field renamed', hint: 'Click Pay $49.99 in Step 1 to watch Airbag heal it in <1 ms.', tone: 'amber' },
  { mode: 'v2_semantic', name: 'Act 2 · Silent 100× Bug (v2.1)', analogy: '$4,999 instead of $49.99', desc: 'Returns HTTP 200 with 4999 cents instead of 49.99', hint: 'Click Pay $49.99 in Step 1 to block the overcharge before billing.', tone: 'red' },
];

const EXTRA_MODES: Array<{ mode: VendorMode; label: string }> = [
  { mode: 'v2_epoch_ms', label: 'Epoch s→ms' },
  { mode: 'v2_error_200', label: '200 {error}' },
  { mode: 'v2_ambiguous', label: 'Ambiguous 2-phone' },
  { mode: 'v1_jpy', label: 'JPY ¥7500' },
];

export function ChaosPanel({ snapshot, busy, onSetMode, onRunPr1, onRunDrain, onOpenSurgeryTab }: Props) {
  const { proofChecklist, activeRules, pullRequests } = snapshot;
  const hasPr1 = pullRequests.some((p) => p.phase === 'pr1_migrate');
  const pr2 = pullRequests.find((p) => p.phase === 'pr2_delete_shim');
  const hasPr2 = Boolean(pr2);
  const pr2Merged = pr2?.status === 'merged';

  const checklistRows = [
    { label: 'No OpenAPI spec required', done: proofChecklist.noOpenApiRequired },
    { label: 'Deterministic 6-op shim active', done: proofChecklist.sixOpDslActive },
    { label: 'X-Airbag-Transform-Id trace', done: proofChecklist.transformHeaderEmitted },
    { label: 'HTTP 200 100× shift blocked', done: proofChecklist.semantic100xBlocked },
    { label: 'Zero double-charge retries', done: proofChecklist.noRetryHeaderSent },
    { label: 'Deduplicated Issue opened', done: proofChecklist.deduplicatedIssueCreated },
    { label: 'PR #1 tsc + anti-gaming pass', done: proofChecklist.pr1TscAndAntiGamingPassed },
    { label: 'PR #2 temporary shim deleted', done: proofChecklist.pr2ShimDeleted },
  ];
  const doneCount = checklistRows.filter((item) => item.done).length;
  const pr1Locked = !hasPr1 && activeRules.length === 0;
  const pr2Locked = !hasPr1 && !hasPr2;
  const selectedPrimary = PRIMARY_MODES.find((m) => m.mode === snapshot.vendorMode);
  const recommendPr1 = !hasPr1 && activeRules.length > 0;
  const recommendPr2 = hasPr1 && !hasPr2;

  return (
    <section className="card" aria-label="Vendor Chaos & Surgery">
      <div className="card-header">
        <div>
          <div className="step-kicker">Step 3 · Test a Fault</div>
          <h2 className="card-heading">Vendor &amp; Surgery</h2>
          <p className="card-sub">Switch partner API faults, then clean up your code with PRs</p>
        </div>
        <span className="pill pill-amber">{snapshot.vendorMode}</span>
      </div>

      <div className="mode-list" role="group" aria-label="Vendor simulation modes">
        {PRIMARY_MODES.map((m) => {
          const selected = snapshot.vendorMode === m.mode;
          const badgeText = !selected ? null : m.mode === 'v2_semantic' && snapshot.trafficStats.blockedRequests > 0 ? 'BLOCKED' : m.mode === 'v2_structural' && activeRules.length > 0 ? 'HEALED' : 'ARMED';
          return (
            <button key={m.mode} type="button" disabled={busy} aria-pressed={selected} className={`mode-btn ${selected ? `selected-${m.tone}` : ''}`} onClick={() => onSetMode(m.mode)}>
              <span className="mode-top">
                <span className="mode-name">{selected ? '● ' : '○ '}{m.name}</span>
                {badgeText && <span className="mode-badge">{badgeText}</span>}
              </span>
              <span className="mode-analogy">{m.analogy}</span>
              <span className="mode-desc">{m.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="mode-hint">
        {selectedPrimary?.hint ?? `Fault "${snapshot.vendorMode}" armed — click Pay $49.99 in Step 1 to probe it.`}
      </div>

      <details className="drawer">
        <summary className="drawer-summary"><span>Red-Team Fault Probes ({EXTRA_MODES.length})</span><span className="mono">optional</span></summary>
        <div className="drawer-body btn-secondary-row">
          {EXTRA_MODES.map((m) => (
            <button key={m.mode} type="button" disabled={busy} aria-pressed={snapshot.vendorMode === m.mode} className={`btn-secondary ${snapshot.vendorMode === m.mode ? 'selected' : ''}`} onClick={() => onSetMode(m.mode)}>
              {m.label}
            </button>
          ))}
        </div>
      </details>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className="card-title">Act 3 · Clean Up Your Code</div>
        <button type="button" className={`btn-surgery ${pr1Locked ? 'btn-disabled-locked' : ''} ${recommendPr1 ? 'btn-recommended' : ''}`} disabled={busy || pr1Locked} onClick={() => (hasPr1 ? onOpenSurgeryTab() : onRunPr1())}>
          {pr1Locked ? 'Locked · Run Act 1 Shim First' : hasPr1 ? 'Open Surgery PR #1 (View Diff)' : 'Run Surgery PR #1 (Update App)'}
        </button>
        <button type="button" className={`btn-drain ${pr2Locked ? 'btn-disabled-locked' : ''} ${recommendPr2 ? 'btn-recommended' : ''}`} disabled={busy || !hasPr1 || hasPr2} onClick={() => (hasPr2 ? onOpenSurgeryTab() : onRunDrain())}>
          {pr2Merged ? 'PR #2 Merged (Shim Retired)' : hasPr2 ? 'PR #2 Opened (Merge in Surgery Tab)' : pr2Locked ? 'Locked · Needs PR #1 + 14d Drain' : 'Simulate 14d Zero-v1 Drain → PR #2'}
        </button>
      </div>

      <details className="drawer">
        <summary className="drawer-summary">
          <span>View 8 verification checks</span>
          <span className="mono tabular-nums" style={{ color: doneCount === 8 ? 'var(--text-ok)' : 'var(--text-accent)' }}>{doneCount} / 8 verified</span>
        </summary>
        <div className="drawer-body">
          <div className="bar-track"><div className="bar-fill-green" style={{ width: `${(doneCount / 8) * 100}%` }} /></div>
          <div className="checklist">
            {checklistRows.map((item) => (
              <div key={item.label} className={`check-item ${item.done ? 'done' : ''}`}>
                <span className="check-dot" aria-hidden="true">{item.done ? '✓' : '○'}</span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </details>
    </section>
  );
}
