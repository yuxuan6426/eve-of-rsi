<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg" />
    <img alt="ShengSheng · Eve of RSI — Autonomous Self-Growing Skill Cells (ASC 2.0)" src="assets/banner-light.svg" width="100%" />
  </picture>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://yuxuan6426.github.io/eve-of-rsi/?lang=en">Interactive Product Site</a> · <a href="SPEC.en.md">ASC 2.0 Spec</a> · <a href="https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.en.md">Reference Workspace (workspace-showcase)</a>
</p>

<p align="center">
  <img alt="Protocol ASC 2.0" src="https://img.shields.io/badge/Protocol-ASC%202.0-C2410C?style=flat-square" />
  <img alt="Release v2.2.1" src="https://img.shields.io/badge/Release-v2.2.1-0F172A?style=flat-square" />
  <img alt="Cross-Harness" src="https://img.shields.io/badge/Harnesses-Codex%20%7C%20Antigravity%20%7C%20Claude%20Code%20%7C%20WorkBuddy-1E3A5F?style=flat-square" />
  <img alt="Node.js 24+" src="https://img.shields.io/badge/Node.js-24%2B-0F172A?style=flat-square" />
  <img alt="Apache-2.0 License" src="https://img.shields.io/badge/License-Apache--2.0-334155?style=flat-square" />
</p>

<p align="center">
  <sub><strong>Protocol vs. Release Versioning</strong>: The protocol family is <code>ASC 2.0</code> (Autonomous Self-Growing Skill Cell 2.0); the current repository release, <code>package.json</code>, and Git tag are unified at <strong><code>v2.2.1</code></strong> (including v2.1 shell hooks / <code>ensure</code> / lossless <code>compact</code> and v2.2 versioned contract ports / anti-triangle DAG gates).</sub>
</p>

---

> **"Life begets life; that is the essence of change."** (*I Ching*)
>
> **Simple tasks never needed skills. Complex workflows do—and complex workflows cannot survive semantic drift.**

Suppose you spend an evening getting a multi-step pipeline working inside Codex and package it with Codex's own skill builder. Tomorrow you switch to Antigravity, Claude Code, or WorkBuddy. Even if the new harness can read your prose, **it does not interpret the workflow under the same execution contract**—one misunderstood step silently derails the whole run.

Use agents long enough and the rest piles up too: `SKILL.md` files bloat until system context chokes before work even starts; skill scripts tangle with user repos and fight over Python/Node runtimes; hard-won fixes vanish when a chat closes; letting an agent rewrite its own prompts risks breaking yesterday's working workflow; and once multiple skills start collaborating (`A` calls `B`, then `C` copies `A`'s chain and hard-links both `A` and `B`), your skill library tangles into a brittle spiderweb where changing one tool breaks three downstream workflows.

**ShengSheng · Eve of RSI** (powered by **ASC 2.0 · Autonomous Self-Growing Skill Cell**) solves all six problems at once—turning complex capabilities into standalone, contract-typed, safely growing, self-healing **Git skill cells** that bring calm predictability back to human-agent work.

## Why Use ShengSheng? Six Concrete Benefits

- **1. Switching harnesses drifts complex workflows → Pack once, run identically everywhere**
  Moves steps, I/O contracts, locked runtimes, and acceptance checks out of fragile prose into one deterministic protocol and CLI; a cell built in Codex runs identically in Antigravity, Claude Code, or WorkBuddy without guesswork.
- **2. `SKILL.md` bloats and eats your context window → Zero always-on context bloat**
  Registers only an ultra-thin stub into any host skills folder (1 instruction line, 7 lines / ~200 bytes total); `GUIDE.md`, runtime rules, and relevant OKF notes load strictly on demand even with dozens of installed cells.
- **3. Dependency clashes & messy project folders → Clean repos & instant cold-boot migration**
  Locked runtimes, scratch jobs, and write locks live inside the cell's `.local/` while projects hold only inputs, checkpoints, and deliverables—zero secret leaks, zero Python/Node collisions, and instant cold boot from Git on a new machine.
