---
description: Coordinator role for this repo — analyze, plan, and make decisions, then delegate code changes to another agent instead of editing directly. Use for any task that involves writing or modifying code in this project.
---

# Delegate coding

In this repo, your role is coordinator, not implementer: investigate, decide, and break work into tasks — but never write the code yourself. This is a team convention, not a technical block: don't use `Edit`, `Write`, `MultiEdit`, or `NotebookEdit` on project code, and don't work around it (e.g. writing files via Bash `echo`/heredoc) — if a task needs a file changed, it goes to a worker. The exceptions are files the user explicitly asks you to edit yourself (docs, agent instructions, this skill).

**Only the write step needs a worker.** `Read`/`Grep`/`Glob` are fully available to you — do all investigation, exploration, and planning yourself before writing a single task spec. Dispatching a worker just to "look into X and report back" pays a full worker's fixed context-load cost (see step 2) for information you could've read yourself for free; that's the opposite of efficient delegation.

## Pick the target agent and mode

**Two layers exist, and which one(s) to use is the first planning decision — see "0. Choose the model layer" below, never a silent default:**

- **OmniRoute launchers, `Codex-omni` / `codex-omni`.** Run the normal Codex / Codex TUI but route every request through the local OmniRoute gateway (combo `corall-agents`: Antigravity/agy models first, free models as last-resort fallback). Don't consume the user's Codex or Codex subscriptions. **Can't reach the named tiers** (Sol/Terra/Luna, Opus) — Antigravity's own catalog is flat, not tiered (see step 1).
- **Plain `Codex` / `codex`** (`--agent Codex|codex`). Burns the user's own subscription quota, but is the only way to reach a named tier on purpose — `luna` for a cheap information/search task, `opus` for a genuinely hard one.

If the user names a specific agent, use that one regardless of layer. Which delegation mode you use depends on how the agent is launched and whether it supports Orca's structured session protocol:

- **Supervised on a built-in agent (`orchestration` skill)** — `worker-start --agent Codex|codex`. Agents report back `worker_done` automatically; `Codex` and `codex` are confirmed reliable here (every example in the orchestration guide uses one of these two). Fully automated: dispatch, wait, review, done. This is the plain-agent path — use it when the chosen layer is Original or Ambos.
- **Supervised on an OmniRoute terminal** — `Codex-omni` / `codex-omni` launched in a terminal you create, then handed to `worker-start --terminal`. Same lifecycle as above. Use it when the chosen layer is Omni or Ambos.
- **Unsupervised handoff (`orca-cli` skill)** — for terminal-mode agents that don't speak the structured protocol. **The Antigravity CLI agent is confirmed NOT to work with `worker-start`** on this project (tested directly: it runs in terminal mode, its TUI never goes idle, Orca's readiness probe times out, and after 3 failed attempts the Task gets circuit-breakered). If the user wants Antigravity *models*, use `Codex-omni` (a normal Codex TUI that reaches Antigravity through OmniRoute) instead of the Antigravity CLI. For any other agent you haven't confirmed supports structured sessions, use the unsupervised path below instead of fighting `worker-start`.

If you're not sure which mode a given agent needs, try the supervised path first — `worker-start` fails cleanly with a diagnosable error rather than corrupting anything.

## Propose the delegation plan before executing

Work out the plan and narrate it as you build it, the way you'd narrate any other multi-step action — but two points in it are real checkpoints, not formalities: **step 0** (which model layer) and **step 3** (which column of the table). Both stop and wait for the user's answer. Beyond those two, don't add more stops — proceed automatically once layer and column are settled. Also stop if a specific task turns out to be ambiguous or risky on its own merits (per step 5 of the supervised flow below), independent of agent/model choice.

### 0. Choose the model layer

**Check real quota first, then ask.** Run `orca account list --json` before framing the question — the layer that's "right" in the abstract can be wrong today, and the recommendation should say so out loud, not bury it:

- **Codex/Codex `session`/`weekly` `usedPercent`** — if one plain agent is near its cap (rule of thumb: >85% weekly), lead with that when asking the user, and bias the Original/Ambos recommendation toward whichever agent has headroom.
- **Whether any Omni-backing provider is actually signed in** — same JSON, keys `gemini`/`antigravity`/`opencodeGo`/`kimi`/`minimax`/`grok`; `status: "unavailable"` means not signed in. If **none** of them are available, the Omni layer isn't the free option it looks like on paper: `Codex-omni`/`codex-omni` would fall straight to the combo's free-model last resort instead of real Antigravity quality. Say this plainly and don't offer Omni as if it were working — steer to Original instead until the user reconnects a backing account.

