// Creator Portal BFF. The browser never receives product tokens in a response body.
const prefix = '__Host-uyi-creator-';
const access = prefix + 'access';
const device = prefix + 'device';
const flow = prefix + 'flow';
const client = 'uyi-creator-web';
const routes = { start: ['POST'], callback: ['GET'], account: ['GET'], key: ['GET', 'POST', 'DELETE'], logout: ['POST'] };
const headers = () => new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
function error(code, status) {
  return Response.json({ error: code }, { status, headers: headers() });
}
function cookie(name, value, seconds) {
  return name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + seconds;
}
function readCookie(request, name) {
  const entry = (request.headers.get('Cookie') ?? '').split(';').map(pair => pair.trim()).find(pair => pair.startsWith(name + '='));
  return entry?.slice(name.length + 1) || '';
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function random() { return base64url(crypto.getRandomValues(new Uint8Array(32))); }
function redirect(location, cookies = []) {
  const result = headers();
  result.set('Location', location);
  cookies.forEach(value => result.append('Set-Cookie', value));
  return new Response(null, { status: 303, headers: result });
}
const studioOrigins = ['http://127.0.0.1:18787', 'https://api-staging.uyi.live/creator-studio'];
const fileTypes = {
  'plan.png': 'image/png', 'perspective.png': 'image/png',
  'scene.glb': 'model/gltf-binary', 'scene.blend': 'application/octet-stream',
  'verification.json': 'application/json', 'layout.json': 'application/json',
};

// Forward only the existing portal session. No key reveal, caller-supplied URL or owner ID.
async function studioRead(request, origin, route) {
  const match = /^studio\/artifacts\/([0-9a-f]{32})\/([a-z]+\.[a-z]+)$/.exec(route);
  if (route !== 'studio/jobs' && !(match && Object.hasOwn(fileTypes, match[2]))) return error('not_found', 404);
  if (request.method !== 'GET') return error('method_not_allowed', 405);
  const token = readCookie(request, access);
  if (!token) return error('unauthorized', 401);
  if (request.headers.get('X-UYi-Studio') !== '1') return error('forbidden', 403);
  const path = match ? '/artifacts/' + match[1] + '/' + match[2] : '/jobs';
  const result = await fetch(origin + '/portal' + path, {
    method: 'GET', headers: new Headers({ Authorization: 'Bearer ' + token }),
    redirect: 'manual', cache: 'no-store',
  });
  if (result.status !== 200) {
    const status = [401, 403, 404, 429, 503].includes(result.status) ? result.status : 502;
    return error(status === 401 ? 'unauthorized' : 'studio_unavailable', status);
  }
  const h = headers();
  h.set('Cache-Control', 'private, no-store');
  h.set('Content-Type', match ? fileTypes[match[2]] : 'application/json');
  if (match) {
    h.set('Content-Disposition', 'attachment; filename="' + match[2] + '"');
    return new Response(result.body, { headers: h });
  }
  // Return only fields consumed by the portal, never internal owner IDs or storage paths.
  const { jobs, storage_bytes, compute_ms } = await result.json();
  return Response.json({ storage_bytes, compute_ms, jobs: jobs.map(job => {
    const { job_id, project, created_at, status, base_version, compute_ms, error, artifacts } = job;
    const files = {};
    for (const name of Object.keys(fileTypes)) {
      if (artifacts[name]) files[name] = { bytes: artifacts[name].bytes, sha256: artifacts[name].sha256 };
    }
    return { job_id, project, created_at, status, base_version, compute_ms, error, artifacts: files };
  }) }, { headers: h });
}
async function handle({ request, env }) {
  const url = new URL(request.url);
  const route = url.pathname.slice('/api/creator/'.length);
  const studio = env.UYI_API_ORIGIN === 'https://api-staging.uyi.live' && studioOrigins.includes(env.CREATOR_STUDIO_ORIGIN);
  if (studio && route.startsWith('studio/')) return studioRead(request, env.CREATOR_STUDIO_ORIGIN, route);
  if (!Object.hasOwn(routes, route)) return error('not_found', 404);
  if (!routes[route].includes(request.method)) return error('method_not_allowed', 405);
  if (!['GET','HEAD'].includes(request.method) && request.headers.get('Origin') !== url.origin) return error('invalid_origin', 403);
  const origin = new URL(env.UYI_API_ORIGIN);
  if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/') return error('unavailable', 503);
  const callback = url.origin + '/api/creator/callback';
  if (route === 'start') {
    const state = random();
    const verifier = random();
    const oldDevice = readCookie(request, device);
    const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(oldDevice) ? oldDevice : crypto.randomUUID();
    const challenge = base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const params = new URLSearchParams({ client_id: client, device_id: id, platform: 'web', redirect_uri: callback, state,
      code_challenge: challenge, code_challenge_method: 'S256' });
    return redirect('/login?' + params, [cookie(flow, state + '.' + verifier, 600), cookie(device, id, 30 * 86400)]);
  }
  if (route === 'callback') {
    const [state, verifier] = readCookie(request, flow).split('.');
    const code = url.searchParams.get('code');
    if (!state || !verifier || !code || state !== url.searchParams.get('state')) {
      return redirect('/creator?error=login', [cookie(flow, '', 0)]);
    }
    const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: client, device_id: readCookie(request, device),
      redirect_uri: callback, code, code_verifier: verifier });
    const exchanged = await fetch(origin.origin + '/v1/auth/token', { method: 'POST', body, redirect: 'manual' });
    if (!exchanged.ok) return redirect('/creator?error=login', [cookie(flow, '', 0)]);
    const { access_token: token, expires_in: ttl } = await exchanged.json();
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]+$/.test(token) || !Number.isInteger(ttl) || ttl <= 0) return error('invalid_session', 502);
    return redirect('/creator', [cookie(flow, '', 0), cookie(access, token, ttl)]);
  }
  const token = readCookie(request, access);
  if (!token) return error('unauthorized', 401);
  const upstreamHeaders = new Headers({ Authorization: 'Bearer ' + token, Accept: 'application/json' });
  if (route === 'logout') {
    const result = await fetch(origin.origin + '/v1/auth/logout', { method: 'POST', headers: upstreamHeaders, redirect: 'manual' });
    if (!result.ok && result.status !== 401) return error('logout_failed', 502);
    const h = headers(); h.append('Set-Cookie', cookie(access, '', 0)); h.append('Set-Cookie', cookie(flow, '', 0));
    return new Response(null, { status: 204, headers: h });
  }
  let body;
  if (route === 'key' && request.method === 'GET' && request.headers.get('X-UYi-Copy-Key') !== '1' && request.headers.get('Origin') !== url.origin) return error('forbidden', 403);
  if (route === 'key' && request.method !== 'GET') {
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return error('invalid_request', 415);
    const input = await request.json().catch(() => null);
    if (!input || Object.keys(input).length !== 1 || !Number.isSafeInteger(input.revision) || input.revision < 0) return error('invalid_request', 400);
    body = JSON.stringify({ revision: input.revision });
    upstreamHeaders.set('Content-Type', 'application/json');
  }
  const result = await fetch(origin.origin + '/v1/creator/self' + (route === 'account' ? '' : '/' + route), {
    method: request.method, headers: upstreamHeaders, body, redirect: 'manual',
  });
  if (result.status >= 300 && result.status < 400) return error('unexpected_redirect', 502);
  const h = headers(); h.set('Content-Type', 'application/json');
  if (result.status === 401) h.append('Set-Cookie', cookie(access, '', 0));
  // Return the active environment's public API origin for SDK setup examples.
  h.set('X-UYi-API-Origin', origin.origin);
  if (studio && route === 'account' && result.ok) h.set('X-UYi-Studio', '1');
  return new Response(result.body, { status: result.status, headers: h });
}
export async function onRequest(context) {
  try { return await handle(context); }
  catch { return error('unavailable', 502); }
}
