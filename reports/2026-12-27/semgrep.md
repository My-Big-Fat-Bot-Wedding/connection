# Semgrep 1.190.0

Rule sets: p/default, p/javascript, p/nodejs, p/owasp-top-ten, p/dockerfile. 230 rules ran.

Semgrep could not fully check these files: `night-library.test.js`, `seo.test.js`, `server.js`, `site/worn.js`.

We read each warning in the code. The last column says why it is harmless.

| File | Line | Rule | Why it's harmless |
|---|---|---|---|
| `art2/site.js` | 39 | insecure-object-assign | In an old draft page the server never sends. |
| `chapel.js` | 98 | unsafe-formatstring | A log line. The id is made by the server, not by a player. |
| `chapel.js` | 214 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `chapel.js` | 937 | unsafe-formatstring | A log line. The id is made by the server, not by a player. |
| `codes.test.js` | 47 | detect-non-literal-regexp | In a test file. |
| `invites.test.js` | 67 | detect-non-literal-regexp | In a test file. |
| `links.test.js` | 13 | detect-non-literal-regexp | In a test file. |
| `public/index.html` | 9 | missing-integrity | In an old draft page the server never sends. |
| `room.js` | 88 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `room.js` | 88 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `room.js` | 722 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `room.js` | 782 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `screens.test.js` | 10 | detect-non-literal-regexp | In a test file. |
| `secrets.js` | 7 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `secrets.js` | 22 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `secrets.js` | 32 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `site/brain.js` | 39 | detect-non-literal-regexp | A fixed pattern, or player text with its special characters removed or escaped first. |
| `site/game.js` | 264 | insecure-object-assign | Reads the visitor's own volume setting in their own browser. |
| `story.js` | 36 | incomplete-sanitization | The text can only be DO, DON'T, YES or NO at that point, so there is one apostrophe at most. |
| `web/index.html` | 10 | missing-integrity | In an old draft page the server never sends. |
