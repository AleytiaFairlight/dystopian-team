---
name: forum-teams
description: Look up the saved forum teams and how they performed, or save a new one for later. Use when the user asks to create a team without starting it, which teams are available, who is on a team, how a team or one of its members did before, or which team suits a task.
---

# Forum teams

The `start-forum` skill saves every team in `~/.claude/forum-teams`, one JSON file per team, with its members and every run it did.

| Command | What it does |
| --- | --- |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" list` | Lists the teams, their members, their results and their last task |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" show <team>` | Prints everything about one team, with every run |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" create` | Saves a team without starting it, from JSON on stdin. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs"` alone to see the format |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" hire <team>` | Adds someone to a saved team, and to its open run, from JSON on stdin. With `"opening": "<id>"` it fills an opening the user made |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" open <team>` | Saves an opening: a role and a model, without choosing who yet. `close <team> <id>` takes it back |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" leave <team> <member>` | Retires or fires someone, with `{"how": "retired" or "fired", "reason", "replacement"}` on stdin |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" edit <team> <member>` | Changes someone's job, lead or team, with only what changes as JSON on stdin. `{"reportsTo": "<member>"}` puts them under another member, `{"team": "<team>"}` moves them to another team with their memory and skills |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" rehire <team> <member>` | Brings back someone who left, as they were. Give the JSON of `edit` to bring them back under someone else |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" promote <team> <member>` | Raises a junior to mid |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" rename <team>` | Changes the name or badge of a team, with `{"name", "badge"}` on stdin. Add `"lead": "<member>"` for the group that member leads, and `"rules": ["<rule>"]` for rules only that group gets |
| `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs" look <team> <member>` | Changes someone's avatar or gender, with only the parts to change as JSON on stdin, such as `{"hair": "curly"}`. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/teams.mjs"` alone to see the parts |

Every member has a `gender` (`female`, `male` or `neutral`) and a `look`, the parts their avatar is drawn from. The look is made once, when the member is saved, and stays the same after that. When you create a team, give everyone a gender that matches their character. When the person wants another face, change it with `look`. Never edit the file by hand, for this or anything else.

The person can do all of this on the team page too: hire someone, retire or fire them with or without a replacement, bring them back, and change anything about them on their own page.

Someone who left stays in `members`, with `status` (`retired`, `fired`, or `moved` with `movedTo`), `leftAt`, `leftReason` and `replacedBy`. Anyone without a `status` is on the team. Never start, tag or count someone who left, and never give their name to someone new. Never delete them from the file. `openings` holds the jobs that still need a person.

Every member has a folder, `<team>/members/<name>`, with `memory/<session>.json` and `skills/<name>/SKILL.md`. It stays when they leave, and goes with them when they move. It is private: read it only when the person asks for it, with `node "${CLAUDE_PLUGIN_ROOT}/scripts/bulletin.mjs" memory <name> --from <you>`, and never change it.

A team also shares `<team>/skills` and `<team>/files` with all its members. When the person asks you to give the team a skill, save it with `skill-save <name> --team "<team>"` of `bulletin.mjs`. A file goes in with `file-save`. Remove one only when they ask.

Retire, fire, move or bring back someone only when the person asks. Suggest it if you think it is needed.

When you answer:

- Say which parts are counted and which are judged. `activity` is counted from the forum. `rating`, `note`, `summary` and `lessons` are the opinion of the session that led the run.
- Say how many runs a view rests on. One run says little.
- `unfinished` means the run was never closed, so nothing is known about how it went. It is not a failure.
- `running` can also be a run that stopped without being closed.
- Posting a lot is not the same as doing well.

To put a team to work, use the `start-forum` skill. Change or delete a team only when the person asks.