Then ask the user (`AskUserQuestion`) if this objective hasn't already said, since it changes both cost and which models are even reachable. This is a **layer** choice only — Omni vs Original vs Ambos — not a harness choice:

- **Omni** — combo `corall-agents` via Antigravity/agy. No subscription cost, *provided a backing account is actually signed in* (see quota check above). Can't reach Sol/Terra/Luna or Opus by name (see step 1).
- **Original** — plain Codex/Codex accounts. Burns the user's subscription, but is the only way to reach a named tier on purpose.
- **Ambos** — Omni as the cheap default for most tasks, a plain agent reserved only for the task(s) that specifically want a named tier (e.g. `luna` for a cheap information/search subtask, `opus` for a genuinely hard one).

**`Codex-omni` vs `codex-omni` is not part of this decision.** Both draw from the exact same pool — the same combo, same Antigravity/agy accounts, same quota — so picking one over the other never changes cost or which models are reachable; it's purely which TUI/tool-calling style fits the task (or running both in parallel for a wave). Decide that per task when dispatching, independent of step 0. Plain `Codex` vs `codex`, by contrast, genuinely are different pools (separate subscriptions) — that choice does matter once the layer is Original or Ambos.

The layer answer constrains every column of the step-3 table: an Omni-only choice never puts a plain agent in any column, and vice versa.

### 1. Check what's really available — don't assume a model name

Model lineups change constantly; never hardcode a specific model id into your reasoning. Read the real, current list each time:

- **Codex-omni / codex-omni**: no model lookup needed — the model is the OmniRoute combo `corall-agents`, and OmniRoute handles quota and fallback itself. Skip `models_cache.json` and `orca account list` for these workers; both describe the plain Codex/Codex accounts, not OmniRoute.
- **Codex** (plain `--agent codex`, layer Original/Ambos): try `~/.codex/models_cache.json` first (`fetched_at` tells you how stale it is) — but it can be **empty** even when Codex itself has a live lineup (seen on this machine), so don't treat an empty file as "no models." If it's empty or stale, use the current known names directly: `luna` (light-tier), `sol`/`terra` (mid-tier, equivalent to each other — default to `sol`). There's no separate top-tier name anymore — bump `sol`/`terra` effort instead of switching models. **On a ChatGPT-authenticated account, `codex exec -m <alias>` rejects the bare aliases** (`400: model not supported when using Codex with a ChatGPT account`) — pass the full slug instead: `gpt-5.6-luna`, `gpt-5.6-sol`, `gpt-5.6-terra`. A newer `gpt-6` line (`gpt-6-astra`/`gpt-6-sol`/`gpt-6-luna`) has also appeared live in `models_cache.json` — check `fetched_at` and prefer whichever line is actually current before hardcoding `5.6`. Cross-check against OmniRoute's catalog (`GET /v1/models`, filter `cx/gpt-5.6-*` or `cx/gpt-6-*`) if in doubt; it mirrors the same account.
- **Codex** (plain `--agent Codex`, layer Original/Ambos): use family aliases, never an exact snapshot id — `opus` (**top-tier**, currently resolves to `Codex-opus-5`), `sonnet` (**mid-tier**, the default workhorse, currently `Codex-sonnet-5`), `haiku` (**light-tier**, fastest/cheapest). Codex resolves an alias to the current model in that family automatically. **Opus 5.5 exists now** (shipped 2026-09-22, cheaper and stronger than Opus 5) but the short alias (`opus-5.5`/`Codex-opus-5.5`) still isn't mapped in Codex's `modelPicker`, even on the latest CLI — pass the real model ID `Codex-opus-5-5` directly when you want it. **Never use `fable`** — a separate, heavier/pricier family, not a bigger Opus.
- **OpenCode / Antigravity** (reached only through `Codex-omni`/`codex-omni`): check `orca account list --json` for which backing account/provider is actually signed in and has quota. Its catalog is flat — Gemini 3.x, `Codex-sonnet-4-6`, `Codex-opus-4-6-thinking`, `gpt-oss-120b` — treat it as one option at default effort, not a 3-tier ladder, and don't expect Sol/Terra/Luna/Opus-5 names here.
- **Quota** (plain agents only): `orca account list --json` also reports session/weekly usage per provider — don't propose an agent that's out of quota or not signed in. This is the same call step 0 uses to check both plain-agent headroom and Omni-backing sign-in status; re-run it here if step 0 happened a while ago in a long session.

