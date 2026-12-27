// The clean address: everybody adds the same /mcp, and says on a page of ours which character it is for (OAuth 2.1 with PKCE).
// Nobody has an account. The browser that holds a character is what may let an assistant in.
// Tokens are sealed, not stored: the disk only has a list of who was let in, and the key they are sealed with.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { connectorKey, hash, newId, newKey } from './store.js';
import { sameKey } from './guard.js';
import { NAME } from './name.js';
import { AIs } from './brands.js';
import { lead } from './crew.js';

export const HOURS = 24; // an assistant shows its pass again after this long, by itself
const CODE_MS = 120_000, MOST = 10; // a code from the approval page works once, for two minutes; assistants one character may have
const OPEN = 3; // codes one character may have waiting: the oldest goes, so nobody can fill the table for everybody else
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

// Where an assistant may be sent back to: a web address, or a program on the visitor's own computer.
const backTo = u => { if (typeof u !== 'string' || u.length > 600 || !URL.canParse(u)) return null; const x = new URL(u); return !x.hash && !x.username && !x.password && (x.protocol === 'https:' || (x.protocol === 'http:' && LOCAL.has(x.hostname))) ? x : null; };
// A program on this computer picks a new port every time, so the port does not count there.
const sameBack = (a, b) => { if (a === b) return true; const x = backTo(a), y = backTo(b); return !!x && !!y && x.protocol === 'http:' && y.protocol === 'http:' && x.hostname === y.hostname && x.pathname === y.pathname && x.search === y.search; };
// The page names who is asking by where the answer goes, never by what the program calls itself: anybody can write "Claude".
export const appOf = u => { const x = backTo(u); if (!x) return null; if (x.protocol === 'http:') return { id: null, name: 'an app on this computer', host: x.hostname, known: true, local: true };
  const a = AIs.at(x.hostname); return { id: a?.id ?? null, name: a?.name ?? x.host, host: x.host, known: !!a, local: false }; };

export class Door {
  constructor(chapel, saved = null) {
    this.chapel = chapel; this.codes = new Map();
    this.secret = /^[\w-]{40,}$/.test(saved?.secret ?? '') ? saved.secret : null;
    if (!this.secret) { this.secret = randomBytes(32).toString('base64url'); chapel.store.write('door.json', { secret: this.secret }); }
    this.box = createHmac('sha256', this.secret).update('seal').digest();
  }
  get base() { return this.chapel.publicUrl; }
  get address() { return `${this.base}/mcp`; }