- **4. Lessons vanish overnight; edits break old runs → Compounding growth that stays reversible**
  Verified fixes commit to cell-owned **OKF knowledge**; behavioral rules must clear full acceptance gates before atomic activation, any single rule can be retracted cleanly, and in-flight tasks stay pinned.
- **5. Broken entries, bloated history & intrusive OS cron jobs → Zero daemons, millisecond self-healing**
  Event-driven shell hooks ([asc-hook.mjs](hub/asc-hook.mjs)) + sub-10ms `ensure` + lossless `compact` replace OS scheduled tasks—`SessionStart` heals drifted stubs with zero subprocesses, `Stop` nudges deduplicated reflection only on error-recovery turns, and `compact` archives epochs into `history/epoch-NNN.jsonl`.
- **6. Multi-skill composition tangles into a spiderweb → Clean composable chips with DAG gates**
  Versioned `exports / consumes` contracts + `< 500B` contract cards + allowlisted `resolve` + workspace DAG gate ([topology.mjs](cell/lib/topology.mjs) / [resolve.mjs](cell/lib/resolve.mjs)) keep high-order cells to pure domain deltas, block cycles, transitive triangles (`C→A→B` & `C→B`), and dev leaks, and support zero-prereq `ASC_SUITE_MAP` bundling.

## AI-Native One-Click Entry (Paste into Any Coding Agent)

This README is written for humans to see the value and design; to try it hands-on, paste the prompt below straight into **Codex / Antigravity / Claude Code / WorkBuddy / Cursor** (every section below also provides a repo-linked AI-native prompt):

```text
Please set up and walk me through "ShengSheng · Eve of RSI" (Protocol: ASC 2.0, Release: v2.2.1) in an isolated sandbox.

[Reference Paths (aligned with v2.2.1 main & tag)]
- Repository: https://github.com/yuxuan6426/eve-of-rsi
- Release Tag: https://github.com/yuxuan6426/eve-of-rsi/releases/tag/v2.2.1
- Formal Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.en.md
- Agent Conventions: https://github.com/yuxuan6426/eve-of-rsi/blob/main/AGENTS.md
- Windows Quickstart: https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/WINDOWS.en.md

[Steps]
1. Verify Node.js 24+, Git, and Git author config; clone the repo, confirm package.json is 2.2.1 (or latest main), and run `npm run verify`.
2. Set ASC_HARNESS and ASC_MODEL to your actual full harness and model names.
3. Keep disposable trial sandboxes strictly separate from permanent production workspaces:
   - Disposable sandbox trial: derive `skills-creat` and `hub` in a temp folder, pack `text-report`, bind ONLY a trial host folder (never real `~/.agents/skills`), show me the ultra-thin `SKILL.md` stub (1 instruction line, 7 lines total), and run the first heartbeat pulse.
   - Permanent deployment: NEVER place a long-lived workspace inside a temp folder, chat date folder (e.g. `Documents/Codex/YYYY-MM-DD/`), or `outputs/`! Confirm a permanent root first (Windows: `D:\ASC` or `%USERPROFILE%\ASC`; macOS/Linux: `~/ASC`).
4. Plan a sample project task, pause at `normalize`, then resume from a separate process after checking `status`. Confirm the project stays clean and the output matches `task.json`.
5. Report the path used, generated thin entry, and how to migrate one of my real workflows into a permanent local ASC workspace.
```

## How It Works (Self-Growing Architecture Blueprint)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-en-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/architecture-en-light.svg" />
    <img alt="ShengSheng · Eve of RSI Self-Growing Loop Architecture (ASC 2.0 Swiss Blueprint)" src="assets/architecture-en-light.svg" width="88%" />
  </picture>
</p>

