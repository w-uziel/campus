import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as jose from 'jose';

const require = createRequire(import.meta.url);
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, {
    exports, require(id) {
      if (id === 'server-only') return {};
      if (id === 'jose') return jose;
      if (id.startsWith('@/')) return load(id.slice(2) + '.ts');
      if (id.startsWith('.')) return load(path.resolve(path.dirname(file), id) + '.ts');
      return require(id);
    },
    process, fetch: (...args) => globalThis.fetch(...args), Request, Response, URL, URLSearchParams, Headers, Buffer, AbortSignal, Uint8Array, Date,
  }, { filename: file });
  return exports;
}
const { initiate, complete, currentSession, flowCookie } = load('lib/lti/auth.ts');
const { CLAIM, ISSUER, SESSION_COOKIE, getConfig } = load('lib/lti/config.ts');
const { digest, createStore } = load('lib/lti/store.ts');
const { parameters } = load('lib/lti/http.ts');
const config = { origin: 'https://schoolview.us', clientId: 'test-client', deployments: ['test-deployment'], redisUrl: 'https://redis.example', redisToken: 'test-only', callback: 'https://schoolview.us/lti/callback', target: 'https://schoolview.us/lti/launch' };
const { publicKey, privateKey } = await jose.generateKeyPair('RS256');
const jwk = { ...await jose.exportJWK(publicKey), kid: 'schoology-test', alg: 'RS256', use: 'sig' };
const keys = jose.createLocalJWKSet({ keys: [jwk] });
function memoryStore() {
  const records = new Map();
  return {
    records,
    async get(key) { const record = records.get(key); return record && record.expires > Date.now() ? record.value : null; },
    async put(key, value, ttl) { if (await this.get(key) !== null) return false; records.set(key, { value, expires: Date.now() + ttl * 1000 }); return true; },
    async consume(key, expected) { const record = records.get(key); if (!record || record.expires <= Date.now() || record.value !== expected) return false; records.delete(key); return true; },
    async delete(key) { records.delete(key); },
  };
}
async function start(overrides = {}) {
  const store = memoryStore();
  const response = await initiate(new URLSearchParams({ iss: ISSUER, client_id: config.clientId, login_hint: 'opaque-login-hint', target_link_uri: config.target, lti_message_hint: 'opaque-message-hint', ...overrides }), config, store);
  const url = new URL(response.headers.get('location'));
  const state = url.searchParams.get('state'), nonce = url.searchParams.get('nonce');
  const browserCookie = response.headers.get('set-cookie').split(';')[0];
  return { store, response, url, state, nonce, browserCookie };
}
async function token(flow, overrides = {}, signingKey = privateKey, algorithm = 'RS256') {
  const now = Math.floor(Date.now()/1000);
  return new jose.SignJWT({ iss: ISSUER, aud: config.clientId, sub: 'test-user', iat: now, exp: now + 120, nonce: flow.nonce, [`${CLAIM}version`]: '1.3.0', [`${CLAIM}message_type`]: 'LtiResourceLinkRequest', [`${CLAIM}deployment_id`]: 'test-deployment', [`${CLAIM}target_link_uri`]: config.target, [`${CLAIM}resource_link`]: { id: 'resource-123' }, [`${CLAIM}roles`]: ['http://purl.imsglobal.org/vocab/lis/v2/membership#Learner'], ...overrides }).setProtectedHeader({ alg: algorithm, kid: 'schoology-test' }).sign(signingKey);
}
function callback(flow, jwt, cookie = flow.browserCookie) {
  return complete(new Request(config.callback, { method: 'POST', headers: { cookie } }), new URLSearchParams({ state: flow.state, id_token: jwt }), config, flow.store, keys);
}