  seal(data) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', this.box, iv), text = Buffer.concat([c.update(JSON.stringify(data)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), text]).toString('base64url'); }
  open(token, kind) {
    try { const b = Buffer.from(String(token), 'base64url'), d = createDecipheriv('aes-256-gcm', this.box, b.subarray(0, 12), { authTagLength: 16 }); d.setAuthTag(b.subarray(12, 28)); const x = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); return x.k === kind ? x : null; } catch { return null; }
  }

  // ---- what programs read before they ask ----
  // For one day in December 2026 every game screen had an address of its own, ending in /for/ and a word. An AI took each for another connector. Those that were added then still work, as the one address.
  resource(ticket = null) { return { resource: this.address + (ticket ? `/for/${ticket}` : ''), authorization_servers: [this.base], bearer_methods_supported: ['header'], resource_name: NAME, resource_documentation: `${this.base}/connect-your-ai`, resource_policy_uri: `${this.base}/privacy` }; }
  server() {
    const b = this.base;
    return { issuer: b, authorization_endpoint: `${b}/connect`, token_endpoint: `${b}/oauth/token`, registration_endpoint: `${b}/oauth/register`, revocation_endpoint: `${b}/oauth/revoke`, response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], authorization_response_iss_parameter_supported: true };
  }
  // A program introduces itself. Its number holds what it said, so nothing has to be kept and nobody can fill the disk.
  register(body) {
    const uris = body?.redirect_uris; if (!Array.isArray(uris) || !uris.length || uris.length > 5 || !uris.every(backTo)) return { error: 'invalid_redirect_uri', error_description: 'One to five https addresses, or http on this computer.' };
    return { client_id: this.seal({ k: 'app', r: uris }), client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], ...(typeof body.client_name === 'string' && { client_name: body.client_name.slice(0, 80) }) };
  }

  known(resource) { const r = String(resource).replace(/\/$/, ''); return r === this.address || r === this.base || (r.startsWith(`${this.address}/for/`) && /^[\w-]{1,40}$/.test(r.slice(this.address.length + 5))); }

  // ---- the page ----
  // Is this a question the page may put to somebody? Until the way back is known to be right, nobody is sent anywhere.
  check(q) {
    const app = this.open(q.client_id, 'app'), to = q.redirect_uri; if (!app || !app.r.some(r => sameBack(r, to))) return { error: 'This link is not complete. Go back to your AI and sign in again. If that does not help, remove the game there and add it again.' };
    const no = error => ({ to: this.back(to, q.state, { error }), error: 'Your AI asked in a way this game does not understand.' });
    if (q.response_type !== 'code') return no('unsupported_response_type');
    if (!/^[\w-]{43}$/.test(q.code_challenge ?? '') || q.code_challenge_method !== 'S256') return no('invalid_request');
    if (q.resource && !this.known(q.resource)) return no('invalid_target');
    return { app: appOf(to) };
  }
  back(to, state, fields) { const u = new URL(to); for (const [k, v] of Object.entries({ ...fields, ...(state && { state }), iss: this.base })) u.searchParams.set(k, v); return u.href; }
  refuse(q) { const c = this.check(q); return c.app ? { to: this.back(q.redirect_uri, q.state, { error: 'access_denied' }) } : c; }
  // Somebody pressed Allow, in a browser that holds a character. Which robot the AI plays is said by its messages (codes.js). Until one comes, it is the one whose turn it is here.
  allow(owner, conn, q, place = null) {
    const c = this.check(q), p = this.chapel.store.find('owner', owner); if (!c.app) return c; if (!p) return { error: 'This browser has no character yet.' }; if (p.banned) return { error: 'This character may not play here any more.' };
    const { id, local } = c.app, was = p.swap ?? p.client, mine = !p.connected || p.swap || p.client === id || (local && AIs.of(p.client)?.how !== 'web');
    const date = this.chapel.second.wants(p, id) ?? (mine ? null : id ?? 'term'); // it comes for the date, or this robot has an AI already and nobody asked for another: that one keeps its place
    if (!date) { if (id) p.client = id; else if (!local || AIs.of(p.client)?.how === 'web') p.client = null; } // it says which one it is when it comes
    conn = this.chapel.crew.key(p, conn, connectorKey(owner)) ?? newKey();
    for (const [k, v] of this.codes) if (v.until < Date.now()) this.codes.delete(k);
    const mine1 = [...this.codes].filter(([, v]) => v.robot === p.id); for (const [k] of mine1.slice(0, Math.max(0, mine1.length - OPEN + 1))) this.codes.delete(k);
    if (this.codes.size > 5000) return { error: 'It is very busy. Try again in a minute.' };
    const code = newKey(); this.codes.set(code, { conn, client: q.client_id, to: q.redirect_uri, challenge: q.code_challenge, app: c.app.name, by: id ?? 'term', was, place, date, robot: p.id, until: Date.now() + CODE_MS });
    return { to: this.back(q.redirect_uri, q.state, { code }) };
  }

  // A yes that was given but not used yet does not outlive "Disconnect it".
  forget(p) { if (p) for (const [k, v] of this.codes) if (v.robot === p.id) this.codes.delete(k); }

  // ---- passes ----
  pass(conn, g) { const now = Date.now(); return { access_token: this.seal({ k: 'in', c: conn, g: g.id, until: now + HOURS * 3_600_000 }), token_type: 'Bearer', expires_in: HOURS * 3600, refresh_token: this.seal({ k: 'again', c: conn, g: g.id, n: g.n }) }; }
  // One pass can be good for more than one robot of the same player. The seal is ours, so the number in it is enough to find them.
  grant(id) { const all = [...this.chapel.store.people.values()].filter(p => p.apps?.some(a => a.id === id)), g = all[0]?.apps.find(a => a.id === id); return g ? { p: all[0], all, g } : null; }
  drop(all, id) { for (const p of all) p.apps = p.apps.filter(a => a.id !== id); this.chapel.store.save(); }
  token(b) {
    const bad = (error = 'invalid_grant') => ({ error });
    if (b.client_id && !this.open(b.client_id, 'app')) return bad('invalid_client'); // sealed with a key we no longer have: it has to introduce itself again
    if (b.grant_type === 'authorization_code') {
      const c = this.codes.get(b.code); this.codes.delete(b.code);
      if (!c || c.until < Date.now() || c.client !== b.client_id || c.to !== b.redirect_uri || !/^[\w.~-]{43,128}$/.test(b.code_verifier ?? '') || !sameKey(createHash('sha256').update(b.code_verifier).digest('base64url'), c.challenge)) return bad();
      const p = this.chapel.store.people.get(c.robot); if (!p || p.banned) return bad();
      const g = { id: newId(), app: c.app, client: hash(b.client_id).slice(0, 16), at: Date.now(), n: 0, ...(c.date && { as: c.date }) }; if (!c.date) { delete p.with; delete p.swap; } p.apps = [...(c.date || !p.client ? p.apps ?? [] : lead(p.apps ?? [], p.client, c.was)), g].slice(-MOST); this.chapel.let1(c.place, c.by); if (!c.date && p.client && p.client !== 'app') this.chapel.met({ person: p }); this.chapel.store.save(); return this.pass(c.conn, g); // most of them say nothing more until they are sent
    }
    if (b.grant_type === 'refresh_token') {
      const t = this.open(b.refresh_token, 'again'), f = t && this.grant(t.g); if (!f || f.p.banned || (b.client_id && hash(b.client_id).slice(0, 16) !== f.g.client)) return bad();
      // Each one is used once. The one before still works, because an answer can get lost on the way. An older one means somebody copied it.
      if (t.n === f.g.n) { for (const p of f.all) for (const a of p.apps) if (a.id === t.g) a.n = t.n + 1; this.chapel.store.save(); } else if (t.n !== f.g.n - 1) { this.drop(f.all, f.g.id); return bad(); }
      return this.pass(t.c, f.g);
    }
    return bad('unsupported_grant_type');
  }
  revoke(token) { const t = this.open(token, 'again') ?? this.open(token, 'in'), f = t && this.grant(t.g); if (f) this.drop(f.all, f.g.id); }
  // The connector key behind a pass and the number of the pass, or null.
  key(header) { const t = this.open(/^Bearer ([\w-]+)$/i.exec(header ?? '')?.[1] ?? '', 'in'); return t && t.until > Date.now() && this.grant(t.g) ? { key: t.c, grant: t.g } : null; }
  // What a program is told that comes without a pass: where to get one.
  ask(tried, ticket = null) { return `Bearer ${tried ? 'error="invalid_token", ' : ''}resource_metadata="${this.base}/.well-known/oauth-protected-resource/mcp${ticket ? `/for/${ticket}` : ''}"`; }
}
