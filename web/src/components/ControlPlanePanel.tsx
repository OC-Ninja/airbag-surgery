import { useEffect, useState } from 'react';
import type { ControlPlaneSnapshot, ProxyEvent } from '../types';

interface Props {
  snapshot: ControlPlaneSnapshot;
}

type InspectorTab = 'shims' | 'blocked' | 'baseline';
type EventFilter = 'ALL' | 'SHIM' | 'BLOCK' | 'SURGERY';

function describeBlockedAnomaly(snapshot: ControlPlaneSnapshot): {
  headline: string;
  schemaBig: string;
  schemaDetail: string;
  airbagBig: string;
  airbagDetail: string;
} {
  const kind = snapshot.lastResponse?.headers['x-airbag-blocked-kind'] ?? '';
  const body = (snapshot.lastResponse?.body ?? null) as Record<string, unknown> | null;
  const errObj = body && typeof body.error === 'object' ? (body.error as { message?: string }) : null;
  const msg = errObj?.message ?? snapshot.issues[0]?.title ?? 'Payload violated learned runtime invariants.';

  if (kind.includes('semantic_epoch')) {
    return {
      headline: 'HTTP 200 Epoch Unit Jump — Why Schema Linters Miss This',
      schemaBig: 'VALID — 200 OK',
      schemaDetail: 'typeof created_at === "number"\nSilent s → ms timestamp shifts break billing dates',
      airbagBig: 'BLOCKED — EPOCH SHIFT',
      airbagDetail: `${msg}\nRefused to divide /1000 · No-Retry: true`,
    };
  }
  if (kind.includes('semantic_error_envelope')) {
    return {
      headline: 'HTTP 200 Wrapped Error Envelope — Silent Failure Guard',
      schemaBig: 'VALID — HTTP 200',
      schemaDetail: 'status === 200 fools retry/circuit-breakers\nTreats declined charge as success',
      airbagBig: 'BLOCKED — 200 {error}',
      airbagDetail: `${msg}\nConverted to HTTP 422 · No-Retry: true`,
    };
  }
  if (kind.includes('duplicate_key')) {
    return {
      headline: 'Duplicate JSON Keys — Parser Differential Guard',
      schemaBig: 'AMBIGUOUS JSON',
      schemaDetail: 'Two parsers can read different amount values\nfrom duplicate object keys',
      airbagBig: 'BLOCKED — DUPLICATE KEY',
      airbagDetail: `${msg}\nFail-closed HTTP 422 · No-Retry: true`,
    };
  }
  if (kind.includes('ambiguous') || snapshot.vendorMode === 'v2_ambiguous') {
    return {
      headline: 'Ambiguous Field Rename — Refused to Guess',
      schemaBig: 'TWO CANDIDATES',
      schemaDetail: 'Multiple phone-shaped fields appeared at once\nAuto-picking risks misrouting SMS/OTPs',
      airbagBig: 'BLOCKED — AMBIGUOUS',
      airbagDetail: `${msg}\nEscalated for human review · No-Retry: true`,
    };
  }
  return {
    headline: 'HTTP 200 Semantic “Ghost Bug” — Why Schema Linters Miss This',
    schemaBig: 'VALID — 200 OK',
    schemaDetail: 'typeof amount === "number"\nWould silently mis-scale charge magnitude',
    airbagBig: 'BLOCKED — MAGNITUDE SHIFT',
    airbagDetail: `${msg}\nRefused to guess /100 · No-Retry: true`,
  };
}

