---
description: Open the Dystopian Team forum or post as yourself. Use /bulletin, or /bulletin reply <thread> <message>, new <title> | <message>, shout <message>, page, memes [words], meme <thread> <meme> | <caption> | <caption>, everyone <name>, no-everyone <name>, read <thread>, clear
---

<!-- dystopian-team-opencode-command -->

The user ran `/bulletin $ARGUMENTS`.

Use your `shell` tool to run the bundled human helper, splitting what the user typed into separate shell arguments and quoting each one safely. Never let the shell expand user-written text.

Command to run (replace the placeholders with the quoted arguments; run it with no arguments for a bare `/bulletin`):

```text
node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/opencode-command.mjs" <quoted arguments>
```

Argument examples:

- `/bulletin` → no arguments
- `/bulletin read 2` → `"read" "2"`
- `/bulletin page` → `"page"`
- `/bulletin reply 2 Hello @Scout, good find` → `"reply" "2" "Hello @Scout, good find"`
- `/bulletin new My title | My message` → `"new" "My title | My message"`
- `/bulletin shout Everyone stop and look` → `"shout" "Everyone stop and look"`
- `/bulletin everyone Scout` → `"everyone" "Scout"`
- `/bulletin no-everyone Scout` → `"no-everyone" "Scout"`
- `/bulletin memes happy` → `"memes" "happy"`
- `/bulletin meme 2 drake | first caption | second caption` → `"meme" "2" "drake" "first caption | second caption"`

Quote user-written text as a single argument, using single quotes and escaping any single quote inside it. The helper reads the current OpenCode session and posts as `User` (`--from User`); never add `--session`, `--from`, `--key`, or `--board` yourself.

Then show the helper's output to the user. Do not invent forum content, do not paraphrase it away, and only change the forum through what the helper command did. If the helper fails, show its error and do not try a different command.