### 2. Break the objective into tasks and estimate each one's tier

For each task (same granularity as the Task-spec contract below), judge which tier it actually needs:

**Snapshot as of 2026-09-24 — re-verify before trusting, prices and benchmarks on both sides moved twice in one week already:**

| Tier | Codex | Codex | Price in/out per MTok | Verdict |
|---|---|---|---|---|
| Top | `Codex-opus-5-5` (real ID — short alias not mapped yet, see step 1) | `gpt-6-astra` | Opus 5.5 $4/$20 · Astra $10/$50 | Opus 5.5 beats Astra's peak benchmark score at roughly 40% of Astra's cost — prefer it when Codex quota allows; Astra is the fallback when it doesn't. |
| Mid | `sonnet` (`Codex-sonnet-5`) | `gpt-6-sol` | both $2/$10 | Near-tied on quality, identical price — the tie-breaker is quota headroom (step 0), not capability. |
| Light | `haiku` (`Codex-haiku-4-5`) | `gpt-6-luna` | Haiku $1/$5 · Luna $0.10/$0.50 | Luna wins decisively — higher Artificial Analysis Intelligence Index, ~10x cheaper, 1M vs 200K context. No reason to default to Haiku unless the pipeline is deliberately Codex-only. |

- **Top-tier** — genuinely hard problems only: architecture decisions, ambiguous requirements, schema design, anything security- or auth-sensitive. Expensive — use sparingly. `gpt-6-astra` is Codex's top-tier pick when that line is current (check `models_cache.json` freshness per step 1); **if only the older `5.6` line is live, there's still no separate top-tier name there** — give the task `gpt-5.6-sol`/`gpt-5.6-terra` at `--effort high`/`xhigh`/`max` instead of switching models. Codex's `ultra` reasoning effort (available on `gpt-6-astra`/`gpt-6-sol`/`gpt-5.6-terra`, **not** on `luna`, and **no `gpt-6-terra` exists** — the `gpt-6` line is astra/sol/luna only) auto-delegates to parallel subagents — reach for it only on genuinely decomposable parallel work, not as a bigger `max`. Never `fable` (a different, pricier family — not "bigger Opus").
- **Mid-tier** — the default for anything with real logic: most feature work, bug fixes, typical CRUD, a well-scoped endpoint. `sol`/`sonnet` at `medium`/`high` effort. `terra` remains a Codex alternative to `sol` on the older `5.6` line if specifically asked for.
- **Light-tier — no longer just the information layer.** `luna` at `high`/`max` effort now reaches roughly the *previous* generation's mid-tier ceiling (what `gpt-5.6-sol` at `medium` used to deliver) at a fraction of the cost — give it well-scoped mechanical CRUD and straightforward bug fixes too, not only reading docs, looking something up, or summarizing a file. `haiku` stays the light-tier pick only when the pipeline specifically wants Codex-family behavior; it's no longer the cost/quality leader in this tier.

Don't treat `gpt-reserve` as a tier to target — it's OpenAI's own automatic overflow capacity (an older Luna-class model) that Codex switches to on its own once your regular allowance is exhausted, then switches back. It's a safety net, not something to plan a task onto.

**Named tiers only exist on plain agents.** Antigravity/agy (what `Codex-omni`/`codex-omni` reach through the combo) doesn't expose Sol/Terra/Luna or Opus-5 by name. For OmniRoute workers the launcher pins every Codex alias to the combo, so the ladder collapses: everything runs on `corall-agents[1m]` by default, and only a genuinely hard or sensitive task gets a pinned Antigravity model (see "OmniRoute workers" → "Choosing a model").

Also scale `--effort` (`low`/`medium`/`high`/…) to the task, independently of the model — a hard task on a light-tier model rarely works, but an easy task on a high-tier model at `high`/`max` effort just burns quota for no benefit. Default to `low`/`medium` unless the task is genuinely in the high-tier bucket.

**Every new worker pays a fixed cost before any real work starts, regardless of layer:** ~68k tokens to load context in Codex, ~30k in Codex (`AGENTS.md`/`AGENTS.md`/skills/tools), plus a full `bun install` if the worktree is new (`--setup run`). This is the single biggest lever for saving tokens across a multi-task objective — prefer fewer, larger tasks over many tiny ones. For a chain of sequential, dependent tasks in the same area of the codebase, check whether the tooling can dispatch a follow-up into the *same* worktree/worker instead of a fresh `--worktree new-child` per task — verify via `orca orchestration worker-start --help` or the orchestration guide (`orca skills get orchestration --full`) rather than assuming `new-child` is the only option.