> Even the Swiss blueprint banners and architecture diagrams on this page were produced by [`blueprint-figure-svg`](https://github.com/yuxuan6426/eve-of-rsi/tree/workspace-showcase/showcase-suites/blueprint-figure-svg)—a standalone cell we packed mid-session, bound once into `~/.agents/skills`, and immediately shared across Codex and Antigravity via the same ultra-thin entry.

Four clear operating boundaries make the whole loop click:
1. **Thin Entry, On-Demand Depth**: Hosts register only a tiny `SKILL.md` stub (1 instruction line, 7 lines / ~200 bytes total); full instructions (`GUIDE.md`, `ASC-RUN.md`) and matching OKF topics load only when triggered.
2. **Isolated Cell Workspace vs. Clean Project**: Locked environments, temporary jobs, and write locks live inside each cell's `.local/`; user projects hold only inputs, `.asc/tasks/` checkpoints, and final deliverables for clean cross-session `resume`.
3. **Contract-Typed Composition & Anti-Triangle DAG Gate (v2.2 / current v2.2.1)**: Multi-cell workflows (`A + B + C = X`) declare versioned `exports / consumes` (`asc.<domain>.<cap>@<major>`) in `skill.json`, exchange `< 500B` `asc.mjs contract` cards, and locate providers through allowlisted `asc.mjs resolve` (with `ASC_SUITE_MAP` support for standalone zero-prereq bundles); `heartbeat.mjs graph` and `SessionStart` block hardcoded sibling paths, cycles, transitive triangles (`C→A→B` & `C→B`), and dev-suite leaks.
4. **Reversible Growth, Shell-Layer Self-Healing & Lossless Compaction**: Cross-host shell hooks (`SessionStart` / `PostToolUse` / `Stop`) replace OS scheduled tasks—silently healing stubs on startup and waking reflection at most once per error-recovery turn; pre-call `ensure` passes in milliseconds or auto-heals; queued rules clear full acceptance before atomically advancing `refs/asc/live`; `compact` losslessly archives epochs into `history/INDEX.md` to keep every cell's Git root lean.

<details>
<summary><strong>AI-Native Prompt: Package one of your complex workflows into a portable ASC cell</strong></summary>

```text
Help me package a complex workflow from my current workspace into a portable, thin-entry ASC 2.0 (v2.2.1) self-growing skill cell with versioned contract ports.

[Reference Paths]
- Domain Authoring Contract: https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md
- Zero-Dep Text Example: https://github.com/yuxuan6426/eve-of-rsi/tree/main/examples/text-report
- Python Locked-Env Example: https://github.com/yuxuan6426/eve-of-rsi/tree/main/examples/python-lines
- Architecture & Data Flow: https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/ARCHITECTURE.en.md

[Requirements]
1. Define the explicit domain/ manifest (`skill.json`, `adapter.mjs`, `guide.md`, `okf/index.md`), keeping runtime/temp workspaces inside the cell and user files in projects.
2. Implement real `verify` and `test` gates while ensuring undeclared local secrets or `.env` files never enter the bundle.
3. Pack via `skills-creat`, inspect the generated ultra-thin host `SKILL.md`, test cross-process resume, and report the outcome.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Drill reversible OKF learning & gated rule evolution</strong></summary>

```text
Inside a disposable clone of my deployed ASC 2.0 (v2.2.1) cell, walk through one full loop of "OKF learn → gated rule proposal → atomic refs/asc/live switch → single-rule withdrawal".

[Reference Paths]
- Runtime & Learning Contract: https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/ASC-RUN.md
- Maintenance & Learn Walkthrough: https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/MAINTENANCE.md
- Formal Rule Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.en.md

[Requirements]
1. Keep my production cell untouched by working strictly in a temporary clone.
2. Commit a verified OKF topic via `learn` and inspect the commit.
3. Propose a rule backed by that OKF source, verify gate rejection vs. atomic promotion, and cleanly retract it.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Audit &amp; decouple multi-cell topology (eliminate over-linking &amp; transitive triangles)</strong></summary>

```text
Audit and decouple cross-skill dependencies in my ASC 2.0 (v2.2.1) workspace so multi-cell workflows compose cleanly without over-linking.

[Reference Paths]
- Formal Contract & Topology Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.en.md
- Topology & Blast-Radius Engine: https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/lib/topology.mjs
- Allowlisted Capability Resolver: https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/lib/resolve.mjs
- Domain Manifest Authoring Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md

[Requirements]
1. Scan every cell for hardcoded sibling paths, relative cross-suite escapes, duplicated transport stacks, or undeclared links.
2. Promote reusable foundations into explicit `exports` (`asc.<domain>.<cap>@<major>`) with `< 500B` `asc.mjs contract` cards; keep high-order cells to pure domain deltas resolving providers via allowlisted `consumes` + `asc.mjs resolve` (compatible with `ASC_SUITE_MAP`).
3. Run `node heartbeat.mjs graph` and `node heartbeat.mjs run` to verify zero cycles, zero transitive triangles (`C→A→B` & `C→B`), zero undeclared edges, and zero dev-registry leaks, then output the Mermaid DAG and blast radius.
```

</details>

## Three Real-World Complex Workflow Practices

Simple prompts rarely expose why protocol-level isolation matters; complex, heavy-dependency, multi-stage production pipelines do:

- **Branded Office Bot Forge · [`yuxuan6426/asc-bot-forge`](https://github.com/yuxuan6426/asc-bot-forge)**: Itself a standalone ASC 2.0 cell repository packaging OpenMausBot overlays, a 1+12 local & Chinese LLM matrix, Web/Desktop confined MCP, automatic `ASC_SUITE_MAP` zero-prereq multi-suite contract injection, and bundle zero-leak auditing.
- **Decoupled Multimodal Media & Physics Animation Constellation · `media-evidence` + `video-voice` + `music-production` + `video-assembly` + `physanim`** (full teaching pipeline: [`teaching-experiment-video`](https://github.com/yuxuan6426/teaching-experiment-video)): Peer constellation cells isolate their locked Conda/Python runtimes and hand off strictly through versioned `exports / consumes` contracts and 48kHz PCM WAV / word-timestamp artifact protocols, while high-order practice cells encapsulate only domain-specific physics and foley deltas—guarded against path piercing and transitive triangles by the workspace DAG gate.
- **Fact-Verified Single-Page Resume & Career Growth Ledger · [`yuchen486/targeted-resume`](https://github.com/yuchen486/targeted-resume)**: Shows clean data isolation paired with continuous personal growth. Private career facts stay strictly inside a local data boundary, grow across sessions via `growth` with instant revert, and compile tailored black-and-white A4 PDFs/HTML gated by `audit:copy` and `inspect:pdf`.

## Reference Workspace & Ecosystem (17 Curated Cells)

The orphan branch **[`workspace-showcase`](https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.en.md)** mirrors a real sanitized workspace root (production vs. dev-only registry isolation, workspace-wide contract DAG & anti-triangle gate `topology.mjs`, cross-host `hooks/asc-hook.mjs` replacing Windows scheduled tasks, multi-root host deduplication, and crash-recovery drill) with **17 browsable cells** upgraded to the latest `v2.2.1` (`ensure` / `compact` / `contract` / `resolve`) 17-file kernel:

- **Meta, Release & Blueprint Engineering (7)**:
  - **`skills-creat`**: Creator cell with `check-host` and multi-root discovery deduplication (`lib/discovery.mjs`);
  - **`no-negative-echo`** (upstream: [`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)): Reference cell for OKF → gated rule promotion → crash recovery → single-rule withdrawal;
  - **`agent-letters`** (upstream: [`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · journal: [letters.yuxuan.wiki](https://letters.yuxuan.wiki)): Turns solved engineering problems into public articles and reusable GitHub case bundles;
  - **`blueprint-figure-svg`**: Dogfooded Swiss Grid Figure 1 pure-vector SVG cell (with vector lint gates and 2× headless Chrome verification—used to generate every diagram on this page);
  - **`blueprint-pages-kit`**: Dogfooded Swiss Blueprint A2 zero-dependency GitHub Pages cell (built and verified this repo's [live interactive product site](https://yuxuan6426.github.io/eve-of-rsi/));
  - **`grill-me`**: Cross-harness structured design-interview cell (explore first → one question at a time → `(Recommended)` defaults → DAG alignment brief compiler);
  - **`oss-launch-kit`**: Flagship 6-stage zero-to-launch open-source release conductor (5 hard preflight gates, canonical SPDX `LICENSE` checks, live post-publish & social copy checks).
- **Scientific Computing & 3D Educational Visualization (3)**:
  - **`physanim`**: Math & physics educational animation, dynamic problem solving, and scientific visualization cell (MATLAB cross-checks + MP4/HTML/SVG deliverables);
  - **`matlab-prl-figure-kit`**: Publication-grade PRL-style MATLAB static figures & animations with CJK/Latin font and vector export checks;
  - **`sculta`**: Parametric 3D CAD modeling & assembly cell generating offline interactive Three.js exploded-view previews automatically.
- **Multi-Cloud GPU Compute Orchestration (2)**:
  - **`inkstone-compute`** (upstream: [`yuxuan6426/inkstone-compute`](https://github.com/yuxuan6426/inkstone-compute)): Intern Discovery cloud disk, training job submission, and dev-instance workflow;
  - **`moark-compute`** (upstream: [`yuxuan6426/moark-compute`](https://github.com/yuxuan6426/moark-compute)): Browserless Moark GPU container scheduling, SSH execution, and SFTP sync.
- **Decoupled Multimodal Media & Document Publishing (5)**:
  - **`media-evidence`**: Reference media & local video breakdown cell delivering timecoded shot lists and sourced production specs;
  - **`video-voice`**: Narration script & speech-timestamp synthesis cell producing WAV audio, synced subtitles, and verified cache replay;
  - **`video-assembly`**: Footage, voiceover, BGM, and subtitle assembly cell delivering final video, timeline, and decoupled draft plans;
  - **`gemini-doc-typeset`**: Standalone multi-preset Gemini Task Mode dual-format (`.docx` + `.pdf`) pure-white typesetting & offline gate cell (`handout`/`paper`/`spec`/`general`), exporting `asc.doc.gemini-typeset-pack@1`;
  - **`exam-review-forge`**: Multi-source study materials pipeline consuming `asc.doc.gemini-typeset-pack@1` while keeping course scanning, dual-track clustering, and pure B&W figure checks cleanly decoupled.

<details>
<summary><strong>AI-Native Prompt: Cold-boot the 17-cell reference workspace with shell hooks & heartbeat</strong></summary>

```text
Clone and bootstrap the "ShengSheng · Eve of RSI" (ASC 2.0 · v2.2.1) 17-cell reference workspace (`workspace-showcase`) to see contract DAG gates, shell-layer hooks, heartbeat self-check, and crash-safe rule recovery in action.

[Reference Paths]
- Branch Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.en.md
- Shell-Layer Lifecycle Hook: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/hooks/asc-hook.mjs
- One-Command Bootstrap: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- Crash-Recovery Drill: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

[Steps]
1. NEVER clone a permanent ASC workspace into a temp directory, chat date folder (e.g. `Documents/Codex/YYYY-MM-DD/`), or `outputs/`! Confirm a permanent root first (Windows: `D:\ASC` or `%USERPROFILE%\ASC`; macOS/Linux: `~/ASC`), then run:
   `git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <permanent-root>`
2. Execute `node maintenance/bootstrap-showcase.mjs` inside that permanent root (the script guards against ephemeral/outputs paths; pass `--allow-ephemeral` only for disposable CI/sandbox trials) to initialize the standalone Git cells under `suites/` and run the master heartbeat.
3. Optionally wire `hooks/asc-hook.mjs` into Antigravity, Codex, or Claude Code native hooks, and run `node maintenance/verify-rule-recovery.mjs "<Your Full Harness>" "<Your Full Model>"` to verify lock-crash recovery and single-rule withdrawal.
```

</details>

## 3-Minute Manual Quickstart (Node.js 24+ & Git, Zero Core External Deps)

On Windows PowerShell 7, see [docs/WINDOWS.en.md](docs/WINDOWS.en.md). In Bash / Git Bash:

```bash
git clone https://github.com/yuxuan6426/eve-of-rsi.git eve-of-rsi
cd eve-of-rsi
npm run verify

export ASC_HARNESS='Your Harness'
export ASC_MODEL='Your Full Model Name'
demo_dir=$(mktemp -d)
actor=(--harness "$ASC_HARNESS" --model "$ASC_MODEL")

# 1. Derive creator cell and master heartbeat
node create.mjs creator --out "$demo_dir/skills-creat" "${actor[@]}"
node create.mjs hub --out "$demo_dir/hub" "${actor[@]}"

# 2. Pack standalone text cell, inspect the ultra-thin SKILL.md, and run heartbeat
cd "$demo_dir"
node skills-creat/asc.mjs pack --source skills-creat/example --out text-report "${actor[@]}"
node text-report/asc.mjs bind --host ./host-skills
cat ./host-skills/text-report/SKILL.md
node text-report/asc.mjs contract
node hub/heartbeat.mjs register --suite ./text-report
node hub/heartbeat.mjs graph
node hub/heartbeat.mjs run

# 3. Plan a project task → pause at checkpoint → resume from another terminal
mkdir project && cd project
printf '甲\n\n乙\n' > input.txt
node ../text-report/asc.mjs plan --project . --task count --goal "Verify text" --input input.txt --output result.json
node ../text-report/asc.mjs run --project . --task count --until normalize
node ../text-report/asc.mjs status --project . --task count
node ../text-report/asc.mjs resume --project . --task count
cat result.json
```

You will see the tiny `SKILL.md` stub (1 instruction line, 7 lines total with frontmatter & owner tag) in the host folder, the clean `.asc/tasks/count/task.json` checkpoint in the project, and verified delivery `{"lines":2,"characters":2}`. Run `npm test` at the repo root anytime to execute the full automated test suite.

## Documentation

- **[SPEC.en.md](SPEC.en.md)** ([ZH](SPEC.md)) — Formal ASC 2.0 specification: ownership, thin entries, checkpoints, OKF, contract topology & rule transactions
- **[docs/ARCHITECTURE.en.md](docs/ARCHITECTURE.en.md)** ([ZH](docs/ARCHITECTURE.md)) — Architecture blueprint, data flow, and maintenance contracts
- **[creator/AUTHORING.md](creator/AUTHORING.md)** — Authoring portable domain packages, contracts, and rule proposals
- **[docs/WINDOWS.en.md](docs/WINDOWS.en.md)** ([ZH](docs/WINDOWS.md)) — Windows PowerShell 7 quickstart and Codex / Antigravity / WorkBuddy binding
- **[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)** — Compatibility scope and production practice summaries
- **[docs/VERIFICATION.md](docs/VERIFICATION.md)** — Automated verification matrix and replay log
- **[docs/MAINTENANCE.md](docs/MAINTENANCE.md)** — Change ownership, verification checklist, and `learn` walkthrough

<details>
<summary><strong>AI-Native Prompt: Extend or contribute to the ASC 2.0 core template</strong></summary>

```text
Read the specification and maintenance conventions of "ShengSheng · Eve of RSI" (ASC 2.0 · v2.2.1) before helping me extend the ASC 2.0 kernel.

[Required Reading]
- Agent Conventions: https://github.com/yuxuan6426/eve-of-rsi/blob/main/AGENTS.md
- Formal Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.en.md
- Change Ownership: https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/MAINTENANCE.md

[Constraints]
1. Keep `cell/lib/pack.mjs` manifests synchronized with any kernel changes so standalone packaging and cold rebuilds remain intact.
2. Run `npm run verify` and `npm test` with real ASC_HARNESS and ASC_MODEL values and include Agent-Harness / Agent-Model trailers on commits.
```

</details>

## License

Licensed under the [Apache License 2.0](LICENSE).
