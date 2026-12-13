// Manual, read-only. Run only after forwarding the staging Creator Cloud to 127.0.0.1:18787.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/creator/[[path]].js';

const [ownerFile, otherFile, project] = process.argv.slice(2);
if (!project) throw new Error('Expected owner session file, second session file and staging project name.');
const env = { UYI_API_ORIGIN: 'https://api-staging.uyi.live', CREATOR_STUDIO_ORIGIN: 'http://127.0.0.1:18787' };
async function reader(path) {
  const token = (await readFile(path, 'utf8')).trim();
  if (!/^[a-zA-Z0-9_-]{43}$/.test(token)) throw new Error('Expected a temporary UYi login session.');
  return async (route, expected = 200) => {
    const request = new Request('https://staging.uyi.live/api/creator/studio/' + route, {
      headers: { Cookie: '__Host-uyi-creator-access=' + token, 'X-UYi-Studio': '1' },
    });
    const response = await onRequest({ request, env });
    assert.equal(response.status, expected, 'Unexpected status for ' + route + ': ' + response.status);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    return response;
  };
}

const owner = await reader(ownerFile);
const other = await reader(otherFile);
const { jobs, compute_ms, storage_bytes } = await (await owner('jobs')).json();
const foreign = await (await other('jobs')).json();
const versions = jobs.filter(j => j.project === project && j.status === 'succeeded');
assert.ok(versions.length >= 2, 'Expected two saved versions');
const sizes = new Map(jobs.flatMap(j => Object.values(j.artifacts).map(f => [f.sha256, f.bytes])));
assert.equal(storage_bytes, [...sizes.values()].reduce((sum, bytes) => sum + bytes, 0));
assert.equal(compute_ms, jobs.reduce((sum, j) => sum + (j.compute_ms ?? 0), 0));
let downloads = 0;
for (const { job_id, artifacts } of versions) {
  assert.ok(!foreign.jobs.some(j => j.job_id === job_id));
  assert.equal(Object.keys(artifacts).length, 6);
  for (const [name, file] of Object.entries(artifacts)) {
    const route = 'artifacts/' + job_id + '/' + name;
    await other(route, 404);
    const bytes = Buffer.from(await (await owner(route)).arrayBuffer());
    assert.equal(bytes.length, file.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
    downloads++;
  }
}
console.log(JSON.stringify({ project, versions: versions.map(j => j.job_id), downloads, denied: downloads, compute_ms, storage_bytes }));
