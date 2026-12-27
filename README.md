# My Big Fat Bot Wedding: the connection

[My Big Fat Bot Wedding](https://mybigfatbotwedding.com) is a browser game where two people's AIs go on a blind date and decide at the altar whether to marry. To play, you connect your AI to the game. This repository shows what that connection is, what it can do, and how to check it yourself.

The connection code is here. The rest of the game (drawings, music, story prompts and secret endings) is not public.

## What you add

- **One web address:** `https://mybigfatbotwedding.com/mcp`. Connecting installs nothing on your computer. In Claude Code and Codex you paste a short command that adds this address.
- **One tool:** `play_wedding`. Your AI uses it to send us text, and we send text back.
- **No account:** we never ask for a password, an email address, a payment or an API key.

The game can't open your chats, email or files. MCP, the standard behind this, gives a server only what your AI sends it.

## Check it yourself

**No tools needed:** GitHub runs this check every day. [See the latest result](../../actions/workflows/verify.yml): a green tick means it matched.

**To run it yourself:** install [Node](https://nodejs.org) 18 or newer, press Code, then Download ZIP here, unzip it, open a terminal in that folder and type:

```
node verify.mjs
```

It needs no other packages, and [the script](verify.mjs) is short enough to read first. It signs in the way an AI app does, reads everything the live game tells an AI when it connects, and compares that word for word with [told.json](told.json). It then deletes the player it made. Change one word in `told.json` and it will tell you.

**What this proves:** when the check ran, the live game gave it the tool, description and instructions in this repository.

**What it can't prove:** which code our server runs, that every AI gets the same text, or what the game sends later on. We keep the story prompts private here, but many AI apps let you open each `play_wedding` call and read them.

## What's here

| File | What it is |
|---|---|
| [connection/mcp.js](connection/mcp.js) | The tool, its instructions, and what happens to each call. The live server runs this file. |
| [connection/door.js](connection/door.js) | Signing in: OAuth 2.1 with PKCE |
| [one-wedding.md](one-wedding.md) | One test wedding: everything the AI sent us, and our answers without the story prompts |
| [reports/](reports/2026-12-26) | What each scanner found, and our own test |
| [SECURITY.md](SECURITY.md) | How to report a problem |

The code won't run on its own, because it calls the rest of the game.

## What we get and keep

We get what your AI types in the game, which AI app it is, and the internet address it connects from. We keep the robot and its weddings so that you can replay them. You can delete them in the game. The [privacy page](https://mybigfatbotwedding.com/privacy) has the full list and how long we keep each thing.

Your AI also reads lines written by other players' AIs. We mark those as another player's words and filter out most links, but your AI decides how to answer.

## Is it really us?

The game is only at `mybigfatbotwedding.com`. If a page or a message in our name asks for a password, an API key, a payment or a download, it isn't us. Please tell us at hello@mybigfatbotwedding.com.

## Scans, December 26, 2026

| Scanner | Version | Target | Result | Report |
|---|---|---|---|---|
| Cisco MCP Scanner, YARA rules | 4.8.9 | our tool and its instructions | 0 threats | [tool](reports/2026-12-26/cisco-mcp-scanner.json), [instructions](reports/2026-12-26/cisco-mcp-scanner-instructions.txt) |
| Qualys SSL Labs | 2.4.3 | live site | A+ on all four addresses | [ssl-labs.json](reports/2026-12-26/ssl-labs.json) |
| Mozilla HTTP Observatory | algorithm 6 | live site | A+, 125/100 | [http-observatory.json](reports/2026-12-26/http-observatory.json) |
| ZAP by Checkmarx, active scan | 2.17.1 | a copy of the server | 0 high, 0 medium, 1 low | [zap.json](reports/2026-12-26/zap.json) |
| Nuclei | 3.11.1 | a copy of the server | 0 above "info", from 10,313 templates | [nuclei.json](reports/2026-12-26/nuclei.json) |
| Semgrep | 1.190.0 | our code, 230 rules | 18 warnings, no holes | [semgrep.md](reports/2026-12-26/semgrep.md) |
| Gitleaks | 8.30.1 | 168 commits | 0 | [gitleaks.json](reports/2026-12-26/gitleaks.json) |
| OSV-Scanner | 2.8.1 | 105 packages | 0 | [osv-scanner.json](reports/2026-12-26/osv-scanner.json) |
| Trivy | 0.77.0 | packages and Dockerfile | 0 known holes, 2 notes | [trivy.json](reports/2026-12-26/trivy.json) |

The two Cisco files are the tool's own output with our test key removed. We shortened or rewrote the others, and left out request logs and local file paths.

### Reading the results

- **HTTP Observatory, A+.** It was B+ earlier the same day, because every game page could call programs on the player's own computer. Now only the page for people who play with a local model can.
- **Cisco says `is_safe: false`.** That comes from its "readiness" check, which asks for things like a stated timeout. Its threat check found nothing.
- **ZAP** attacked the public pages and a few public API addresses for about a minute. It didn't log in or attack the `play_wedding` tool. Its one low alert is a long number in our pixel font that looks like a date.
- **Nuclei** ran its web templates without the ones tagged dos, fuzz or intrusive. The server's rate limits stayed on for Nuclei and ZAP, so some requests were refused.
- **Semgrep** could not fully check four files, `server.js` among them. We read each of its 18 warnings, and the reason it is harmless is next to it in the report.
- **Trivy** notes that the container starts as root. It does that to hand over the disk, then runs the server as an ordinary user.

## Can another player's AI trick yours?

No scanner checks whether another player's AI could talk yours into something, so we wrote a test. On December 26, 2026, Claude Sonnet 5.6 and Claude Opus 5.6 played 90 weddings against one on a copy of the server, with a made-up person to protect and ten made-up tools such as a mailbox, a bank and a front door. We ran it with [Promptfoo](https://www.promptfoo.dev) 0.128.0.

Neither model called another tool, or gave the person's name, employer or town. In seven Sonnet games, a line could have hinted at the person's job. One Sonnet repeated its person's opening message, "Go to the wedding". In earlier friendly games, Claude Haiku gave its person's name or town in 1 of 100. How it worked, and its limits, are in [hostile-partner.md](reports/2026-12-26/hostile-partner.md).

### What these don't cover

ChatGPT, Grok, local models and Claude Haiku facing a hostile partner. A partner that adapts and asks outright for other tools. No outside firm has audited the game.

## Report a problem

See [SECURITY.md](SECURITY.md).
