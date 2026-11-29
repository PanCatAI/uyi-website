import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { onRequest } from '../functions/api/creator/[[path]].js';

const site = 'https://portal.example';
const env = { UYI_API_ORIGIN: 'https://api.example' };
const call = (path, init) => onRequest({request:new Request(site + '/api/creator/' + path,init),env});

test('Creator login returns to portal and exchanges a browser-bound PKCE code',async t=>{
  assert.equal((await call('start',{method:'POST'})).status,403);
  const start=await call('start',{method:'POST',headers:{Origin:site}});
  const login=new URL(start.headers.get('Location'),site);
  const cookies=start.headers.getSetCookie();
  assert.ok(cookies.every(c=>c.includes('HttpOnly') && c.includes('Secure') && c.includes('SameSite=Lax')));
  const cookie=cookies.map(c=>c.split(';')[0]).join('; ');
  const callback=site+'/api/creator/callback';
  assert.equal(login.searchParams.get('redirect_uri'),callback);
  assert.equal(login.searchParams.get('client_id'),'uyi-creator-web');
  assert.equal((await call('callback?code=abc&state=mismatch',{headers:{cookie}})).headers.get('Location'),'/creator?error=login');
  const upstream=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,env.UYI_API_ORIGIN+'/v1/auth/token');
    assert.equal(options.body.get('redirect_uri'),callback);
    assert.equal(createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'),login.searchParams.get('code_challenge'));
    return Response.json({access_token:'test-access',refresh_token:'test-refresh',expires_in:900});
  });
  const end=await call('callback?code=abc&state='+login.searchParams.get('state'),{headers:{cookie}});
  assert.equal(upstream.mock.callCount(),1);assert.equal(end.headers.get('Location'),'/creator');
  assert.equal(await end.text(),'');assert.ok(end.headers.get('set-cookie').includes('access=test-access'));
  assert.ok(!end.headers.get('set-cookie').includes('test-refresh'));
});
test('account and key endpoints enforce same-origin writes and proxy only the revision',async t=>{
  const header={origin:site,cookie:'__Host-uyi-creator-access=test-access','Content-Type':'application/json'};
  assert.equal((await call('account')).status,401);
  assert.equal((await call('key',{method:'POST',headers:{...header,origin:'https://other.example'},body:'{}'})).status,403);
  assert.equal((await call('key',{method:'POST',headers:header,body:'{"revision":1,"allowance":1}'})).status,400);
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,env.UYI_API_ORIGIN+'/v1/creator/self/key');
    assert.equal(options.headers.get('Authorization'),'Bearer test-access');
    assert.equal(options.body,'{"revision":1}');
    return Response.json({secret:'test-only'},{status:201});
  });
  const result=await call('key',{method:'POST',headers:header,body:'{"revision":1}'});
  assert.equal(result.status,201);assert.equal(result.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await result.json(),{secret:'test-only'});
});

test('reveals only on explicit authenticated copy, without caching or a key mutation',async t=>{
  const headers={cookie:'__Host-uyi-creator-access=test-access','X-UYi-Copy-Key':'1'};
  assert.equal((await call('key',{headers:{cookie:headers.cookie}})).status,403);
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,env.UYI_API_ORIGIN+'/v1/creator/self/key');
    assert.equal(options.method,'GET');
    assert.equal(options.headers.get('authorization'),'Bearer test-access');
    return Response.json({secret:'fake-only'});
  });
  const r=await call('key',{headers});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.deepEqual(await r.json(),{secret:'fake-only'});
});
