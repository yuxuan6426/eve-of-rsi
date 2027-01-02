<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg" />
    <img alt="ShengSheng · Eve of RSI — Production Reference Workspace (workspace-showcase)" src="assets/banner-light.svg" width="100%" />
  </picture>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://github.com/yuxuan6426/eve-of-rsi/blob/main/README.en.md">Core Template (`main`)</a> · <a href="https://yuxuan6426.github.io/eve-of-rsi/?lang=en">Interactive Product Site</a>
</p>

<p align="center">
  <img alt="Protocol ASC 2.0" src="https://img.shields.io/badge/Protocol-ASC%202.0-C2410C?style=flat-square" />
  <img alt="Release v2.2.1" src="https://img.shields.io/badge/Release-v2.2.1-0F172A?style=flat-square" />
  <img alt="19 Showcase Cells" src="https://img.shields.io/badge/Cells-19%20Reference%20Cells-1E3A5F?style=flat-square" />
  <img alt="Zero-Cron Shell Hook" src="https://img.shields.io/badge/Hooks-Antigravity%20%7C%20Codex%20%7C%20Claude-0F172A?style=flat-square" />
  <img alt="Apache-2.0 License" src="https://img.shields.io/badge/License-Apache--2.0-334155?style=flat-square" />
</p>

---

