import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const readWeb = (rel: string) => readFileSync(resolve(process.cwd(), 'web/src', rel), 'utf8');
const readIndexHtml = () => readFileSync(resolve(process.cwd(), 'web/index.html'), 'utf8');

describe('UI/UX V3 — Judge/Investor Clarity & Dual-Theme Overhaul (TDD Contracts)', () => {
  it('Iter 1: styles.css defines a complete light theme token set under [data-theme="light"]', () => {
    const css = readWeb('styles.css');
    expect(css).toContain('[data-theme="light"]');
    expect(css).toContain('--bg-inspector:');
    expect(css).toContain('--border-code:');
    expect(css).toContain('--text-heading:');
  });

  it('Iter 2: index.html seeds theme before paint via external CSP-safe script and App.tsx exposes persisted Light/Dark toggle', () => {
    const html = readIndexHtml();
    const themeScript = readFileSync(resolve(process.cwd(), 'web/public/theme-init.js'), 'utf8');
    expect(html).toContain('data-theme="light"');
    expect(html).toContain('src="/theme-init.js"');
    expect(themeScript).toContain('airbag-theme');
    const app = readWeb('App.tsx');
    expect(app).toContain('theme');
    expect(app).toContain('airbag-theme');
    expect(app).toContain('toggleTheme');
  });

  it('Iter 3: App.tsx includes a dismissible 5-second plain-English overview banner (Risk -> Rescue -> Cleanup)', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('hero-strip');
    expect(app).toContain('The Risk');
    expect(app).toContain('Instant Rescue');
    expect(app).toContain('Clean Cleanup');
    expect(app).toContain('Show overview');
  });

  it('Iter 4: App.tsx uses plain-English value subtitle and provides a "How it works" dialog/drawer', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('Stops bad charges');
    expect(app).toContain('How it works');
  });

  it('Iter 5: App.tsx displays a compact Real vs. Simulated transparency footer', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('trust-footer');
    expect(app).toContain('Simulated:');
    expect(app).toContain('Real:');
  });

  it('Iter 6: CheckoutPanel and ChaosPanel highlight the next recommended action button', () => {
    const checkout = readWeb('components/CheckoutPanel.tsx');
    const chaos = readWeb('components/ChaosPanel.tsx');
    expect(checkout).toContain('btn-recommended');
    expect(chaos).toContain('btn-recommended');
  });

  it('Iter 7: Run Guided Demo tracks numeric step progress (Step X of Y) with a progress bar', () => {
    const app = readWeb('App.tsx');
    expect(app).toContain('demoProgress');
    expect(app).toContain('Step ');
    expect(app).toContain('progress-bar');
  });

  it('Iter 8: ControlPlanePanel translates KPI labels into investor-readable outcomes', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('AI Cost / Req');
    expect(cp).toContain('Outages Prevented');
    expect(cp).toContain('Overcharges Stopped');
    expect(cp).toContain('No-Spec Fields');
  });

  it('Iter 9: ControlPlanePanel shows a live business-impact summary line once traffic flows', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('impact-strip');
    expect(cp).toContain('AI inference spent');
  });

  it('Iter 10: CheckoutPanel syncs plan amount/currency with active request and explains caller versions simply', () => {
    const checkout = readWeb('components/CheckoutPanel.tsx');
    expect(checkout).toContain('Old app code');
    expect(checkout).toContain('Updated app code');
    expect(checkout).toContain('displayPrice');
  });

  it('Iter 11: CheckoutPanel shows a plain-English Shadow Mode watch-only callout', () => {
    const checkout = readWeb('components/CheckoutPanel.tsx');
    expect(checkout).toContain('Watch-only mode:');
  });

  it('Iter 12: ControlPlanePanel Baseline tab shows a structured learned-field table before raw JSON', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('schema-table');
    expect(cp).toContain('Field');
    expect(cp).toContain('Format');
  });

  it('Iter 13: ControlPlanePanel empty states use calm call-to-action guidance class', () => {
    const cp = readWeb('components/ControlPlanePanel.tsx');
    expect(cp).toContain('empty-state');
  });

  it('Iter 14: ChaosPanel wraps the 8-row proof checklist in a collapsible <details> drawer', () => {
    const chaos = readWeb('components/ChaosPanel.tsx');
    expect(chaos).toContain('View 8 verification checks');
    expect(chaos).toContain('/ 8 verified');
  });

  it('Iter 15: ChaosPanel adds plain-English real-world tags on the 3 primary modes', () => {
    const chaos = readWeb('components/ChaosPanel.tsx');
    expect(chaos).toContain('Normal day');
    expect(chaos).toContain('Breaking update');
    expect(chaos).toContain('$4,999 instead of $49.99');
  });

  it('Iter 16: SurgeryView opens with a plain-English why-two-phase explainer strip', () => {
    const surgery = readWeb('components/SurgeryView.tsx');
    expect(surgery).toContain('surgery-intro');
    expect(surgery).toContain('temporary fix');
  });

  it('Iter 17: SurgeryView adds explanatory tooltips on PR verification badges', () => {
    const surgery = readWeb('components/SurgeryView.tsx');
    expect(surgery).toContain('title="Compiler confirms zero TypeScript errors');
    expect(surgery).toContain('title="Blocks shortcut hacks');
  });

  it('Iter 18: styles.css avoids raw hardcoded dark panel/code hexes in component rules', () => {
    const css = readWeb('styles.css');
    expect(css).not.toContain('background: #090f1b;');
    expect(css).not.toContain('border: 1px solid #18233a;');
  });

  it('Iter 19: styles.css includes a clean @media print stylesheet for faculty/judge handouts', () => {
    const css = readWeb('styles.css');
    expect(css).toContain('@media print');
    expect(css).toContain('break-inside: avoid');
  });
});
