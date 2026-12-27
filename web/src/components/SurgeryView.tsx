import { useState } from 'react';
import type { ControlPlaneSnapshot } from '../types';

interface Props {
  snapshot: ControlPlaneSnapshot;
  busy: boolean;
  onRunPr1: () => void;
  onRunDrain: () => void;
  onMergePr2: (prId: string) => void;
}

export function SurgeryView({ snapshot, busy, onRunPr1, onRunDrain, onMergePr2 }: Props) {
  const [phaseOverride, setPhaseOverride] = useState<'pr1_migrate' | 'pr2_delete_shim' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const pr1 = snapshot.pullRequests.find((p) => p.phase === 'pr1_migrate');
  const pr2 = snapshot.pullRequests.find((p) => p.phase === 'pr2_delete_shim');
  const effectivePhase = phaseOverride === 'pr1_migrate' && pr1 ? 'pr1_migrate' : phaseOverride === 'pr2_delete_shim' && pr2 ? 'pr2_delete_shim' : pr2 ? 'pr2_delete_shim' : 'pr1_migrate';
  const activePr = effectivePhase === 'pr2_delete_shim' && pr2 ? pr2 : pr1 ?? pr2;
  const retired = snapshot.retiredRules.length > 0 || pr2?.status === 'merged';
  const { drainState } = snapshot;

  const diffLines = activePr ? activePr.diff.split(/\r?\n/) : [];
  let addedCount = 0;
  let removedCount = 0;
  for (const line of diffLines) {
    if (line.startsWith('+') && !line.startsWith('+++')) addedCount++;
    else if (line.startsWith('-') && !line.startsWith('---')) removedCount++;
  }

  const handleCopyDiff = async () => {
    if (!activePr) return;
    try {
      await navigator.clipboard.writeText(activePr.diff);
      setCopiedId(activePr.prId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch { /* ignore */ }
  };

  const handleDownloadDiff = () => {
    if (!activePr) return;
    const url = URL.createObjectURL(new Blob([activePr.diff], { type: 'text/x-diff;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePr.prId}.diff`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const t0Done = snapshot.activeRules.length > 0 || retired;
  const t1State = pr1 ? (pr2 ? 'done' : 'active') : '';
  const t2State = pr2 ? 'done' : pr1 ? 'active' : '';
  const t3State = retired ? 'done' : pr2 ? 'active' : '';

  return (
    <div>
      <div className="surgery-intro">
        <strong>Why two Pull Requests?</strong> Most teams leave emergency fixes in production forever. Airbag opens <strong>PR #1</strong> to update your app code safely, waits until old traffic drops to 0%, then opens <strong>PR #2</strong> to delete the temporary fix cleanly.
      </div>

      <div className="surgery-grid">
        <aside className="card">
          <div className="card-header">
            <div>
              <div className="step-kicker">Two-Phase Safe Retirement</div>
              <h2 className="card-heading">Migration Lifecycle</h2>
            </div>
          </div>

          <div className="phase-rail" role="list" aria-label="Migration phases">
            <div role="listitem" className={`phase-step ${t0Done ? 'done' : ''}`}>
              <span className="phase-num" aria-hidden="true">{t0Done ? '✓' : '0'}</span>
              <div><div className="phase-title">T0 · Drift Absorbed</div><div className="phase-sub">Old traffic rescued automatically</div></div>
            </div>
            <div role="listitem" className={`phase-step ${t1State}`}>
              <span className="phase-num" aria-hidden="true">{t1State === 'done' ? '✓' : '1'}</span>
              <div><div className="phase-title">T1 · PR #1 Rolling Deploy</div><div className="phase-sub">Updates app code while old pods keep working</div></div>
            </div>
            <div role="listitem" className={`phase-step ${t2State}`}>
              <span className="phase-num" aria-hidden="true">{t2State === 'done' ? '✓' : '2'}</span>
              <div><div className="phase-title">T2 · Drain Window (14d)</div><div className="phase-sub">Waits until 0% old traffic remains</div></div>
            </div>
            <div role="listitem" className={`phase-step ${t3State}`}>
              <span className="phase-num" aria-hidden="true">{t3State === 'done' ? '✓' : '3'}</span>
              <div><div className="phase-title">T3 · PR #2 Delete Shim</div><div className="phase-sub">Removes temporary fix · 14d rollback copy</div></div>
            </div>
          </div>

          <div className="row-between" style={{ marginTop: 4 }}>
            <div className="card-title" style={{ whiteSpace: 'nowrap' }}>Traffic By Header</div>
            <span className="pill pill-muted">Simulated post-PR #1 pod traffic</span>
          </div>
          <div className="bar-wrap">
            <div className="bar-label tabular-nums"><span>v1 callers (shimmed)</span><span className="policy-warn">{drainState.v1Percent}% ({drainState.v1Count})</span></div>
            <div className="bar-track"><div className="bar-fill-amber" style={{ width: `${drainState.v1Percent}%` }} /></div>
            <div className="bar-label tabular-nums"><span>v2 callers (header: v2)</span><span className="policy-safe">{drainState.v2Percent}% ({drainState.v2Count})</span></div>
            <div className="bar-track"><div className="bar-fill-green" style={{ width: `${drainState.v2Percent}%` }} /></div>
          </div>

          <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {retired ? `Temporary shim deleted after ${drainState.drainDays}d zero-v1 drain (14d rollback snapshot retained).` : drainState.reason}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {!pr1 && (
              <button type="button" className={`btn-surgery ${snapshot.activeRules.length === 0 ? 'btn-disabled-locked' : 'btn-recommended'}`} disabled={busy || snapshot.activeRules.length === 0} onClick={onRunPr1}>
                {snapshot.activeRules.length === 0 ? 'Locked · Run Act 1 Shim First' : 'Run Surgery PR #1'}
              </button>
            )}
            {pr1 && !pr2 && (
              <button type="button" className="btn-drain btn-recommended" disabled={busy} onClick={onRunDrain}>Simulate 14d Zero-v1 Drain → PR #2</button>
            )}
            {pr2 && pr2.status === 'open' && (
              <button type="button" className="btn-surgery btn-recommended" disabled={busy} onClick={() => onMergePr2(pr2.prId)}>Simulate Human PR #2 Merge (Retire Shim)</button>
            )}
          </div>
        </aside>

        <section className="card">
          <div className="card-header">
            <div>
              <div className="step-kicker">Compiler-Verified Pull Requests</div>
              <h2 className="card-heading">Generated Migration Diffs</h2>
            </div>
            <div className="tab-bar" role="tablist" aria-label="Pull request phase">
              <button id="pr-tab-1" type="button" role="tab" aria-selected={effectivePhase === 'pr1_migrate'} aria-controls="pr-diff-panel" className={`tab-btn ${effectivePhase === 'pr1_migrate' ? 'active' : ''}`} onClick={() => setPhaseOverride('pr1_migrate')} disabled={!pr1}>
                PR #1 · Migrate
              </button>
              <button id="pr-tab-2" type="button" role="tab" aria-selected={effectivePhase === 'pr2_delete_shim'} aria-controls="pr-diff-panel" className={`tab-btn ${effectivePhase === 'pr2_delete_shim' ? 'active' : ''}`} onClick={() => setPhaseOverride('pr2_delete_shim')} disabled={!pr2}>
                PR #2 · Delete Shim
              </button>
            </div>
          </div>

          <div id="pr-diff-panel" role="tabpanel" aria-labelledby={effectivePhase === 'pr2_delete_shim' ? 'pr-tab-2' : 'pr-tab-1'}>
            {!activePr ? (
              <div className="empty-state">
                No Surgery PRs yet. In <strong>Live Control Plane</strong>, arm <strong>Act 1 · Structural Break (v2)</strong>, click <strong>Pay $49.99</strong>, then click <strong>Run Surgery PR #1</strong> — or press <strong>Run Guided Demo</strong>.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 15.5, fontWeight: 700, marginBottom: 4, color: 'var(--text-heading)' }}>{activePr.title}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Branch: {activePr.branch} · Mode: {activePr.mode}
                      {activePr.rollbackUntil ? ` · Rollback until: ${activePr.rollbackUntil.slice(0, 10)}` : ''}
                    </div>
                  </div>
                  <div className="controls-group">
                    <span className={`pill ${activePr.status === 'merged' ? 'pill-green' : 'pill-purple'}`}>{activePr.status.toUpperCase()}</span>
                    <button type="button" className="btn-quiet" onClick={() => void handleCopyDiff()}>{copiedId === activePr.prId ? '✓ Copied!' : 'Copy Diff'}</button>
                    <button type="button" className="btn-quiet" onClick={handleDownloadDiff}>Download .diff</button>
                  </div>
                </div>

                <div className="badge-row">
                  <span className={`pill ${activePr.checks.typecheckPassed ? 'pill-green' : 'pill-red'}`} title="Compiler confirms zero TypeScript errors in migrated app code">
                    tsc --noEmit: {activePr.checks.typecheckPassed ? 'PASS' : 'FAIL'}
                  </span>
                  <span className={`pill ${activePr.checks.antiGamingPassed ? 'pill-green' : 'pill-red'}`} title="Blocks shortcut hacks like @ts-ignore, skipped tests, or deleted assertions">
                    Anti-Gaming Gate: {activePr.checks.antiGamingPassed ? 'PASS' : 'FAIL'}
                  </span>
                  <span className={`pill ${activePr.checks.v2ContractPassed ? 'pill-green' : 'pill-red'}`} title="Replays migrated code against a real v2 vendor payload">
                    v2 Contract: {activePr.checks.v2ContractPassed ? 'PASS' : 'FAIL'}
                  </span>
                  <span className="pill pill-blue" title={activePr.phase === 'pr1_migrate' ? 'Old callers keep working safely until drained to 0%' : 'Temporary translation rule deleted permanently'}>
                    {activePr.phase === 'pr1_migrate' ? 'Dual-Mode Kept Active' : 'Zero Tech Debt'}
                  </span>
                </div>

                <div className="row-between">
                  <div className="file-chip-row">
                    {activePr.filesChanged.map((f) => <span key={f} className="file-chip">{f}</span>)}
                  </div>
                  <div className="controls-group tabular-nums">
                    <span className="diff-stat-add">+{addedCount}</span>
                    <span className="diff-stat-del">-{removedCount}</span>
                  </div>
                </div>

                <details className="drawer">
                  <summary className="drawer-summary"><span>Compiler &amp; Contract Verification Output</span><span className="mono">{activePr.checks.typecheckPassed ? '0 errors' : 'failed'}</span></summary>
                  <div className="drawer-body"><pre className="code-pre">{`${activePr.checks.typecheckOutput}\n\n${activePr.checks.v2ContractOutput}`}</pre></div>
                </details>

                <div className="diff-view" role="region" aria-label="Unified git diff">
                  {diffLines.map((line, idx) => {
                    const cls = line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@') ? 'diff-hunk' : line.startsWith('+') ? 'diff-add' : line.startsWith('-') ? 'diff-del' : 'diff-ctx';
                    return (
                      <div key={idx} className={`diff-row ${cls}`}>
                        <span className="diff-gutter tabular-nums" aria-hidden="true">{idx + 1}</span>
                        <span className="diff-line">{line || ' '}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