> This orphan branch mirrors a sanitized, production-ready workspace root built on **ShengSheng · Eve of RSI (ASC 2.0 Protocol · Release `v2.2.1`)**—featuring production/dev-only registry isolation, workspace-wide contract DAG & anti-triangle gates (`topology.mjs`), event-driven cross-host shell hooks (`hooks/asc-hook.mjs`), and **19 browsable reference cells** upgraded to `ensure`, `compact`, `contract`, and `resolve`.
> For the formal protocol spec, core cell templates, and full framework suite, see the **[`main` branch](https://github.com/yuxuan6426/eve-of-rsi/blob/main/README.en.md)**; source of the product site lives on [`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages).

[Workspace Maintenance (ZH)](workflows/workspace-maintenance.md) · [Project Task Continuity (ZH)](workflows/project-tasks.md) · [Compute Fleet Batch Cell](https://github.com/yuxuan6426/compute-fleet) · [Office Bot Forge](https://github.com/yuxuan6426/asc-bot-forge) · [Decoupled Teaching Video Pipeline](https://github.com/yuxuan6426/teaching-experiment-video) · [`targeted-resume` Ledger](https://github.com/yuchen486/targeted-resume)

## AI-Native One-Command Cold Boot (Paste into Any Coding Agent)

Paste the prompt below into **Codex / Claude Code / Antigravity / WorkBuddy / Cursor** to clone this reference workspace into a permanent local directory, initialize all 19 standalone Git cells, pass the master heartbeat, and drill lock-crash rule recovery:

```text
Clone and cold-boot the "ShengSheng · Eve of RSI" (ASC 2.0 · v2.2.1) 19-cell production reference workspace (workspace-showcase), then run the master heartbeat, contract DAG audit, and rule-recovery drill.

[Reference Paths]
- Branch Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.en.md
- Workspace Conventions: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/AGENTS.md
- Shell-Layer Lifecycle Hook: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/hooks/asc-hook.mjs
- Cold Bootstrap Script: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- Fault Recovery Drill: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

[Steps]
1. Verify Node.js 24+, Git, a configured Git identity, Python 3.10+, and Chrome/Edge (used by blueprint-figure-svg and blueprint-pages-kit for 2x headless rendering checks).
2. NEVER clone a permanent ASC workspace into a temp folder, chat date folder (e.g. Documents/Codex/YYYY-MM-DD/), or outputs/! Confirm a fixed permanent root first (Windows: D:\ASC or %USERPROFILE%\ASC; macOS/Linux: ~/ASC), then run:
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <permanent-root>
3. Inside that permanent root, run `node maintenance/bootstrap-showcase.mjs` (initializes all 19 standalone Git cells and patrols the 15 zero-Conda portable cells by default; pass `--all` on machines with Conda/MATLAB toolchains; pass `--allow-ephemeral` only for disposable trials).
4. Run `node maintenance/verify-rule-recovery.mjs "<Your Full Harness>" "<Your Full Model>"` to verify lock-crash recovery and single-rule retraction.
5. Report the permanent path, bootstrap summary, and heartbeat receipt, and propose the hooks/asc-hook.mjs configuration for my harness (Antigravity / Codex / Claude Code) before editing any global config.
```

## What Lives in This Branch?

No private project files, no OS scheduled tasks—just a lean operations skeleton backed by event-driven shell hooks, dual production/dev registries, and 19 readable cell snapshots:

```text
.
├── heartbeat.mjs                         # Production + dev-only dual-registry heartbeat & contract DAG gate (run / graph / tick / register / status / ...)
├── topology.mjs                          # Versioned exports/consumes contract validator, cycle/triangle-free DAG gate & blast-radius analyzer
├── io.mjs                                # Atomic writes, process-scoped SQLite write locks & Git helpers
├── invoke-unit.ps1                       # Unified tool invocation wrapper for registered cells
├── registry.json                         # Production cell registry & pinned commit baselines (populated on bootstrap)
├── registry-dev.json                     # Dev-only isolated cell registry template (enforces .local/hosts.json == [])
├── hooks/
│   └── asc-hook.mjs                      # Cross-host shell lifecycle hook for Antigravity / Codex / Claude Code (SessionStart / PostToolUse / Stop)
├── maintenance/
│   ├── bootstrap-showcase.mjs            # Initializes all 19 showcase-suites/ snapshots into suites/ standalone Git cells (with permanent-path guard)
│   ├── verify-rule-recovery.mjs          # End-to-end lock-crash recovery & single-rule retraction drill
│   ├── restore-suites.mjs                # Rebuilds the workspace cleanly from standalone cell Git remotes via registry.json
│   └── recover-codex-entries.mjs         # Codex host-entry rehearsal, atomic rollback & replay helper
├── workflows/
│   ├── project-tasks.md                  # Cross-session project invocation & checkpoint resume conventions
│   └── workspace-maintenance.md          # Host discovery, shell hooks, history compaction & data ownership policy
└── showcase-suites/                      # 19 browsable reference cells upgraded to the v2.2.1 (ensure/compact/contract/resolve) 17-file kernel
```

## 19 Curated Reference Cells

### 1. Meta, Release & Blueprint Engineering (7)

- **`skills-creat`** — Creator cell with `check-host`, multi-root discovery deduplication, and the full 17-file v2.2.1 (`ensure`/`compact`/`contract`/`resolve`) template.
  Files: [lib/discovery.mjs](showcase-suites/skills-creat/lib/discovery.mjs) · [cell/lib/topology.mjs](showcase-suites/skills-creat/cell/lib/topology.mjs)
- **`no-negative-echo`** — Reversible evolution benchmark (upstream: [`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)): OKF → gated rule → crash recovery → single-rule retract.
  Files: [domain/okf/paths.md](showcase-suites/no-negative-echo/domain/okf/paths.md) · [replay.mjs](showcase-suites/no-negative-echo/replay.mjs)
- **`agent-letters`** — Engineering postmortem & case-bundle author (upstream: [`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · [letters.yuxuan.wiki](https://letters.yuxuan.wiki)).
  Files: [domain/original/SKILL.md](showcase-suites/agent-letters/domain/original/SKILL.md) · [domain/adapter.mjs](showcase-suites/agent-letters/domain/adapter.mjs)
- **`blueprint-figure-svg`** — Publication-grade pure-vector SVG diagrammer with vector lint gates & 2× headless rendering—authored all `main` diagrams.
  Files: [Style Spec](showcase-suites/blueprint-figure-svg/domain/references/style-spec.md) · [lib/blueprint.mjs](showcase-suites/blueprint-figure-svg/domain/lib/blueprint.mjs)
- **`blueprint-pages-kit`** — Zero-CDN Swiss Blueprint A2 product-site kit with 375px + 1440px CDP overflow gates—built and verified the [live interactive product site](https://yuxuan6426.github.io/eve-of-rsi/?lang=en).
  Files: [Story Spec](showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md) · [lib/site-audit.mjs](showcase-suites/blueprint-pages-kit/domain/lib/site-audit.mjs)
- **`grill-me`** — Cross-harness structured design-interview cell (explore first → 1 question/turn → `(Recommended)` → DAG brief compiler).
  Files: [Interview Protocol](showcase-suites/grill-me/domain/references/interview-protocol.md) · [lib/decision-tree.mjs](showcase-suites/grill-me/domain/lib/decision-tree.mjs)
- **`oss-launch-kit`** — 6-stage zero-to-launch open-source conductor (privacy, SPDX license, link, wide-table & no-Mermaid gates, live smoke CLIs, and typed `consumes` contracts for `grill-me` & `blueprint-*`).
  Files: [domain/skill.json](showcase-suites/oss-launch-kit/domain/skill.json) · [lib/launch-audit.mjs](showcase-suites/oss-launch-kit/domain/lib/launch-audit.mjs)

### 2. Scientific Computing & 3D Educational Visualization (3)

- **`physanim`** — Math & physics animation and scientific visualization with MATLAB cross-verification and MP4/HTML/SVG deliverables.
  Files: [domain/guide.md](showcase-suites/physanim/domain/guide.md) · [OKF Index](showcase-suites/physanim/domain/okf/index.md)
- **`matlab-prl-figure-kit`** — PRL-style MATLAB figures & animations (locked `environment.json`) with CJK/Latin font and vector export checks.
  Files: [domain/guide.md](showcase-suites/matlab-prl-figure-kit/domain/guide.md) · [domain/environment.json](showcase-suites/matlab-prl-figure-kit/domain/environment.json)
- **`sculta`** — Parametric 3D CAD modeling & offline Three.js preview (locked `environment.json`) with automatic exploded-view web viewer.
  Files: [domain/guide.md](showcase-suites/sculta/domain/guide.md) · [domain/adapter.mjs](showcase-suites/sculta/domain/adapter.mjs)

### 3. Multi-Cloud & Third-Party Compute Orchestration (4)

- **`compute-fleet`** — Multi-provider, multi-key batch scheduler cell (standalone repo: [`yuxuan6426/compute-fleet`](https://github.com/yuxuan6426/compute-fleet) · [Product Site](https://yuxuan6426.github.io/compute-fleet/?lang=en)): isolated onboarding from env + docs URL, live `calibrate` with full-output `auto` defaults, adaptive proxy/soft isolation, 429 AIMD, and resumable JSONL runs; exports `asc.compute.fleet-probe@1`, `fleet-batch@1`, and `fleet-onboard@1`.
  Files: [domain/guide.md](showcase-suites/compute-fleet/domain/guide.md) · [domain/skill.json](showcase-suites/compute-fleet/domain/skill.json)
- **`opencode-ccswitch-outsource`** — Best-practice outsourcing cell that dispatches single or batch text/code/review tasks via OpenCode CLI to third-party models preconfigured in CC Switch, guaranteeing full session-log persistence for live CC Switch token/error telemetry while conserving main-agent quota and bypassing Windows command-line length limits.
  Files: [domain/guide.md](showcase-suites/opencode-ccswitch-outsource/domain/guide.md) · [domain/cli.mjs](showcase-suites/opencode-ccswitch-outsource/domain/cli.mjs) · [OKF Contract](showcase-suites/opencode-ccswitch-outsource/domain/okf/opencode-ccswitch-contract.md)

- **`inkstone-compute`** — Intern Discovery cloud compute (upstream: [`yuxuan6426/inkstone-compute`](https://github.com/yuxuan6426/inkstone-compute)): cloud disk sync, training jobs, and dev instances.
  Files: [domain/guide.md](showcase-suites/inkstone-compute/domain/guide.md) · [domain/adapter.mjs](showcase-suites/inkstone-compute/domain/adapter.mjs)
- **`moark-compute`** — Browserless Moark GPU scheduling (upstream: [`yuxuan6426/moark-compute`](https://github.com/yuxuan6426/moark-compute)): containers, SSH runs, and SFTP transfers.
  Files: [domain/guide.md](showcase-suites/moark-compute/domain/guide.md) · [domain/adapter.mjs](showcase-suites/moark-compute/domain/adapter.mjs)

### 4. Decoupled Multimodal Media & Document Publishing (5)

- **`media-evidence`** — Reference media & video breakdown delivering timecoded shot sheets, sourced assets, and production notes.
  Files: [domain/guide.md](showcase-suites/media-evidence/domain/guide.md) · [domain/adapter.mjs](showcase-suites/media-evidence/domain/adapter.mjs)
- **`video-voice`** — Narration & speech-timestamp synthesis (locked `environment.json`) with WAV/subtitle export and verified cache replay.
  Files: [domain/guide.md](showcase-suites/video-voice/domain/guide.md) · [domain/environment.json](showcase-suites/video-voice/domain/environment.json)
- **`video-assembly`** — Multitrack video assembly & decoupled draft plans (locked `environment.json`) combining video, narration, BGM, and captions.
  Files: [domain/guide.md](showcase-suites/video-assembly/domain/guide.md) · [domain/environment.json](showcase-suites/video-assembly/domain/environment.json)
- **`gemini-doc-typeset`** — Standalone multi-preset Gemini Task Mode dual-format (`.docx` + `.pdf`) typesetting & offline gate cell (`handout`/`paper`/`spec`/`general`), exporting `asc.doc.gemini-typeset-pack@1`.
  Files: [domain/guide.md](showcase-suites/gemini-doc-typeset/domain/guide.md) · [domain/skill.json](showcase-suites/gemini-doc-typeset/domain/skill.json)
- **`exam-review-forge`** — Multi-source study materials pipeline optionally consuming [`compute-fleet`](showcase-suites/compute-fleet/domain/skill.json) (`asc.compute.fleet-probe@1` / `fleet-batch@1`) and [`gemini-doc-typeset`](showcase-suites/gemini-doc-typeset/domain/skill.json) (`asc.doc.gemini-typeset-pack@1`) while keeping course scanning, dual-track clustering, and pure B&W figure checks cleanly decoupled.
  Files: [domain/guide.md](showcase-suites/exam-review-forge/domain/guide.md) · [OKF Index](showcase-suites/exam-review-forge/domain/okf/index.md)

## Manual Cold-Boot Commands

```bash
# Choose a fixed permanent root (Windows: D:/ASC or ~/ASC; macOS/Linux: ~/ASC)
git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git ~/ASC
cd ~/ASC

# 1. Initialize all 19 standalone Git cells under suites/ and patrol the 15 zero-Conda portable cells
# (Pass --all to also register & pulse the 4 Conda/toolchain cells; --allow-ephemeral only for temp trials)
node maintenance/bootstrap-showcase.mjs

# 2. Check status, contract DAG graph, <500B contract card, and history compaction threshold
node heartbeat.mjs status
node heartbeat.mjs graph
node suites/grill-me/asc.mjs ensure
node suites/grill-me/asc.mjs contract
node suites/no-negative-echo/asc.mjs compact --check true

# 3. Run the end-to-end lock-crash recovery & single-rule retraction drill
node maintenance/verify-rule-recovery.mjs "Your Full Harness" "Your Full Model Name"
```

## Wiring Shell-Layer Hooks (Zero OS Cron Jobs)

[hooks/asc-hook.mjs](hooks/asc-hook.mjs) supports `--host antigravity|codex|claude` and `--event session-start|post-tool|stop`, running with zero subprocesses and returning `{}` (0 tokens) when healthy:

- **Antigravity**: add `asc-shell-lifecycle` (`SessionStart`, `PostToolUse` matching `run_command|read_file|view_file`, `Stop`) in `~/.gemini/config/hooks.json`.
- **Codex**: add `SessionStart`, `PostToolUse`, `Stop` under `hooks` in `~/.codex/hooks.json` (coexists cleanly with existing `UserPromptSubmit` hooks).
- **Claude Code**: add `SessionStart`, `PostToolUse` (`Bash|Read`), `Stop` under `hooks` in `~/.claude/settings.json`.

## License

Licensed under the [Apache License 2.0](LICENSE) (upstream reference cells retain their original open-source licenses, such as MIT for `no-negative-echo`, `agent-letters`, `inkstone-compute`, and `moark-compute`).
