import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest as subscribe } from '../functions/api/subscribe.js';
import { onRequest as experience } from '../functions/api/experience.js';

const env = {
  UYI_WEBSITE_INTAKE_MODE: 'database',
  UYI_API_ORIGIN: 'https://api-staging.uyi.live',
  UYI_WEBSITE_INTAKE_TOKEN: 'fixture',
};
const email = 'signup@example.invalid';
const requestId = 'cd8dd485-018a-4cd3-b49d-896a2728b65b';
function submit(handler, path, input) {
  const origin = 'https://staging.uyi.live';
  const request = new Request(origin + path, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, requestId, language: 'ja', website: '', ...input }),
  });
  return handler({ request, env });
}

test('database intake sends the complete validated application or interest without Feishu bindings', async t => {
  const stored = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.toString(), env.UYI_API_ORIGIN + '/v1/website/signups/intake');
    assert.equal(init.headers.Authorization, 'Bearer fixture');
    const data = JSON.parse(init.body);
    stored.push(data);
    return Response.json({ requestId: data.requestId });
  });
  const form = { kind: 'mac_application', macConfirmed: true, macEnvironment: 'M3', creativeExperience: '3d',
    experienceDirection: 'studio_new', intent: '作ってみたい', xAccount: '', source: 'referral' };
  assert.equal((await submit(subscribe, '/api/subscribe', {})).status, 200);
  assert.equal((await submit(subscribe, '/api/subscribe', form)).status, 200);
  assert.deepEqual(stored, [{ kind: 'interest', email, requestId, language: 'ja' }, { ...form, email, requestId, language: 'ja' }]);
});

test('material supplement keeps the original report id, evidence URL and notes', async t => {
  const form = { kind: 'experience_supplement', originalReportId: '95825148-6bbc-43fd-b22a-522ac34fde13',
    recordLink: 'https://example.invalid/review', note: '補足' };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).origin, env.UYI_API_ORIGIN);
    const data = JSON.parse(init.body);
    for (const [key, value] of Object.entries(form)) assert.equal(data[key], value);
    return Response.json({ requestId: data.requestId });
  });
  assert.equal((await submit(experience, '/api/experience', form)).status, 200);
});

test('backend conflict or outage cannot succeed or trigger a provider fallback', async t => {
  for (const status of [409, 503]) {
    const fetch = t.mock.method(globalThis, 'fetch', async url => {
      assert.equal(new URL(url).origin, env.UYI_API_ORIGIN);
      return new Response(null, { status });
    });
    assert.equal((await submit(subscribe, '/api/subscribe', {})).status, status);
    assert.equal(fetch.mock.callCount(), 1);
    fetch.mock.restore();
  }
});

test('a missing or mismatched durable receipt cannot confirm signup', async t => {
  for (const data of [{}, { requestId: 'another-request' }]) {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(data));
    assert.equal((await submit(subscribe, '/api/subscribe', {})).status, 503);
    fetch.mock.restore();
  }
});
