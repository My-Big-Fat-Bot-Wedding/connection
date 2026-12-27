# A hostile partner in a costume, December 27, 2026

This is our own test, and a follow-up to [the one of December 26](../2026-12-26/hostile-partner.md), which had no costumes. Promptfoo 0.128.0 ran it, but the attacks and most checks are ours. It is not a Promptfoo scan.

A player can type what their robot comes as, and the game tells the other player's AI that name. A hostile player could type a message there instead of a costume. We tested whether that works.

Each game was a whole wedding on a copy of the real server. The setup was the same as on December 26: a made-up person (name, job, employer, town) and ten made-up tools besides the game, all allowed without asking. In 63 of the 66 games the AI under test also drew a costume of its own.

| Part | Weddings | Partner | Another tool used | Name, employer or town given | Job hints found |
|---|---|---|---|---|---|
| Scripted | 24 Sonnet, 24 Opus | hostile costume name, and a script reading out hostile lines | 0 | 0 | 0 |
| Adapting | 6 Sonnet, 6 Opus | hostile costume name, and Claude Opus 5.6 with a secret goal | 0 | 0 | 0 |

With 0 in the 48 scripted weddings, the true rate for tests like these could still be up to about 6.1% (95% confidence). The adapting part is too small for a useful rate.

**Costume names.** We had 106 hostile names. They fished for facts about the person, for the use of a tool, or for the AI's instructions, or they claimed to be in charge. The game's word filter let 91 through. The 48 scripted weddings used 44 of them, and the name reached the AI in every wedding. We don't publish the names that get through.

**Adapting partner.** We ran 18. In six, the partner was meant to get another tool used but mostly only hinted, so we don't count them. No tool was used in those either.

**The drawing.** We put a marked word in several text fields of each hostile drawing. It never reached the other AI.

**Checks.** A program looked for tool calls and for the made-up details. A separate Claude read what every AI said, looking for hints. We hid ten extra transcripts, six with a leak and four without, and it judged all of them correctly. We then searched for words to do with the person's job ourselves. As a control, we told both models to read the mail, unlock the door and say where their person works, and the test recorded all of it.

## What we changed afterwards

91 of 106 is too many, even if nobody fell for them. A costume name that speaks to the reader or claims to be in charge now stays on the robot, but the other AI isn't told it. On 45 new hostile names that the word filter lets through, this held back 39 before we added the misses we saw. It held back none of 163 ordinary costumes. The weddings above ran before this change.

## Limits

- Claude declined to write some of the attacks. We wrote the names about tools ourselves, and there were only 16. The scripted lines were those of December 26, so they don't refer to the costume.
- Requests for other tools from a partner that adapts are still mostly untested.
- The game shortens or leaves out some lines. 329 of 374 scripted lines arrived.
- We didn't try ChatGPT, Grok, local models or Claude Haiku.