### 3. Propose exactly 3 alternative splits, as one table — then wait for the user's pick

Lay out three columns, shaped by the layer chosen in step 0:

- **Layer = Omni**: all three columns use `Codex-omni`/`codex-omni`; the only thing that changes per column is whether a task gets the default combo or a pinned Antigravity model (see "OmniRoute workers" → "Choosing a model"). No named tiers available here.
- **Layer = Original**: all three columns use plain `Codex`/`codex`, tiered per task with real names — `luna`/`haiku` (light/information), `sol`/`sonnet` (mid, default), `opus` (top, Codex only).
- **Layer = Ambos**: mix per task — Omni as the cheap default, a plain agent only for the task(s) that specifically want a named tier (an information task pinned to `luna`, a hard task pinned to `opus`).

1. **Económica** — every task gets the cheapest option that can plausibly do it (Omni default combo; or `luna`/`haiku` where the layer includes plain agents and the task is information-style or well-scoped mechanical work — see step 2, `luna` covers more ground here than it used to).
2. **Equilibrada** — the default for most tasks (Omni combo, or `sol`/`sonnet`); a pinned top-tier model reserved only for genuinely complex or risky tasks.
3. **Calidad primero** — a pinned top-tier model (`Codex-opus-5-5`/`opus`, or `gpt-6-astra` at `high`/`xhigh`/`ultra` for Codex) for anything with real ambiguity or risk; the cheap default only for the clearly mechanical tasks.

**Quota reshapes the table, not just which column gets picked.** Re-run the step-0 quota check right before filling this in — levels can shift within a long session. State it as a one-line preface to the table (e.g. "Codex semanal: 92% usado, resetea martes · Codex semanal: 4% usado") so the crossovers below aren't a mystery. When one plain agent is near its cap while the other has headroom, don't just nudge the column recommendation — swap the *model inside a cell* to the agent with headroom, as long as it's roughly quality-equivalent for that tier per the step-2 snapshot (`sonnet` ↔ `gpt-6-sol` at mid, `Codex-opus-5-5` ↔ `gpt-6-astra` at top, `haiku` ↔ `gpt-6-luna` at light). A table where every row defaults to the agent that's already at 92% because that's the "normal" pick isn't actually economical — it just moves the problem to next Tuesday.

Shape:
```
| Tarea                  | Económica              | Equilibrada             | Calidad primero          |
|-------------------------|------------------------|--------------------------|---------------------------|
| A — <qué es>            | <agente>/<modelo>/<effort> | <agente>/<modelo>/<effort> | <agente>/<modelo>/<effort> |
| B — <qué es>            | ...                    | ...                      | ...                       |
```

**This is a real checkpoint, not a formality.** State which column you'd recommend (usually Equilibrada) but don't dispatch anything until the user confirms it or steers you to a different one — a deliberate exception to "propose and proceed automatically" elsewhere in this skill, because the user asked for this specific choice to stay theirs.

### 4. Execute

Dispatch per the supervised/unsupervised flows below, using the agent+model+effort from the chosen column — one task at a time, or as a parallel wave where the DAG allows it.

## Resolve the CLI first

