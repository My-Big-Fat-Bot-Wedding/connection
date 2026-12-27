#!/usr/bin/env node
// Does the live game tell your AI what this repository says it does?
//
//   node verify.mjs                 checks https://mybigfatbotwedding.com
//
// It needs Node 18 or newer and installs nothing. It signs in the way an AI app does, so the game's server treats it
// like any other new player. Then it reads everything an AI app is given when it connects, compares it word for word
// with told.json next to this file, and deletes the player it made. Last, it asks the server for the fingerprints of the
// two code files in the folder "connection" and compares those too. The server names its own fingerprints, so that part
// shows that this copy is up to date, not that the server is honest. It sends nothing about you or your computer.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const WHO = 'verify'; // The name this script gives itself. Change it to anything: the answer should stay the same.
const [site = 'https://mybigfatbotwedding.com', file = new URL('./told.json', import.meta.url), save] = process.argv.slice(2);
const base = site.replace(/\/$/, ''), BACK = 'http://127.0.0.1/callback', secret = randomBytes(32).toString('base64url');
const stop = why => { throw new Error(why); };
const ask = async (path, options = {}) => { const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(30_000), ...options }), text = await r.text(); let data = null; try { data = JSON.parse(text); } catch {} return { status: r.status, head: r.headers, data }; };
const post = (path, body, headers = {}) => ask(path, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify(body) });

// Everything the server hands to an AI app before the first call.
async function told() {
  // 1. Without a pass there is nothing to read.
  const shut = await post('/mcp', { jsonrpc: '2.0', id: 0, method: 'tools/list' }); if (shut.status !== 401) stop(`Expected to be asked to sign in, but got ${shut.status}.`);
  // 2. A new player, as if somebody had pressed Start in a browser.
  const owner = (await post('/api/invite', {})).data?.owner ?? stop('Could not start a new player.');
  try {
    // 3. The sign-in: OAuth 2.1 with PKCE. The player's own browser says yes, here this script does.
    const app = (await post('/oauth/register', { redirect_uris: [BACK], client_name: WHO })).data;
    const to = (await post('/api/connect', { yes: true, ask: { response_type: 'code', client_id: app?.client_id, redirect_uri: BACK, code_challenge: createHash('sha256').update(secret).digest('base64url'), code_challenge_method: 'S256' } }, { 'x-owner': owner })).data?.to ?? stop('The sign-in was refused.');
    const pass = (await ask('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: new URL(to).searchParams.get('code'), client_id: app.client_id, redirect_uri: BACK, code_verifier: secret }) })).data?.access_token ?? stop('No pass was given.');
    // 4. What an AI app asks first.
    const rpc = async (method, params) => (await post('/mcp', { jsonrpc: '2.0', id: 1, method, params }, { authorization: `Bearer ${pass}` })).data ?? stop(`No answer to ${method}.`);
    const hello = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: WHO, version: '1' } })).result ?? stop('The server did not say hello.');
    const list = (await rpc('tools/list')).result ?? stop('The server did not list its tools.');
    const { tools, ...more } = list, { instructions, ...rest } = hello; return { instructions, hello: rest, tools, list: more }; // all of both answers, so nothing can hide in a part nobody compares
  } finally { const gone = await post('/api/leave', {}, { 'x-owner': owner }).catch(() => null); if (gone?.status !== 200) console.log('Note: the test player could not be deleted. The game forgets it by itself later.'); }
}

// Keys in one order, so that only the words count.
const tidy = x => (Array.isArray(x) ? x.map(tidy) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, tidy(x[k])])) : x);
const flat = (x, at = '') => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => flat(v, at ? `${at}.${k}` : k)) : [[at, x]]);
const sha = x => createHash('sha256').update(x).digest('hex');
const print = x => createHash('sha256').update(JSON.stringify(tidy(x))).digest('hex');

// The code files in this repository, next to what the server says it runs.
async function code() {
  const said = (await ask('/connection.json')).data?.files ?? stop('The server did not give its fingerprints.');
  return ['mcp.js', 'door.js'].map(f => { const here = sha(readFileSync(new URL(`./connection/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')); return { f, here, live: said[f] ?? '(not there)' }; });
}

try {
  const live = await told();
  if (save) { writeFileSync(save, `${JSON.stringify(tidy(live), null, 2)}\n`); console.log(`Saved to ${save}.`); process.exit(0); }
  const here = JSON.parse(readFileSync(file, 'utf8')), a = new Map(flat(tidy(here))), b = new Map(flat(tidy(live)));
  console.log(`${base}\n  tools: ${live.tools.map(t => t.name).join(', ')}\n  live server:     ${print(live)}\n  this repository: ${print(here)}\n`);
  if (print(live) === print(here)) console.log('MATCH. The live game told this script exactly what this repository says.');
  else {
    console.log('DIFFERENT. The live game and this repository do not say the same:');
    for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) console.log(`\n  ${k}\n    repository: ${a.get(k) ?? '(not there)'}\n    live:       ${b.get(k) ?? '(not there)'}`);
    process.exitCode = 1;
  }
  const files = await code(), old = files.filter(x => x.here !== x.live);
  if (!old.length) console.log('SAME FILES. The server reports the same mcp.js and door.js as this repository.');
  else { console.log('OTHER FILES. The server reports a different version of:'); for (const x of old) console.log(`\n  ${x.f}\n    repository: ${x.here}\n    live:       ${x.live}`); process.exitCode = 1; }
} catch (e) { console.log(`COULD NOT CHECK. ${e.message}`); process.exitCode = 2; }
