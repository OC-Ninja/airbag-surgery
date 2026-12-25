import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createControlPlaneServer, type ControlPlaneHandle } from '../../src/server/index.js';

const BASE_POLICY_YAML = readFileSync(resolve(process.cwd(), 'airbag.policy.yaml'), 'utf8');

describe('Hackathon Readiness Fixes', () => {
  const handles: ControlPlaneHandle[] = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop()!.close();
    }
  });

  async function startServer(opts?: Parameters<typeof createControlPlaneServer>[0]) {
    const cp = await createControlPlaneServer({ vendorPort: 0, ...opts });
    await cp.app.listen({ port: 0, host: '127.0.0.1' });
    const addr = cp.app.server.address();
    if (typeof addr === 'object' && addr) {
      cp.url = `http://127.0.0.1:${addr.port}`;
    }
    handles.push(cp);
    return cp;
  }

  it('Task 1a: locks PUT /api/policy with 403 DEMO_POLICY_LOCKED when publicDemoReadonlyPolicy=true and adminToken is unset', async () => {
    const cp = await startServer({ publicDemoReadonlyPolicy: true });

    const getRes = await fetch(`${cp.url}/api/policy`);
    expect(getRes.status).toBe(200);

    const stateRes = await fetch(`${cp.url}/api/state`);
    const state = (await stateRes.json()) as { publicDemoReadonlyPolicy?: boolean };
    expect(state.publicDemoReadonlyPolicy).toBe(true);

    const putRes = await fetch(`${cp.url}/api/policy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ yaml: BASE_POLICY_YAML }),
    });
    expect(putRes.status).toBe(403);
    const errBody = (await putRes.json()) as { error: { code: string } };
    expect(errBody.error.code).toBe('DEMO_POLICY_LOCKED');
  });

  it('Task 1b: allows Bearer-authenticated PUT /api/policy when adminToken is configured alongside publicDemoReadonlyPolicy=true', async () => {
    const cp = await startServer({
      publicDemoReadonlyPolicy: true,
      adminToken: 'secret-admin-token-123',
    });

    const unauthPut = await fetch(`${cp.url}/api/policy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ yaml: BASE_POLICY_YAML }),
    });
    expect(unauthPut.status).toBe(401);

    const authPut = await fetch(`${cp.url}/api/policy`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret-admin-token-123',
      },
      body: JSON.stringify({ yaml: BASE_POLICY_YAML }),
    });
    expect(authPut.status).toBe(200);
    const body = (await authPut.json()) as { updated: boolean };
    expect(body.updated).toBe(true);
  });
});