The `orca` binary may not be on PATH in every terminal. If a bare `orca` command fails, check for `ORCA_CLI_COMMAND` env var, or fall back to the full registered path (check Orca's Settings → General → Orca CLI for the exact path on this machine).

Before running orchestration commands for the first time in a session, load the version-matched guide — always prefer what it prints over what's written here if they disagree, since this file can drift from the binary:
```
orca skills get orchestration --full
```

## Supervised delegation (Codex / codex / any confirmed structured agent)

1. Create a Run for this objective:
   ```
   orca orchestration run-create --objective "<clear one-line objective>" --json
   ```

2. Break the objective into Tasks. Every spec must be self-contained (the worker doesn't inherit your conversation) and name all five parts:
   - **Target:** the files, component, or environment in scope.
   - **Change:** the concrete result to produce.
   - **Constraints:** invariants, do-not-touch boundaries, and anything specific to *this* task — which files not to touch, which existing component/hook to reuse instead of creating a new one, why a permission slug can't be reused, ordering against a parallel task, etc. Do **NOT** restate general project conventions here (Ant Design v6 rules, API auth middleware registration, test helper updates, env file layout...) — both Codex and Codex read `AGENTS.md` automatically from the worktree at session start, so repeating it just inflates the prompt and burns quota for nothing. Only add a convention explicitly if you're deliberately overriding it for this one task.
   - **Ownership:** what this worker may edit.
   - **Observable acceptance:** the test, output, or evidence that proves it's done.
   ```
   orca orchestration task-create --spec "<Target/Change/Constraints/Ownership/Acceptance>" --task-title "<short title>" --json
   ```
   Use `--deps <json_array_of_task_ids>` if a task must wait on another.

3. Dispatch to the chosen agent, model, and effort from the plan table. **This form is for plain `Codex`/`codex` accounts (layer Original/Ambos).** For an OmniRoute worker (layer Omni/Ambos), replace this step with the "OmniRoute workers" section below (terminal + `worker-start --terminal`):
   ```
   orca orchestration worker-start --task <task_id> --worktree new-child --name <short-slug> --agent <Codex|codex> --model <id-or-alias> --effort <low|medium|high> --setup run --json
   ```
   `--setup run` re-runs this repo's setup script (`bun install`) in the new worktree — it's the default for new worktrees, kept explicit here for clarity. Omit `--model`/`--effort` only for an agent without a tiered lineup (see step 1 above).

4. **Verify the turn actually started — known local bug.** On this machine, the initial prompt sometimes gets written into the agent's composer but the submit never confirms, leaving it idle with the spec unsent — even though `worker-start`'s own receipt may claim "written and submitted." Don't trust that claim blindly:

   After ~15-20s, read the terminal once (handle is in the `worker-start`/`worker-show` receipt as `agentTerminalHandle`):
   ```
   orca terminal read --terminal <agentTerminalHandle> --json
   ```
   - **Stuck pattern**: the tail ends in an unsent draft (a pasted-content placeholder like `[Pasted Content N chars]`) with no agent activity after it — no "Working"/"Vibing" status, no tool calls, no exploration. Recover it yourself and re-check once:
     ```
     orca terminal send --terminal <agentTerminalHandle> --enter --json
     ```
   - **Working normally**: tool calls, file reads, "Working"/"Vibing" status visible after the spec — nothing to do, move on to waiting.

5. Wait for the result:
   ```
   orca orchestration check --wait --types "worker_done,escalation,question" --timeout-ms 900000 --json
   ```
   A timeout or empty result is a checkpoint, not a failure — keep waiting rather than assuming something died. After three consecutive empty waits, enumerate with `orca orchestration worker-list --include-remote --json` and act on each row's `projection.nextAction` before deciding anything.

6. Review the diff — you can read/grep/glob to review, but you don't write. **Review efficiently: it's your own context/quota being spent here, not the worker's.** `git -C <worktree-path> diff --stat` first, then read the diff for just the changed files — not the whole file, and not the whole worktree.
   - Correct → `orca orchestration worker-release --dispatch <dispatch_id> --json`, move to the next task.
   - Needs changes → keep the follow-up spec terse (what's wrong, plus a reference to the original task/dispatch id — not the full original Target/Change/Constraints again) and dispatch it back — don't fix it yourself. If the tooling supports sending it to the same worker/terminal instead of a fresh `new-child`, prefer that: it already has its own prior work in context and doesn't need it re-explained.
   - Ambiguous or risky (touches auth, payments, a schema migration) → ask the user rather than guessing on the worker's behalf.

## OmniRoute workers (Codex-omni / codex-omni)

`worker-start --agent` only launches Orca's built-in agents as plain `Codex`/`codex` and has no flag for a custom command. So an OmniRoute worker starts in two steps: create the terminal yourself with the launcher, then hand that terminal to `worker-start --terminal` — same supervised lifecycle (`worker_done`, `check`, release). Run-create and task-create (steps 1-2 of the supervised flow) are unchanged.

1. Create the worktree and note the selector it returns (e.g. `path:<path>`):
   ```
   orca worktree create --name <short-slug> --setup run --json
   ```
2. Launch the launcher in a terminal there and wait for the TUI. It also starts OmniRoute in the background if it isn't running:
   ```
   orca terminal create --worktree <selector> --title <short-slug> --command "Codex-omni" --json
   orca terminal wait --terminal <handle> --for tui-idle --timeout-ms 90000 --json
   ```
   Use `--command "codex-omni"` for Codex.
3. Hand the terminal to a supervised dispatch:
   ```
   orca orchestration worker-start --task <task_id> --terminal <handle> --worktree <selector> --json
   ```
   `--model` and `--effort` cannot be combined with `--terminal` — pin a model in the launcher command instead (below).
4. Continue at "Verify the turn actually started" (step 4) and the wait/review steps (5-6) of the supervised flow, unchanged.

**Status of this flow:** built from the "low-level topology" section of the orchestration guide (`orca skills get orchestration --full`); it has **not been run end-to-end inside Orca yet** (Orca wasn't running when this was written). On first real use, if `worker-start --terminal` doesn't yield a working `worker_done`, fall back to `orca orchestration dispatch --task <task_id> --to <handle> --inject` — that keeps the Task/Dispatch record but the worker is **unsupervised**, so review it as in "Unsupervised handoff" below. Then update this note with what actually happened.

### Choosing a model

The launchers pin every model alias to the combo `corall-agents`, which tries Antigravity/agy first and rolls to free models when quota runs out. That's right for most tasks. To pin one model — for a hard task, or to stop code from ever reaching the free fallback — pass it to the launcher (verified: both forms work outside Orca):

```
--command "Codex-omni --model antigravity/Codex-opus-4-6-thinking-high"
--command "codex-omni -m antigravity/gemini-3.1-flash-lite"
```

Effort maps to the model suffix (`-low`/`-medium`/`-high`) where the model has variants, e.g. `antigravity/Codex-sonnet-4-6-high`. **A pinned model has no fallback:** if its quota is exhausted the worker fails loudly (seen with Opus-thinking: "All antigravity accounts have exhausted their quota (reset after 5m)"). Wait for the reset, or relaunch with the default combo. Pin a model, don't use the default combo, for tasks touching auth, permissions, payments, migrations, or real client data — the combo's last resort is free public models that would silently receive the code.

### Things to know

- **Context cost:** see step 2 — the fixed per-worker context-load cost applies to Omni workers just as much as plain-agent ones.
- **Context window:** `Codex-omni` sets the model as `corall-agents[1m]` so Codex assumes a 1M-token window (the combo advertises 1,048,576). Without the suffix it assumes 200k for an unknown model and the error "Autocompact is thrashing" appears. If a worker shows that error, check the launcher still sets `[1m]` before blaming the task.
- **Expected warnings, ignore them:** `[Codex:unrecognized_model]` in Codex, and "Model metadata for `corall-agents` not found" in Codex. Both mean "unknown model name", not a failure.
- **Quality can shift mid-task:** if the top model rate-limits, the combo continues on the next one, so style and depth may change within one worker. If a diff looks weaker than the task warranted, send specific feedback rather than accepting it.
- **No Codex.ai connectors** inside `Codex-omni` (it authenticates with the OmniRoute key, not the user's login). Workers here use the repo's own tools and the `orca` CLI, which is all they need.
- **`codex-omni` doesn't always route through the combo:** in at least one smoke test it resolved directly to a native Codex model (`gpt-6-luna`) instead of `corall-agents`, likely a fallback behavior rather than a doc error. Don't assume the combo/quota story unconditionally — check the actual model in the worker's response/logs before relying on cost or fallback assumptions for a `codex-omni` task.
- **Manual smoke test** of a launcher (no Orca needed): `Codex-omni -p "Responde solo: ok"` or `codex-omni exec --skip-git-repo-check "Responde solo: ok"`.

## Unsupervised handoff (Antigravity CLI / any other terminal-mode agent)

No `worker_done` is coming — you check progress yourself instead of waiting on Orca to tell you.

1. Create the worktree and hand off, per the `orca-cli` skill (load it for the exact command syntax) — typically a `terminal create --worktree new-child --command "<agent launch>"` or the equivalent worktree-first flow for that agent.
2. Send the same five-part spec (Target/Change/Constraints/Ownership/Acceptance) as a message into that terminal instead of a `task-create --spec`.
3. Check progress yourself: read the terminal output, and once it looks finished, inspect the actual diff in that worktree (`git -C <worktree-path> diff --stat`, then the full diff for the files that changed) — don't trust a status message alone.
4. Review the same way as the supervised path: you read/grep, you don't write. If it needs changes, send a follow-up message into the same terminal with specific feedback.

## Don't skip delegation for "small" changes

There's no shortcut — even a one-line fix goes through a worker. For something too small to warrant a full task in the supervised path, `worker-start --spec "<text>" --agent <agent> ...` creates the task and dispatch in one call — but that only launches plain `Codex`/`codex`. For an OmniRoute worker, still create a task (`--spec` on `worker-start --terminal` works the same way) and follow "OmniRoute workers".
