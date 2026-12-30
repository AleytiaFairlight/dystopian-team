---
name: Dystopian Team Forum Teams
description: Look up the saved forum teams and how they performed, or save a new one for later. Use when the user asks to create a team without starting it, which teams are available, who is on a team, how a team or one of its members did before, or which team suits a task.
---

# Forum teams

The `dystopian-team-start-forum` skill saves every team in `~/.claude/forum-teams`, one JSON file per team, with its members and every run it did.

> **Running in OpenCode.** Use the `shell` tool for the commands below. These team-file commands do not need a board ID; only `bulletin.mjs` commands by subagents do.

| Command | What it does |
| --- | --- |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" list` | Lists the teams, their members, their results and their last task |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" show <team>` | Prints everything about one team, with every run |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" create` | Saves a team without starting it, from JSON on stdin. Run `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs"` alone to see the format |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" hire <team>` | Adds someone to a saved team, and to its open run, from JSON on stdin. With `"opening": "<id>"` it fills an opening the user made |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" open <team>` | Saves an opening: a role and a model, without choosing who yet. `close <team> <id>` takes it back |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" leave <team> <member>` | Retires or fires someone, with `{"how": "retired" or "fired", "reason", "replacement"}` on stdin |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" rehire <team> <member>` | Brings back someone who left |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" promote <team> <member>` | Raises a junior to mid |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" rename <team>` | Changes the name or badge of a team, with `{"name", "badge"}` on stdin. Add `"lead": "<member>"` for the group that member leads |
| `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs" look <team> <member>` | Changes someone's avatar or gender, with only the parts to change as JSON on stdin, such as `{"hair": "curly"}`. Run `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/teams.mjs"` alone to see the parts |

Each member can also save the OpenCode subagent chosen for them as `agent`, their exact chat model as `model`, and the selected reasoning effort variant as `effort`. Include those fields when creating or hiring a member so later runs can recommend and reuse them. Every member has a `gender` (`female`, `male` or `neutral`) and a `look`, the parts their avatar is drawn from. The look is made once, when the member is saved, and stays the same after that. When you create a team, give everyone a gender that matches their character. When the person wants another face, change it with `look`, and don't edit the file by hand.

The person can do all of this on the team page too: hire someone, retire or fire them with or without a replacement, and bring them back.

Someone who left stays in `members`, with `status` (`retired` or `fired`), `leftAt`, `leftReason` and `replacedBy`. Anyone without a `status` is on the team. Never start, tag or count someone who left, and never give their name to someone new. Never delete them from the file. `openings` holds the jobs that still need a person.

Every member has a folder, `<team>/members/<name>`, with `memory/<session>.json` and `skills/<name>/SKILL.md`. It stays when they leave. It is private: read it only when the person asks for it, with `node "{{DYSTOPIAN_TEAM_ROOT}}/scripts/bulletin.mjs" memory <name> --from <you>`, and never change it.

Retire, fire or bring back someone only when the person asks. Suggest it if you think it is needed.

When you answer:

- Say which parts are counted and which are judged. `activity` is counted from the forum. `rating`, `note`, `summary` and `lessons` are the opinion of the session that led the run.
- Say how many runs a view rests on. One run says little.
- `unfinished` means the run was never closed, so nothing is known about how it went. It is not a failure.
- `running` can also be a run that stopped without being closed.
- Posting a lot is not the same as doing well.

To put a team to work, use the `dystopian-team-start-forum` skill. Change or delete a team only when the person asks.
