import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../public/apply/app.js', import.meta.url), 'utf8');

// Execute the shipped client event handler with a mocked same-origin fetch.
// No browser credentials, application records or remote services are used.
function applicationClient(overrides = {}, responses = [{ success: true }]) {
  const calls = [], listeners = new Map();
  let requestCount = 0;
  const element = (values = {}) => ({ value: '', checked: false, hidden: false, textContent: '', dataset: {},
    addEventListener() {}, setCustomValidity() {}, focus() {}, ...values });
  const values = { email: ' creator@example.invalid ', macEnvironment: 'MacBook Air M2 / macOS 15',
    macConfirmed: '', creativeExperience: '3d', experienceDirection: 'studio', intent: '小物を制作して使い心地を確かめたいです。',
    xAccount: '', source: 'outreach', website: '', ...overrides };
  const fields = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, element({ name, value })]));
  fields.macConfirmed.checked = true;
  const form = { elements: { namedItem: name => fields[name] }, hidden: false,
    querySelectorAll: () => Object.values(fields), reportValidity: () => true,
    addEventListener: (name, callback) => listeners.set(name, callback), setAttribute() {} };
  const nodes = new Map(['application-submit', 'application-status', 'application-success',
    'success-title', 'success-email', 'success-studio-note'].map(id => [id, element()]));
  nodes.set('mac-application-form', form);
  nodes.get('application-submit').textContent = '申込みを送信する';
  vm.runInNewContext(script, {
    document: { getElementById: id => nodes.get(id) }, location: { search: '' }, URLSearchParams,
    crypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++requestCount).padStart(12, '0')}` },
    AbortController, setTimeout, clearTimeout,
    fetch: async (url, options) => {
      calls.push({ url, options, payload: JSON.parse(options.body) });
      const body = responses[Math.min(calls.length - 1, responses.length - 1)];
      return { ok: body.success === true, status: body.success ? 200 : 503, json: async () => body };
    },
  });
  return { fields, nodes, calls, submit: () => listeners.get('submit')({ preventDefault() {} }) };
}

test('one Studio preference retains backend-compatible direction and independent creative experience', async t => {
  for (const [creativeExperience, expected] of [['3d', 'studio_experienced'], ['other', 'studio_new'], ['none', 'studio_new']]) {
    await t.test(creativeExperience, async () => {
      const client = applicationClient({ creativeExperience });
      await client.submit();
      assert.equal(client.calls.length, 1);
      const { url, options, payload } = client.calls[0];
      assert.equal(url, '/api/subscribe');
      assert.equal(options.credentials, 'same-origin');
      assert.equal(payload.experienceDirection, expected);
      assert.equal(payload.creativeExperience, creativeExperience);
      assert.equal(payload.email, 'creator@example.invalid');
      assert.equal(payload.source, 'outreach');
      assert.match(client.nodes.get('success-studio-note').textContent, /体験希望も受け付けました/);
      assert.match(client.nodes.get('success-studio-note').textContent, /参加決定後/);
    });
  }
});

test('undecided and AI-space preferences remain distinct and do not become Studio requests', async t => {
  for (const direction of ['undecided', 'ai_space']) {
    await t.test(direction, async () => {
      const client = applicationClient({ experienceDirection: direction });
      await client.submit();
      assert.equal(client.calls[0].payload.experienceDirection, direction);
      const copy = client.nodes.get('success-studio-note').textContent;
      assert.doesNotMatch(copy, /体験希望も受け付けました/);
      assert.match(copy, direction === 'undecided' ? /説明を聞いてから/ : /利用は任意/);
      assert.match(copy, /申込み直す必要はありません/);
    });
  }
});

test('failed submission retries preserve the normalized payload identity; changed preference starts a new request', async () => {
  const client = applicationClient({}, [{ success: false }, { success: false }, { success: true }]);
  await client.submit();
  await client.submit();
  assert.deepEqual(client.calls[0].payload, client.calls[1].payload);
  assert.equal(client.nodes.get('mac-application-form').hidden, false);
  client.fields.experienceDirection.value = 'undecided';
  await client.submit();
  assert.notEqual(client.calls[1].payload.requestId, client.calls[2].payload.requestId);
  assert.equal(client.calls[2].payload.experienceDirection, 'undecided');
  assert.equal(client.nodes.get('mac-application-form').hidden, true);
});
