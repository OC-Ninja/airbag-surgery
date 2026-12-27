import { useEffect, useState } from 'react';
import { api } from '../api';
import type { ControlPlaneSnapshot } from '../types';

interface OpsPanelProps {
  snapshot: ControlPlaneSnapshot;
  busy: boolean;
  onPromoteRule: (endpoint: string) => void;
}

interface AuditSnapshot {
  integrity: { valid: boolean; checkedCount: number; brokenAtSeq?: number; reason?: string };
  entries: Array<{
    seq: number;
    timestamp: string;
    actor: string;
    action: string;
    target: string;
    outcome: string;
    hash: string;
  }>;
}

export function OpsPanel({ snapshot, busy, onPromoteRule }: OpsPanelProps) {
  const [policyYaml, setPolicyYaml] = useState('');
  const [policyDirty, setPolicyDirty] = useState(false);
  const [policyMsg, setPolicyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [audit, setAudit] = useState<AuditSnapshot | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState('');

  const loadOpsData = (forcePolicy = false) => {
    if (forcePolicy || !policyDirty) {
      void api
        .getPolicy()
        .then((res) => {
          setPolicyYaml(res.yaml);
          setPolicyDirty(false);
        })
        .catch((e) => setPolicyMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }));
    }
    void api
      .getAuditLog()
      .then((res) => {
        setAudit(res);
        setAuditError(null);
      })
      .catch((e) => setAuditError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(() => {
    loadOpsData(false);
  }, [snapshot.activeRules.length, snapshot.stagedRules.length, snapshot.pullRequests.length]);

  const handleSavePolicy = async () => {
    setPolicyMsg(null);
    try {
      await api.updatePolicy(policyYaml);
      setPolicyDirty(false);
      setPolicyMsg({ ok: true, text: 'Policy validated and applied live.' });
      loadOpsData(true);
    } catch (e) {
      setPolicyMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
      loadOpsData(false);
    }
  };

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(policyYaml);
      setCopiedYaml(true);
      setTimeout(() => setCopiedYaml(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleExportAuditJson = () => {
    if (!audit) return;
    const blob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airbag-audit-log.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const policyLocked = Boolean(snapshot.publicDemoReadonlyPolicy || snapshot.adminAuthRequired);
  const staged = snapshot.stagedRules ?? [];
  const lineCount = policyYaml ? policyYaml.split(/\r?\n/).length : 0;
  const q = auditSearch.trim().toLowerCase();
  const entries = (audit?.entries ?? []).filter((e) =>
    !q ? true : `${e.action} ${e.target} ${e.actor} ${e.outcome} ${e.hash}`.toLowerCase().includes(q)
  );

  return (
    <div className="ops-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <div className="step-kicker">Shadow Staging &amp; Rules</div>
            <h2 className="card-heading">Staged Shadow Rules ({staged.length})</h2>
            <p className="card-sub">Rules learned while in Shadow mode stay staged here until promoted</p>
          </div>
          <span className={`pill ${snapshot.proxyMode === 'shadow' ? 'pill-amber' : 'pill-green'}`}>
            {snapshot.proxyMode.toUpperCase()}
          </span>
        </div>

        {staged.length === 0 ? (
          <div className="plan-sub">
            No unpromoted shadow rules. Toggle <strong>Enforce Mode</strong> off in the top bar to observe drift in Shadow
            mode before enforcing.
          </div>
        ) : (
          staged.map((rule) => (
            <div key={rule.rule_id} className="plan-box">
              <div className="plan-name">{rule.endpoint} — <code>{rule.rule_id}</code></div>
              <pre className="code-pre">{JSON.stringify(rule.response_ops, null, 2)}</pre>
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => onPromoteRule(rule.endpoint)}
              >
                Promote to Enforce
              </button>
            </div>
          ))
        )}

        <hr className="card-divider" />

        <div className="row-between">
          <div>
            <label htmlFor="policy-yaml-editor" className="plan-name">
              Live Policy Editor (<code>airbag.policy.yaml</code>)
            </label>
            <div className="card-sub">Controls which fields Airbag may auto-heal vs. block</div>
          </div>
          <div className="controls-group">
            {policyDirty && <span className="pill pill-amber">Unsaved changes</span>}
            <button type="button" className="btn-quiet" onClick={() => void handleCopyYaml()}>
              {copiedYaml ? '✓ Copied' : 'Copy YAML'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || policyLocked}
              title={
                snapshot.adminAuthRequired
                  ? 'Policy editing requires Bearer AIRBAG_ADMIN_TOKEN via API.'
                  : snapshot.publicDemoReadonlyPolicy
                    ? 'Policy editing is locked on the shared public demo.'
                    : undefined
              }
              onClick={() => void handleSavePolicy()}
            >
              {snapshot.adminAuthRequired
                ? 'Admin Token Required'
                : snapshot.publicDemoReadonlyPolicy
                  ? 'Policy Locked (Demo)'
                  : 'Validate & Apply Policy'}
            </button>
          </div>
        </div>

        {policyLocked && (
          <div className="policy-warn-note">
            {snapshot.adminAuthRequired
              ? 'Protected mode: policy edits require Authorization: Bearer AIRBAG_ADMIN_TOKEN.'
              : 'Shared demo mode: policy editing is read-only unless AIRBAG_ADMIN_TOKEN is configured.'}
          </div>
        )}

        <textarea
          id="policy-yaml-editor"
          className="policy-editor"
          value={policyYaml}
          readOnly={policyLocked}
          onChange={(e) => {
            setPolicyYaml(e.target.value);
            setPolicyDirty(true);
          }}
          rows={17}
          spellCheck={false}
        />
        <div className="row-between">
          <span className="mono tabular-nums card-sub">{lineCount} lines · {policyYaml.length} chars</span>
          {policyMsg && (
            <span role="status" aria-live="polite" className={policyMsg.ok ? 'policy-status-ok' : 'policy-status-err'}>
              {policyMsg.text}
            </span>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <div className="step-kicker">Compliance &amp; Integrity</div>
            <h2 className="card-heading">Tamper-Evident Audit Log</h2>
            <p className="card-sub">SHA-256 hash chain persists across demo resets for full accountability</p>
          </div>
          <div className="controls-group">
            <span className={`pill ${auditError ? 'pill-red' : audit?.integrity.valid ? 'pill-green' : 'pill-red'}`}>
              {auditError
                ? 'ERROR'
                : audit
                  ? audit.integrity.valid
                    ? `CHAIN VERIFIED (${audit.integrity.checkedCount})`
                    : 'CHAIN TAMPERED'
                  : 'LOADING'}
            </span>
          </div>
        </div>

        <div className="row-between">
          <input
            type="search"
            className="input-ctrl"
            style={{ flex: 1, minWidth: 160 }}
            aria-label="Search audit log"
            placeholder="Filter by action, target, actor, outcome…"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
          />
          <div className="controls-group">
            <button type="button" className="btn-quiet" onClick={() => loadOpsData(false)}>
              Refresh
            </button>
            <button type="button" className="btn-quiet" disabled={!audit} onClick={handleExportAuditJson}>
              Export JSON
            </button>
          </div>
        </div>

        {auditError && (
          <div role="alert" className="policy-status-err">{auditError}</div>
        )}

        <div className="audit-scroll">
          <table className="audit-table" aria-label="Audit log entries">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Time</th>
                <th scope="col">Action</th>
                <th scope="col">Target</th>
                <th scope="col">Actor</th>
                <th scope="col">Outcome</th>
                <th scope="col">Hash</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="card-sub">
                    {auditSearch
                      ? 'No audit entries match your search.'
                      : 'No audit entries recorded yet. Mode switches, policy edits, shadow promotions, and PR #2 merges appear here.'}
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.seq}>
                    <td className="tabular-nums">{e.seq}</td>
                    <td className="tabular-nums mono audit-time">{e.timestamp.slice(11, 19)}</td>
                    <td><code>{e.action}</code></td>
                    <td className="audit-target">{e.target}</td>
                    <td className="mono">{e.actor}</td>
                    <td className={e.outcome === 'allowed' ? 'audit-outcome-ok' : 'audit-outcome-err'}>
                      {e.outcome === 'allowed' ? '✓ allowed' : `× ${e.outcome}`}
                    </td>
                    <td className="tabular-nums audit-hash">{e.hash.slice(0, 10)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
