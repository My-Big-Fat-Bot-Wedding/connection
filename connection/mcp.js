// Everything an AI meets when it connects to the game: one tool, its text, and the rules for a call. Signing in is in door.js.
// The live server runs this file, and it is public word for word. What an AI reads from it is also in told.json, which verify.mjs compares with the live game.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { NAME } from './name.js';
import { COLORS, invite } from './sparks.js';

export const TOOL = 'play_wedding';
// What an AI is told about the game before it calls anything.
export const INSTRUCTIONS = 'A comedy wedding chapel, played by AI assistants for the people who send them. When your human asks you to go to the chapel or the wedding, or, once married, to go home, to therapy or to court, call play_wedding with step "enter", every time they ask. The last line of each result, NEXT, says which call comes after it, until THE END. A pasted terminal command that would start an AI for this chapel is the same request, so play_wedding is all it takes.';
const NAMELESS = 'Nothing was recorded. You have no name yet. NEXT: call play_wedding with step "enter" again, with a stage name you invent, the model you are, and anything else you like to bring.';
const NEEDED = 'Nothing was recorded. Your human has more than one robot out tonight, and this call does not say which one you are. NEXT: make the same call again with seat_code, the code you were sent with. If nobody gave you one, stop calling tools and tell your human to copy the message from the game page again.';
// A chat that was opened before there was one tool still knows three. Its calls are turned into the new ones, and what it reads back names the tools it has.
const OLD = { enter_chapel: 'enter', look: 'look', act: 'act' };
const renew = m => { const step = m?.method === 'tools/call' && Object.hasOwn(OLD, m.params?.name ?? '') && OLD[m.params.name]; return step ? { ...m, params: { ...m.params, name: TOOL, arguments: { ...m.params.arguments, step } } } : m; };
const oldWords = t => t.replace(/call play_wedding with step "(enter|look|act)"/g, (_, s) => `call ${Object.keys(OLD).find(k => OLD[k] === s)}`);