export function ControlPlanePanel({ snapshot }: Props) {
  const { trafficStats, activeRules, retiredRules, issues, events, baselineCohort } = snapshot;
  const activeRule = activeRules[0] ?? retiredRules[0]?.rule;
  const latestIssue = issues[0];
  const hasBlock =
    snapshot.act === 'ACT_2_SEMANTIC_BLOCKED' ||
    trafficStats.blockedRequests > 0 ||
    Boolean(snapshot.lastResponse?.blocked);

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('baseline');
  const [eventFilter, setEventFilter] = useState<EventFilter>('ALL');
  const [eventSearch, setEventSearch] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  useEffect(() => {
    if (snapshot.lastResponse?.blocked) {
      setInspectorTab('blocked');
    } else if (activeRules.length > 0) {
      setInspectorTab('shims');
    } else {
      setInspectorTab('baseline');
    }
  }, [snapshot.lastResponse?.blocked, activeRules.length, snapshot.act]);

  const counts = {
    ALL: events.length,
    SHIM: events.filter((e) => e.level === 'SHIM').length,
    BLOCK: events.filter((e) => e.level === 'BLOCK').length,
    SURGERY: events.filter((e) => e.level === 'SURGERY' || e.level === 'DRAIN').length,
  };

  const q = eventSearch.trim().toLowerCase();
  const filteredEvents = events.filter((ev: ProxyEvent) => {
    const levelOk =
      eventFilter === 'ALL'
        ? true
        : eventFilter === 'SURGERY'
          ? ev.level === 'SURGERY' || ev.level === 'DRAIN'
          : ev.level === eventFilter;
    if (!levelOk) return false;
    if (!q) return true;
    return `${ev.level} ${ev.stage} ${ev.message}`.toLowerCase().includes(q);
  });

  const anomaly = describeBlockedAnomaly(snapshot);
  const leafCount = baselineCohort ? Object.keys(baselineCohort.leaves).length : 0;

  return (
    <section className="card" aria-label="Airbag + Surgery Control Plane">
      <div className="card-header">
        <div>
          <div className="step-kicker">Step 2 · Proxy Defense</div>
          <h2 className="card-heading">Airbag Control Plane (Live SSE)</h2>
          <p className="card-sub">Learns healthy JSON baselines without OpenAPI; never calls an LLM on requests</p>
        </div>
        <span className="status-badge">
          <span className="status-dot dot-green" aria-hidden="true" />
          <span>HOT PATH: 0 LLM</span>
        </span>
      </div>

      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">LLM Calls / Req</div>
          <div className="kpi-value kpi-green tabular-nums">{trafficStats.llmCallsInHotPath}</div>
          <div className="kpi-hint">p99: {trafficStats.p99OverheadMs.toFixed(2)} ms</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Shims</div>
          <div className="kpi-value kpi-blue tabular-nums">{activeRules.length}</div>
          <div className="kpi-hint">
            {retiredRules.length > 0
              ? `${retiredRules.length} retired`
              : trafficStats.shimmedRequests > 0
                ? `${trafficStats.shimmedRequests} reqs healed`
                : 'Auto-heals'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Blocked</div>
          <div className={`kpi-value tabular-nums ${trafficStats.blockedRequests > 0 ? 'kpi-red' : ''}`}>
            {trafficStats.blockedRequests}
          </div>
          <div className="kpi-hint">
            {trafficStats.blockedRequests > 0 ? `${trafficStats.blockedRequests} reqs stopped` : 'Unsafe shifts'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Baseline</div>
          <div className="kpi-value kpi-amber tabular-nums" style={{ fontSize: 16 }}>
            {baselineCohort ? `${baselineCohort.sampleCount} reqs` : '—'}
          </div>
          <div className="kpi-hint">{baselineCohort ? `${leafCount} fields · no spec` : 'Seeding'}</div>
        </div>
      </div>

      <div className="inspector-box">
        <div className="row-between">
          <div className="card-title">Runtime Inspector</div>
          <div className="tab-bar" role="tablist" aria-label="Runtime inspector tabs">
            <button
              id="insp-tab-shims"
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'shims'}
              aria-controls="insp-panel-body"
              className={`tab-btn ${inspectorTab === 'shims' ? 'active' : ''}`}
              onClick={() => setInspectorTab('shims')}
            >
              Active Shims ({activeRules.length})
            </button>
            <button
              id="insp-tab-blocked"
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'blocked'}
              aria-controls="insp-panel-body"
              className={`tab-btn ${inspectorTab === 'blocked' ? 'active' : ''}`}
              onClick={() => setInspectorTab('blocked')}
            >
              Blocked Anomalies ({trafficStats.blockedRequests})
            </button>
            <button
              id="insp-tab-baseline"
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'baseline'}
              aria-controls="insp-panel-body"
              className={`tab-btn ${inspectorTab === 'baseline' ? 'active' : ''}`}
              onClick={() => setInspectorTab('baseline')}
            >
              Baseline Schema
            </button>
          </div>
        </div>

        <div id="insp-panel-body" role="tabpanel" aria-labelledby={`insp-tab-${inspectorTab}`}>
          {inspectorTab === 'blocked' ? (
            hasBlock ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="card-title" style={{ color: 'var(--text-err)' }}>{anomaly.headline}</div>
                <div className="compare-grid">
                  <div className="compare-card compare-schema">
                    <div className="compare-head compare-head-warn">JSON Schema / oasdiff Says:</div>
                    <div className="compare-big compare-big-warn">{anomaly.schemaBig}</div>
                    <div className="mono" style={{ fontSize: 11.5, whiteSpace: 'pre-line' }}>{anomaly.schemaDetail}</div>
                  </div>
                  <div className="compare-card compare-airbag">
                    <div className="compare-head compare-head-err">Airbag Guard Says:</div>
                    <div className="compare-big compare-big-err">{anomaly.airbagBig}</div>
                    <div className="mono" style={{ fontSize: 11.5, whiteSpace: 'pre-line' }}>{anomaly.airbagDetail}</div>
                  </div>
                </div>
                {latestIssue && (
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    Deduplicated {latestIssue.mode === 'github' ? 'GitHub' : 'Local'} Issue #{latestIssue.number}:{' '}
                    <strong>{latestIssue.title}</strong> (occurrences={latestIssue.occurrences})
                  </div>
                )}
                {snapshot.lastResponse?.blocked && (
                  <details className="drawer">
                    <summary className="drawer-summary">Inspect Raw Guard Payload</summary>
                    <div className="drawer-body">
                      <pre className="code-pre">{JSON.stringify(snapshot.lastResponse.body, null, 2)}</pre>
                    </div>
                  </details>
                )}
              </div>
            ) : (
              <div className="plan-sub">
                No blocked anomalies yet. Trigger <strong>Act 2 · Silent 100× Bug</strong> and click{' '}
                <strong>Pay $49.99</strong> to see how Airbag catches HTTP 200 semantic shifts.
              </div>
            )
          ) : inspectorTab === 'shims' ? (
            activeRule ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="row-between">
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-ok)' }}>
                    {retiredRules.length > 0 && activeRules.length === 0
                      ? 'Retired Temporary Shim (Archived for 14d Rollback)'
                      : 'Active 6-Op Deterministic Shim (0 LLM Tokens / Req)'}
                  </span>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>{activeRule.rule_id}</span>
                </div>
                <div className="plan-sub">
                  Route: <code>{activeRule.endpoint}</code> → <code>{activeRule.route_rewrite?.to_path ?? 'same path'}</code> ·{' '}
                  Dual-mode header: <code>{activeRule.capability_header}: v2</code>
                </div>
                <details className="drawer" open>
                  <summary className="drawer-summary">Inspect Compiled 6-Op DSL Rule (YAML/JSON)</summary>
                  <div className="drawer-body">
                    <pre className="code-pre">
{JSON.stringify(
  {
    rule_id: activeRule.rule_id,
    endpoint: activeRule.endpoint,
    route_rewrite: activeRule.route_rewrite,
    capability_header: activeRule.capability_header,
    response_ops: activeRule.response_ops,
    bigint_safe: activeRule.bigint_safe,
    expires_after_zero_v1_days: activeRule.expires_after_zero_v1_days,
    pending_retirement: activeRule.pending_retirement ?? false,
  },
  null,
  2
)}
                    </pre>
                  </div>
                </details>
              </div>
            ) : (
              <div className="plan-sub">
                No active shim compiled yet. Arm <strong>Act 1 · Structural Break</strong> in Step 3 and click{' '}
                <strong>Pay $49.99</strong> to synthesize a deterministic rule.
              </div>
            )
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Baseline Learned Without an OpenAPI Spec</div>
              <div className="plan-sub">
                {baselineCohort
                  ? `Cohort "${baselineCohort.cohortId}" learned from ${baselineCohort.sampleCount} healthy sample(s) across ${leafCount} flattened fields — stratified by currency so valid scales never cause false alarms.`
                  : 'Waiting for baseline traffic samples to freeze the initial cohort.'}
              </div>
              <details className="drawer">
                <summary className="drawer-summary">Inspect Baseline Cohort &amp; Last Response JSON</summary>
                <div className="drawer-body">
                  <pre className="code-pre">
{JSON.stringify(
  snapshot.lastResponse?.body ?? baselineCohort?.leaves ?? { status: 'no_samples_yet' },
  null,
  2
)}
                  </pre>
                </div>
              </details>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className="row-between">
          <div className="card-title">Live Event Stream ({filteredEvents.length})</div>
          <div className="filter-row" role="group" aria-label="Filter events">
            {(['ALL', 'SHIM', 'BLOCK', 'SURGERY'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`filter-pill ${eventFilter === lvl ? 'active' : ''}`}
                onClick={() => setEventFilter(lvl)}
              >
                {lvl === 'ALL' ? 'All' : lvl === 'SHIM' ? 'Shims' : lvl === 'BLOCK' ? 'Blocked' : 'Surgery'} ({counts[lvl]})
              </button>
            ))}
          </div>
        </div>
        <input
          type="search"
          className="input-ctrl"
          aria-label="Search live events"
          placeholder="Search events (e.g. shim, 422, worktree, v2)…"
          value={eventSearch}
          onChange={(e) => setEventSearch(e.target.value)}
        />
        <div className="log-feed">
          {filteredEvents.length === 0 && (
            <div className="row-between" style={{ padding: 6 }}>
              <span className="plan-sub">
                {events.length === 0 ? 'Waiting for live traffic…' : 'No events match the active filter/search.'}
              </span>
              {(eventFilter !== 'ALL' || eventSearch) && (
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() => { setEventFilter('ALL'); setEventSearch(''); }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
          {[...filteredEvents].reverse().map((ev) => {
            const expanded = selectedEventId === ev.id;
            return (
              <div key={ev.id} className={`log-entry ${expanded ? 'expanded' : ''}`}>
                <button
                  type="button"
                  className="log-row"
                  aria-expanded={expanded}
                  onClick={() => setSelectedEventId(expanded ? null : ev.id)}
                >
                  <span className="log-time tabular-nums">{ev.timestamp.slice(11, 19)}</span>
                  <span className={`log-tag tag-${ev.level}`}>{ev.level}</span>
                  <span className="log-msg">{ev.message}</span>
                </button>
                {expanded && (
                  <div className="log-detail">
                    <pre className="code-pre">
                      {JSON.stringify(
                        { id: ev.id, stage: ev.stage, level: ev.level, timestamp: ev.timestamp, ...(ev.metadata ? { metadata: ev.metadata } : {}) },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