test('OIDC redirect pins platform, callback, scope, state, nonce, browser binding and cookie security', async () => {
  const f = await start();
  assert.equal(f.response.status, 303);
  assert.equal(f.url.origin, 'https://lti-service.svc.schoology.com');
  for (const [key, value] of Object.entries({ scope:'openid', response_type:'id_token', response_mode:'form_post', prompt:'none', redirect_uri:config.callback, client_id:config.clientId, lti_message_hint:'opaque-message-hint' })) assert.equal(f.url.searchParams.get(key), value);
  assert.match(f.state, /^[\w-]{43}$/); assert.notEqual(f.state, f.nonce);
  assert.match(f.response.headers.get('set-cookie'), /Secure; HttpOnly; SameSite=None; Partitioned/);
  assert.equal(f.response.headers.get('cache-control'), 'no-store, private, max-age=0');
});
test('valid signed launch establishes an opaque session and duplicate/concurrent callbacks fail', async () => {
  const f = await start(), jwt = await token(f);
  const results = await Promise.allSettled([callback(f, jwt), callback(f, jwt)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const success = results.find(r => r.status === 'fulfilled').value;
  assert.equal(success.status, 303); assert.equal(success.headers.get('location'), config.target);
  const sessionCookie = success.headers.getSetCookie().find(c => c.startsWith(SESSION_COOKIE + '=')).split(';')[0];
  assert.ok(!sessionCookie.includes('test-user'));
  const session = await currentSession(new Request(config.target, { headers: { cookie: sessionCookie } }), config, f.store);
  assert.equal(session.subject, 'test-user'); assert.equal(session.deploymentId, 'test-deployment');
  await assert.rejects(callback(f, jwt));
  await f.store.delete(`session:${digest(sessionCookie.split('=')[1])}`);
  assert.equal(await currentSession(new Request(config.target, { headers: { cookie: sessionCookie } }), config, f.store), null);
});
test('rejects issuer, audience, azp, nonce, deployment, target, message, version, subject, roles and timing violations', async () => {
  const now = Math.floor(Date.now()/1000);
  const invalid = [
    {iss:'https://attacker.example'}, {aud:'other-client'}, {azp:'other-client'}, {aud:[config.clientId,'other-client']}, {nonce:'wrong'},
    {[`${CLAIM}deployment_id`]:'unapproved'}, {[`${CLAIM}target_link_uri`]:'https://attacker.example'},
    {[`${CLAIM}message_type`]:'LtiDeepLinkingRequest'}, {[`${CLAIM}version`]:'1.1.0'},
    {sub:''}, {sub:undefined}, {iat:undefined}, {exp:undefined}, {nonce:undefined}, {iat:now+60}, {iat:now-400}, {exp:now-20}, {exp:now},
    {[`${CLAIM}roles`]:[]}, {[`${CLAIM}roles`]:[42]}, {[`${CLAIM}resource_link`]:{}},
  ];
  for (const overrides of invalid) { const f = await start(); await assert.rejects(callback(f, await token(f, overrides)), JSON.stringify(overrides)); }
  const f = await start();
  assert.equal((await callback(f, await token(f, { aud:[config.clientId,'other'], azp:config.clientId })) ).status,303);
});
test('rejects a forged signature and algorithm confusion', async () => {
  const other = await jose.generateKeyPair('RS256');
  let f = await start(); await assert.rejects(callback(f, await token(f, {}, other.privateKey)));
  f = await start(); await assert.rejects(callback(f, await token(f, {}, new Uint8Array(32), 'HS256')));
  f = await start(); const jwt = await token(f); const parts = jwt.split('.'); parts[1] = Buffer.from(JSON.stringify({sub:'attacker'})).toString('base64url'); await assert.rejects(callback(f, parts.join('.')));
});
test('rejects missing/mismatched/duplicate browser cookies, expired state, random state and cross-transaction replay', async () => {
  const f = await start(), jwt = await token(f);
  await assert.rejects(callback(f, jwt, ''));
  await assert.rejects(callback(f, jwt, `${flowCookie(f.state)}=${'x'.repeat(43)}`));
  await assert.rejects(callback(f, jwt, `${f.browserCookie}; ${f.browserCookie}`));
  const other = await start(); await assert.rejects(callback(other, jwt));
  f.store.records.get(`state:${digest(f.state)}`).expires = 0;
  await assert.rejects(callback(f, jwt));
});
test('login rejects untrusted issuer, client, target, deployment and ambiguous parameters before storing state', async () => {
  for (const values of [{iss:'https://attacker.example'}, {client_id:'other'}, {target_link_uri:'https://attacker.example'}, {lti_deployment_id:'other'}]) await assert.rejects(start(values));
  const params = new URLSearchParams({ iss:ISSUER, login_hint:'hint', target_link_uri:config.target }); params.append('iss',ISSUER);
  await assert.rejects(initiate(params, config, memoryStore()));
});
test('REST store sends authenticated commands, atomically compares/deletes, and fails closed', async () => {
  const original = globalThis.fetch, commands = [];
  try {
    globalThis.fetch = async (url, options) => { assert.equal(url,config.redisUrl); assert.equal(options.headers.Authorization,`Bearer ${config.redisToken}`); assert.equal(options.redirect,'error'); const command = JSON.parse(options.body); commands.push(command); return Response.json({result:command[0]==='SET'?'OK':command[0]==='EVAL'?1:null}); };
    const store = createStore(config);
    assert.equal(await store.put('state:test','record',300),true);
    assert.equal(await store.consume('state:test','record'),true);
    assert.equal(commands[1][0],'EVAL'); assert.match(commands[1][1], /GET.*DEL/);
    assert.deepEqual(commands[0].slice(3),['EX',300,'NX']);
    globalThis.fetch = async () => Response.json({error:'secret upstream detail'});
    await assert.rejects(store.get('state:test'), error => error.status===503 && !error.message.includes('secret'));
    globalThis.fetch = async () => { throw new Error('secret'); };
    await assert.rejects(store.put('x','y',300), error => error.status===503);
  } finally { globalThis.fetch = original; }
});
test('input parser limits streamed bodies and rejects non-form payloads', async () => {
  await assert.rejects(parameters(new Request(config.callback,{method:'POST',headers:{'content-type':'application/json'},body:'{}'})),error=>error.status===415);
  await assert.rejects(parameters(new Request(config.callback,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:'x'.repeat(65537)})),error=>error.status===413);
});
test('missing deployment configuration fails closed and logout rejects cross-origin requests', async () => {
  assert.throws(()=>getConfig(),error=>error.status===503);
  const saved = {...process.env};
  try {
    Object.assign(process.env,{LTI_ORIGIN:config.origin,SCHOOLOGY_LTI_CLIENT_ID:config.clientId,SCHOOLOGY_LTI_DEPLOYMENT_IDS:'test-deployment',UPSTASH_REDIS_REST_URL:config.redisUrl,UPSTASH_REDIS_REST_TOKEN:config.redisToken});
    const response = await load('app/lti/logout/route.ts').POST(new Request(config.origin+'/lti/logout',{method:'POST',headers:{origin:'https://attacker.example'}}));
    assert.equal(response.status,403);
    assert.equal(await currentSession(new Request(config.target,{headers:{cookie:`${SESSION_COOKIE}=${'x'.repeat(43)}`}}),config,memoryStore()),null);
  } finally { for(const key of Object.keys(process.env)) if(!(key in saved)) delete process.env[key]; Object.assign(process.env,saved); }
});

test('session expiry, tampering and deployment revocation remove authentication', async () => {
  const f = await start(), response = await callback(f, await token(f));
  const sessionCookie = response.headers.getSetCookie().find(c=>c.startsWith(SESSION_COOKIE+'=')).split(';')[0];
  const request = new Request(config.target,{headers:{cookie:sessionCookie}});
  assert.equal(await currentSession(request,{...config,deployments:['different-deployment']},f.store),null);
  assert.equal(await currentSession(new Request(config.target,{headers:{cookie:sessionCookie.slice(0,-1)+'!'}}),config,f.store),null);
  const key = `session:${digest(sessionCookie.split('=')[1])}`;
  const record = f.store.records.get(key);
  const value = JSON.parse(record.value); value.expiresAt = 0; record.value = JSON.stringify(value);
  assert.equal(await currentSession(request,config,f.store),null);
});
test('successful reauthentication rotates and revokes the old browser session', async () => {
  const f = await start(), first = await callback(f,await token(f));
  const oldCookie = first.headers.getSetCookie().find(c=>c.startsWith(SESSION_COOKIE+'=')).split(';')[0];
  const secondStart = await initiate(new URLSearchParams({iss:ISSUER,login_hint:'hint',target_link_uri:config.target}),config,f.store);
  const url = new URL(secondStart.headers.get('location'));
  const next = {...f,state:url.searchParams.get('state'),nonce:url.searchParams.get('nonce'),browserCookie:secondStart.headers.get('set-cookie').split(';')[0]};
  const second = await callback(next,await token(next),next.browserCookie+'; '+oldCookie);
  assert.equal(second.status,303);
  assert.equal(await currentSession(new Request(config.target,{headers:{cookie:oldCookie}}),config,f.store),null);
});
test('logout revokes the server record, clears the cookie and refuses GET', async () => {
  const saved = {...process.env}, original = globalThis.fetch;
  try {
    Object.assign(process.env,{LTI_ORIGIN:config.origin,SCHOOLOGY_LTI_CLIENT_ID:config.clientId,SCHOOLOGY_LTI_DEPLOYMENT_IDS:'test-deployment',UPSTASH_REDIS_REST_URL:config.redisUrl,UPSTASH_REDIS_REST_TOKEN:config.redisToken});
    const commands = [];
    globalThis.fetch = async (_url,options) => { commands.push(JSON.parse(options.body)); return Response.json({result:1}); };
    const route = load('app/lti/logout/route.ts'); assert.equal(route.GET,undefined);
    const response = await route.POST(new Request(config.origin+'/lti/logout',{method:'POST',headers:{origin:config.origin,cookie:`${SESSION_COOKIE}=${'a'.repeat(43)}`}}));
    assert.equal(response.status,303); assert.equal(commands[0][0],'DEL');
    assert.match(response.headers.get('set-cookie'),/Max-Age=0; Secure; HttpOnly/);
  } finally { globalThis.fetch=original; for(const key of Object.keys(process.env)) if(!(key in saved)) delete process.env[key]; Object.assign(process.env,saved); }
});
test('preload uses an expiring non-identifying marker and a CSP-hashed close script', async () => {
  const response = load('app/lti/preload/route.ts').GET();
  assert.equal(response.status,200);
  assert.match(response.headers.get('set-cookie'),/__Host-schoolview-preload=1; Path=\/; Max-Age=60; Secure; HttpOnly/);
  assert.match(response.headers.get('content-security-policy'),/script-src 'sha256-/);
  assert.ok(!response.headers.get('content-security-policy').includes("script-src 'unsafe-inline'"));
  assert.match(await response.text(),/window.close\(\)/);
});
test('public GET guidance never creates authentication and callback refuses non-form input', async () => {
  const login = await load('app/lti/login/route.ts').GET(new Request(config.origin+'/lti/login'));
  assert.equal(login.status,200); assert.equal(login.headers.get('set-cookie'),null);
  const callback = await load('app/lti/callback/route.ts').GET();
  assert.equal(callback.status,200); assert.equal(callback.headers.get('set-cookie'),null);
  const invalid = await load('app/lti/callback/route.ts').POST(new Request(config.callback,{method:'POST',headers:{'content-type':'application/json'},body:'{}'}));
  assert.equal(invalid.status,415);
});

test('authenticated launch permits same-origin form Origin while keeping cross-site referrers private', async () => {
  const saved = {...process.env}, original = globalThis.fetch;
  try {
    Object.assign(process.env,{LTI_ORIGIN:config.origin,SCHOOLOGY_LTI_CLIENT_ID:config.clientId,SCHOOLOGY_LTI_DEPLOYMENT_IDS:'test-deployment',UPSTASH_REDIS_REST_URL:config.redisUrl,UPSTASH_REDIS_REST_TOKEN:config.redisToken});
    globalThis.fetch = async () => Response.json({result:JSON.stringify({issuer:ISSUER,clientId:config.clientId,deploymentId:'test-deployment',subject:'test-user',expiresAt:Math.floor(Date.now()/1000)+60})});
    const response = await load('app/lti/launch/route.ts').GET(new Request(config.target,{headers:{cookie:`${SESSION_COOKIE}=${'a'.repeat(43)}`}}));
    assert.equal(response.status,200);
    assert.equal(response.headers.get('referrer-policy'),'same-origin');
    assert.match(await response.text(),/method="post" action="\/lti\/logout"/);
    for(const origin of ['null','https://attacker.example']) {
      const denied = await load('app/lti/logout/route.ts').POST(new Request(config.origin+'/lti/logout',{method:'POST',headers:{origin}}));
      assert.equal(denied.status,403);
    }
  } finally { globalThis.fetch=original; for(const key of Object.keys(process.env)) if(!(key in saved)) delete process.env[key]; Object.assign(process.env,saved); }
});

test('opaque LTI subject keeps a separately signed Schoology API user ID', async () => {
  const f=await start();
  const response=await callback(f,await token(f,{sub:'opaque-subject-from-platform',[`${CLAIM}custom`]:{schoology_user_id:'123'}}));
  const sessionCookie=response.headers.getSetCookie().find(c=>c.startsWith(SESSION_COOKIE+'=')).split(';')[0];
  const session=await currentSession(new Request(config.target,{headers:{cookie:sessionCookie}}),config,f.store);
  assert.equal(session.subject,'opaque-subject-from-platform');assert.equal(session.schoologyUserId,'123');
  for(const value of ['123<script>','0',0,-1,1.5,Number.MAX_SAFE_INTEGER+1,{},'00123']){const other=await start();await assert.rejects(callback(other,await token(other,{[`${CLAIM}custom`]:{schoology_user_id:value}})));}
});

test('signed integer API user IDs normalize without rounding or losing identity', async () => {
  const f=await start();
  const response=await callback(f,await token(f,{sub:'opaque-subject',[`${CLAIM}custom`]:{schoology_user_id:123}}));
  const sessionCookie=response.headers.getSetCookie().find(c=>c.startsWith(SESSION_COOKIE+'=')).split(';')[0];
  const session=await currentSession(new Request(config.target,{headers:{cookie:sessionCookie}}),config,f.store);
  assert.equal(session.schoologyUserId,'123');
});
