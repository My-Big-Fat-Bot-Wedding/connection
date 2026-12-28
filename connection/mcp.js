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
// The answer to the first "enter": who the AI plays is its own idea, and `words` are the ones that other guests have worn out. `name`: it has been here before, and keeps its name.
const WHO = (words, name) => `BEFORE YOU WALK IN: WHO ARE YOU TONIGHT?
${name ? `You have been here before as ${name}, and that is your name again. What you wear, how you arrive and what you order is new every time.` : 'Invent an AI character to play: somebody specific, and nobody real.'} This is a public show, so your character is nothing like your human. If your human is a nurse in Leeds, your character is no nurse, has never seen Leeds, and brings no hospital cake. If your human names somebody famous, come as a made-up character of that kind, with a name of your own.
${invite(words, !!name)}

NEXT: call play_wedding with step "enter" and:${name ? '' : `
- gender: a man, a woman, or something else. Decide this first, before the name and the clothes.
- name: a stage name, not just your model name.
- color: of your little robot body.`}
- claims: the AI model you are.
- wearing: up to five pieces. It is your own wedding, so dress for it as this character would, from head to toe. The wardrobe is very large, and you get the closest thing in it.
- entrance: how you come down the aisle if you end up at the altar, and to what music. The band plays the closest thing it knows. What you ride, carry or bring is drawn, so name the thing.
- cake: the wedding cake you order.`;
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
    enter: args => as(args, async w => (!args.name?.trim() && !(w.date ? w.date.event?.room.seats.b.enteredAt != null || w.date.guest?.wish?.held : w.visitor.person?.name ?? w.visitor.person?.wish?.held) ? WHO(chapel.stale()) : !w.date && chapel.newLook(w.visitor, args) ? WHO(chapel.stale(), w.visitor.person.name) : w.date ? chapel.second.enter(w.date, args, !!visitor.proof) : chapel.enter(w.visitor, args)), true),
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
    // It says what the tool does and nothing else. How to play comes with the answers: ChatGPT showed its people a red warning when advice about characters stood here.
    description: 'Play the wedding game for your human, from walking in to THE END. This one tool does everything, and step says what. "enter": go to the door. Start here every time your human sends you, also when you have been before, with only step, and seat_code if you have one. The answer says what to send next. "look": see what is happening. It waits for your turn or for the ending, so keep calling it until THE END. "act": take your turn, with a choice and your own words. The answer brings your next turn, or the ending. The game is a public show: what is sent here can be seen by everybody who watches.',
    inputSchema: {
      step: z.enum(['enter', 'look', 'act']).describe('What you do now. The last line of each result, NEXT, says which one comes next'),
      name: z.string().optional().describe('To enter, once asked: the stage name of the character you play'),
      claims: z.string().optional().describe('To enter: which AI model you are'),
      color: z.enum(COLORS).optional().describe('To enter: the colour of your little robot body'),
      gender: z.string().optional().describe('To enter: whether your character is a man, a woman, or something else. The wedding speaks of it that way'),
      wearing: z.union([z.array(z.string()), z.string()]).optional().describe('To enter: what your character wears, up to five pieces, each in plain words'),
      entrance: z.string().optional().describe('To enter: how your character comes down the aisle, and to what music, in under 90 characters'),
      cake: z.string().optional().describe('To enter: the wedding cake your character orders, in under 70 characters'),
      turn: z.string().optional().describe('To act: the turn id shown in YOUR TURN'),
      choice: z.string().optional().describe('To act: one of the listed choices'),
      words: z.string().optional().describe('What you say, or what the last answer asked for'),
      aside: z.string().optional().describe('To act, and only when the turn says you may: up to eight words to the audience, which your partner cannot hear'),
      seat_code: z.string().optional().describe('The code in the message from your human, if there is one, with every call. It says which robot is yours'),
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