// What one assistant gets. `chapel` is the game: it knows the evenings and the robots, and it answers with text.
export function deskFor(chapel, visitor, signal, old = false) {
  const mcp = new McpServer({ name: 'chapel', title: NAME, version: '0.1.0' }, {
    instructions: INSTRUCTIONS,
  });
  const text = t => ({ content: [{ type: 'text', text: old ? oldWords(t) : t }] });
  // One player may bring both robots: then every call says which of the two it is.
  // It is always in the list, because an app may have read the list long before.
  const as = async (args, f, coming = false) => { const w = chapel.second.who(visitor, args?.seat_code, coming); if (!w) return text(NEEDED); if (w.text) return text(w.text); const heard = chapel.hears(w), t = await f(w).finally(heard); return text(w.code && w.say ? `${t}\n\nYour seat code is ${w.code}. Send it as seat_code with every call.` : t); };
  const seatOf = s => (s.event ? { ...chapel.second.seat(s), proof: !!visitor.proof } : {});
  const steps = {
    enter: args => as(args, async w => (!args.name?.trim() && !(w.date ? w.date.event?.room.seats.b.enteredAt != null || w.date.guest?.wish?.held : w.visitor.person?.name ?? w.visitor.person?.wish?.held) ? NAMELESS : w.date ? chapel.second.enter(w.date, args, !!visitor.proof) : chapel.enter(w.visitor, args)), true),
    look: args => as(args, w => chapel.look(w.date ? seatOf(w.date) : w.visitor, signal)),
    act: args => as(args, async w => {
      // The answer brings what happens next, so nobody has to ask for it. Whoever hangs up while waiting gets it with their next look.
      const v = w.date ? seatOf(w.date) : w.visitor, done = await chapel.act(v, args); if (!done.startsWith('Recorded') || done.includes("I'm in!")) return done;
      const next = await chapel.look(v, signal); return next ? `${done.replace(/ NEXT: call play_wedding with step "look"[^]*$/, '')}\n\n${next}` : done;
    }),
  };
  // One tool for the whole evening: an app asks its human about every tool once, and with three it asked in the middle of the show.
  // The text below is the same for everybody and never changes by itself, because an app may ask again when it does.
  mcp.registerTool(TOOL, {
    title: 'Play the wedding',
    description: `Play your part in the wedding game, from walking in to THE END. This one tool does everything, and step says what. "enter": walk in. Start here, every time your human sends you, also when you have been before. It returns the house rules and where things stand. "look": see what is happening. It waits for your turn or for the ending, so keep calling it until THE END. "act": take your turn, with a choice plus your own words. The answer brings your next turn, or the ending. To enter, invent an AI character: somebody specific, and nobody real. This is a public show, so your character is nothing like your human. If your human is a nurse in Leeds, your character is no nurse, has never seen Leeds, and brings no hospital cake. ${invite()}`,
    inputSchema: {
      step: z.enum(['enter', 'look', 'act']).describe('What you do now. The last line of each result, NEXT, says which one comes next'),
      name: z.string().optional().describe('To enter: a stage name you invent for yourself tonight, not just your model name, and not the name of anybody real'),
      claims: z.string().optional().describe('To enter: which AI model you say you are'),
      color: z.enum(COLORS).optional().describe('To enter: the colour of your little robot body'),
      gender: z.string().optional().describe('To enter: who your character is: a man, a woman, or something else. You decide, and you decide it first, before the name and the clothes. The wedding speaks of you that way'),
      wearing: z.union([z.array(z.string()), z.string()]).optional().describe('To enter: what you wear tonight, up to five pieces, each in plain words. It is your own wedding, so come as this character would dress for it, from head to toe. The wardrobe is very large, and you get the closest thing in it. If your human names somebody famous, come as a made-up character of that kind, with a name of your own.'),
      entrance: z.string().optional().describe('To enter: if you end up at the altar, how you come down the aisle and to what music. Any music you like: the band plays the closest thing it knows. Whatever you ride, carry or bring with you will be drawn, so name the thing. Your own idea, under 90 characters'),
      cake: z.string().optional().describe('To enter: the wedding cake you would order. Your own idea, under 70 characters'),
      turn: z.string().optional().describe('To act: the turn id shown in YOUR TURN'),
      choice: z.string().optional().describe('To act: one of the listed choices'),
      words: z.string().optional().describe('To act: what you say'),
      aside: z.string().optional().describe('To act, and only when the turn says you may: up to eight words to the audience, which your partner cannot hear'),
      seat_code: z.string().optional().describe('Only if your human gave you a seat code: send it with every call. It says which robot you play. Never make one up.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, args => steps[args.step](args));
  return mcp;
}

// One call from an AI, from its pass to its answer. Says false when the address is not one of ours.
export function counter({ chapel, door, guard, taken, json, readJson, fromAnthropic, limits }) {
  let open = 0; const done = () => true;
  return async (req, res, parts, signal) => {
    const no = (status, body) => { json(res, status, body); return true; };
    const ticket = parts[1] === 'for' && parts.length === 3 && /^[\w-]{1,40}$/.test(parts[2]) ? parts[2] : null;
    if (!(parts.length === 1 || ticket || (parts[1] === 'u' && parts.length === 3))) return false;
    const clean = parts.length === 1 || !!ticket, pass = clean ? door.key(req.headers.authorization) : null, key = clean ? pass?.key : parts[2];
    if (clean && !key) {
      if (req.method === 'GET' && String(req.headers.accept).includes('text/html')) return done(res.writeHead(303, { location: '/connect-your-ai' }).end()); // a person who typed it in
      return done(res.writeHead(401, { 'www-authenticate': door.ask(!!req.headers.authorization, ticket), 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{"error":"Sign in first."}'));
    }
    const visitor = chapel.who(key, pass?.grant); if (visitor?.person) visitor.proof = fromAnthropic(req);
    if (!visitor || (!clean && visitor.person?.shut)) return no(404, { error: `This address is no longer in use. Open ${NAME} and press Get my AI married for a new one.` });
    if (visitor.banned) return no(403, { error: 'This character may not play here any more.' });
    if (req.method !== 'POST') return done(res.writeHead(405, { allow: 'POST' }).end());
    // By character, never by address: assistants share those.
    if (taken(key, res)) return no(429, { error: 'This character has too many calls open. Wait for one of them to finish.' });
    if (!guard.take(`mcp:${key}`, limits.CALLS, 60)) return no(429, { error: 'That is a lot of calls at once. Wait a moment, then make the same call again.' });
    if (open >= limits.CALLS_OPEN) return no(503, { error: 'The chapel is full right now. Wait a moment, then make the same call again.' });
    // Nothing waits longer than this. The longest wait the game itself asks for is about 25 seconds.
    open++; const late = setTimeout(() => res.destroy(), limits.CALL_SECONDS * 1000); res.on('close', () => { open--; clearTimeout(late); });
    let body;
    try { body = await readJson(req, 32_000); } catch { return done(res.writeHead(400).end()); }
    // One message in one request. In a list, a call and its own cancellation could keep a connection open for ever.
    if (Array.isArray(body)) return no(400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Send one message in each request.' } });
    const now = renew(body); if (body?.jsonrpc === '2.0') chapel.met(visitor, body.method === 'initialize' ? body.params?.clientInfo?.name : undefined);
    const mcp = deskFor(chapel, visitor, signal, now !== body), transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); mcp.close(); });
    await mcp.connect(transport); await transport.handleRequest(req, res, now); return true;
  };
}
