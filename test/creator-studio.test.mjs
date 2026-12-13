import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/creator/[[path]].js';

const api = 'https://api-staging.uyi.live';
const cloud = 'http://127.0.0.1:18787';
const env = { UYI_API_ORIGIN: api, CREATOR_STUDIO_ORIGIN: cloud };
const id = 'a'.repeat(32);
const headers = { cookie: '__Host-uyi-creator-access=login-session', 'X-UYi-Studio': '1' };
const read = (path, cfg = env, init = {}) => onRequest({
  request: new Request('https://staging.uyi.live/api/creator/' + path, {headers, ...init}), env: cfg,
});

test('Studio is opt-in on staging, absent in production and never follows arbitrary origins', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  for (const cfg of [{ UYI_API_ORIGIN: api }, { ...env, UYI_API_ORIGIN: 'https://api.uyi.live' },
    { ...env, CREATOR_STUDIO_ORIGIN: 'https://api-staging.uyi.live/creator-studio.evil' }]) {
    assert.equal((await read('studio/jobs', cfg)).status, 404);
    assert.equal((await read('account', cfg)).headers.get('X-UYi-Studio'), null);
  }
  assert.equal((await read('account')).headers.get('X-UYi-Studio'), '1');
  assert.equal(upstream.mock.callCount(), 4);
});

test('rejects absent session, cross-site reads, invalid files and writes before dispatch', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  assert.equal((await read('studio/jobs', env, { headers: {} })).status, 401);
  assert.equal((await read('studio/jobs', env, { headers: {cookie: headers.cookie} })).status, 403);
  assert.equal((await read('studio/jobs', env, { method: 'POST' })).status, 405);
  for (const path of ['studio/artifacts/other/scene.glb','studio/artifacts/' + id + '/jobs.sqlite3',
    'studio/artifacts/' + id + '/%2fplan.png', 'studio/artifacts/' + id + '/plan.png/extra']) {
    assert.equal((await read(path)).status, 404);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('forwards the login session only and projects jobs onto a safe response', async t => {
  const grant = { bytes: 1, sha256: 'b'.repeat(64) };
  const upstream = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, cloud + '/portal/jobs');
    assert.deepEqual(Object.fromEntries(init.headers), { authorization: 'Bearer login-session' });
    assert.equal(init.redirect, 'manual');
    return Response.json({ jobs: [{ job_id: id, owner: 'private', artifacts: {
      'plan.png': { ...grant, path: 'private-path' }, 'private.zip': grant,
    }}], compute_ms: 300, storage_bytes: 1, secret: 'not-for-browser' });
  });
  const result = await read('studio/jobs?owner=other', env, { headers: { ...headers, Authorization: 'Bearer other' } });
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(await result.json(), { jobs: [{job_id:id,artifacts:{'plan.png':grant}}],compute_ms:300,storage_bytes:1 });
  assert.equal(upstream.mock.callCount(), 1);
});

test('downloads stay private and upstream errors and redirects are not proxied verbatim', async t => {
  const url = 'https://api-staging.uyi.live/creator-studio';
  const path = 'studio/artifacts/' + id + '/scene.glb';
  const cfg = { ...env, CREATOR_STUDIO_ORIGIN: url };
  let status = 200;
  t.mock.method(globalThis,'fetch',async (endpoint, init) => {
    assert.equal(endpoint, url + '/portal/artifacts/' + id + '/scene.glb');
    assert.equal(init.redirect, 'manual');
    return new Response(status === 200 ? 'gltf' : 'secret', { status, headers: { Location: 'https://evil.example' } });
  });
  const file = await read(path, cfg);
  assert.equal(file.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(file.headers.get('content-type'),'model/gltf-binary');
  assert.equal(await file.text(), 'gltf');
  for (status of [301, 401, 403, 404, 503]) {
    const denied = await read(path, cfg);
    assert.equal(denied.status, status === 301 ? 502 : status);
    assert.equal(denied.headers.has('location'), false);
    assert.doesNotMatch(await denied.text(), /secret/);
  }
});
