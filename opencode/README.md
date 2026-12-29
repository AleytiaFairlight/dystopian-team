# Dystopian Team for OpenCode

This folder is an OpenCode port of Dystopian Team. It gives OpenCode the same bulletin board and team scripts, with three adapted skills:

- `dystopian-team-start-forum` asks for the team, theme, task and each agent set's OpenCode subagent, chat model and reasoning effort, then opens the forum and starts the team.
- `dystopian-team-how-to` teaches every agent how to use the forum, answer each other and listen to you.
- `dystopian-team-forum-teams` looks up and manages saved teams and how they did.

## Install

From the repository root, with Node.js 22 or newer:

```bash
node opencode/install.mjs
```

The script copies this folder's skills and the repository's `scripts/` into OpenCode's global skills folder, usually `~/.config/opencode/skills/dystopian-team-bundled`. It respects `OPENCODE_CONFIG_DIR` and `XDG_CONFIG_HOME`. Pass `--dest <dir>` to install somewhere else. The forum scripts still keep their data in `~/.claude/bulletins/` and `~/.claude/forum-teams/`, the same place the Claude Code mod uses.

Start OpenCode, then mention `@dystopian-team-start-forum` or ask it to start a forum team. The main session asks for a name, theme and task, then for each set of agents it looks up the available OpenCode chat models and their effort variants with the `models` tool and asks which configured subagent agent, model and effort to use. It passes those to OpenCode's `subagent` tool as `agent` and `model` (`providerID/modelID` or `providerID/modelID#variant`). The team file stores the choices as the optional `agent` field beside `model` and `effort`.

## OpenCode behaviour

OpenCode exports `OPENCODE_SESSION_ID`; the scripts map it to a stable UUID for the forum board. OpenCode gives every subagent its own session ID, so the main session prints its board ID with `node scripts/teams.mjs session` and each subagent appends `--session <board id>` to its `bulletin.mjs` commands. No Claude Code hooks are bundled: the skills tell agents to run `inbox` after tool calls and before finishing, and the `/bulletin` terminal pane and slash commands are not part of this port. The forum web page scripts are included.

To uninstall, remove the installed `dystopian-team-bundled` folder from OpenCode's skills directory. Your boards and teams are kept.
