import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readWeb = (rel: string) => readFileSync(resolve(process.cwd(), 'web/src', rel), 'utf8');
const readIndexHtml = () => readFileSync(resolve(process.cwd(), 'web/index.html'), 'utf8');

describe('UI/UX V2 — 20 Major Iterations (TDD Contracts)', () => {
  it('Iter 1: styles.css defines semantic text/code tokens, active press states, and prefers-reduced-motion', () => {
    const css = readWeb('styles.css');
    expect(css).toContain('--text-accent:');
    expect(css).toContain('--text-ok:');
    expect(css).toContain('--bg-code:');
    expect(css).toContain(':active');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });

  it('Iter 2: index.html has favicon + meta description and App.tsx exposes one real <h1> plus skip-link', () => {
    const html = readIndexHtml();
    expect(html).toContain('rel="icon"');
    expect(html).toContain('name="description"');
    const app = readWeb('App.tsx');
    expect(app).toContain('<h1');
    expect(app).toContain('skip-link');
    expect(app).toContain('#main-content');
  });

  it('Iter 3: App.tsx tracks live SSE connection state with reconnecting feedback', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('sseStatus');
    expect(app).toContain('reconnecting');
    expect(app).toContain('onopen');
  });

  it('Iter 4: App.tsx renders a loading skeleton and a dismissible error banner', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('aria-busy="true"');
    expect(app).toContain('skeleton');
    expect(app).toContain('Dismiss');
  });

  it('Iter 5: App.tsx surfaces shareable isolated session indicator with Copy Link', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('Copy Link');
    expect(app).toContain('SESSION_ID');
    expect(app).toContain('navigator.clipboard');
  });

  it('Iter 6: App.tsx wires WAI-ARIA tabpanel/aria-controls and keyboard navigation (arrows + 1/2/3)', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('aria-controls=');
    expect(app).toContain('role="tabpanel"');
    expect(app).toContain('ArrowRight');
    expect(app).toContain('ArrowLeft');
    expect(app).toContain("e.key === '1'");
  });

  it('Iter 7: PipelineHeader renders clickable nodes with SVG flow connectors', () => {
    const pipeline = readWeb('components/PipelineHeader.tsx');
    expect(pipeline).toContain('<svg');
    expect(pipeline).toContain('pipeline-connector');
    expect(pipeline).toContain('onFocusCheckout');
    expect(pipeline).toContain('onFocusInspector');
  });

  it('Iter 8: callerVersion state is lifted to App.tsx and CheckoutPanel supports custom amount/currency/phone', () => {
    const app = readWeb('App.tsx');
    const checkout = readWeb('components/CheckoutPanel.tsx');
    expect(app).toContain('callerVersion');
    expect(checkout).toContain('Custom Request');
    expect(checkout).toContain('customAmount');
    expect(checkout).toContain('customPhone');
  });

  it('Iter 9: CheckoutPanel offers 1-click Copy curl and distinct Shadow Mode visual framing', () => {
    const checkout = readWeb('components/CheckoutPanel.tsx');
    expect(checkout).toContain('Copy curl');
    expect(checkout).toContain('shadow-active');
    expect(checkout).toContain('SHADOW DRY-RUN');
  });

  it('Iter 10: CheckoutPanel renders a visual Before/After route & field diff without requiring <details> click', () => {
    const checkout = readWeb('components/CheckoutPanel.tsx');
    expect(checkout).toContain('transform-diff');
    expect(checkout).toContain('transform-arrow');
  });

  it('Iter 11: ControlPlanePanel computes dynamic anomaly copy per blocked kind instead of hardcoding 100x USD cents', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('describeBlockedAnomaly');
    expect(cp).toContain('semantic_epoch');
    expect(cp).toContain('semantic_error_envelope');
    expect(cp).toContain('x-airbag-blocked-kind');
  });

  it('Iter 12: ControlPlanePanel surfaces live p99OverheadMs latency and dynamic baseline leaf count', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('p99OverheadMs');
    expect(cp).toContain('leafCount');
    expect(cp).toMatch(/Object\.(keys|entries)\(baselineCohort\.leaves\)/);
    expect(cp).not.toContain('Seeded from 50 USD (~$49.99) + 50 JPY');
  });

  it('Iter 13: ControlPlanePanel adds event stream search, level counts, and expandable event metadata rows', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('eventSearch');
    expect(cp).toContain('selectedEventId');
    expect(cp).toContain('aria-expanded=');
    expect(cp).toContain('Clear filters');
  });

  it('Iter 14: ChaosPanel shows active scenario status badge and plain-English next-action micro-hint', () => {
    const chaos = readWeb('components/ChaosPanel.tsx');
    expect(chaos).toContain('mode-badge');
    expect(chaos).toContain('mode-hint');
  });

  it('Iter 15: SurgeryView shows diff line numbers, +/- line stats, file chips, and Download .diff', () => {
    const surgery = readWeb('components/SurgeryView.tsx');
    expect(surgery).toContain('diff-gutter');
    expect(surgery).toContain('Download .diff');
    expect(surgery).toContain('filesChanged');
    expect(surgery).not.toContain('useEffect(() => {');
  });

  it('Iter 16: SurgeryView renders a connected numbered phase rail (0..3) and collapsible tsc output', () => {
    const surgery = readWeb('components/SurgeryView.tsx');
    expect(surgery).toContain('phase-rail');
    expect(surgery).toContain('phase-num');
    expect(surgery).toContain('typecheckOutput');
  });

  it('Iter 17: OpsPanel replaces inline styling with semantic classes and adds Copy YAML + Refresh + dirty badge', () => {
    const ops = readWeb('components/OpsPanel.tsx');
    expect(ops).toContain('policy-editor');
    expect(ops).toContain('Copy YAML');
    expect(ops).toContain('Refresh');
    expect(ops).toContain('Unsaved changes');
    expect(ops).not.toContain("fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'");
  });

  it('Iter 18: OpsPanel adds Audit Log search, timestamp & masked actor columns, and Export JSON', () => {
    const ops = readWeb('components/OpsPanel.tsx');
    expect(ops).toContain('auditSearch');
    expect(ops).toContain('Export JSON');
    expect(ops).toContain('Actor');
    expect(ops).toContain('Time');
  });

  it('Iter 19: styles.css handles 320px/768px/1024px responsive layouts with clean diff scrolling & badge wrapping', () => {
    const css = readWeb('styles.css');
    expect(css).toContain('@media (max-width: 1024px)');
    expect(css).toContain('@media (max-width: 480px)');
    expect(css).toContain('.diff-row');
  });
});
