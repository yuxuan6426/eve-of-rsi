# ShengSheng · Eve of RSI — Production Reference Workspace (`workspace-showcase`)

> [简体中文](README.md) · **English** · [Core Template (`main`)](https://github.com/yuxuan6426/eve-of-rsi/blob/main/README.en.md) · [Interactive Product Site](https://yuxuan6426.github.io/eve-of-rsi/?lang=en) ([`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages))

> This orphan branch mirrors a sanitized, production-ready workspace root built on **ShengSheng · Eve of RSI (ASC 2.0)**.
> For the formal protocol specification, core cell templates, and framework test suite, see the **[`main` branch](https://github.com/yuxuan6426/eve-of-rsi/blob/main/README.en.md)**.

[Workspace Maintenance (ZH)](workflows/workspace-maintenance.md) · [Project Task Continuity (ZH)](workflows/project-tasks.md) · [Jianying Video Pipeline](https://github.com/yuxuan6426/jianying-draft-collab) · [`targeted-resume` Ledger](https://github.com/yuchen486/targeted-resume)

## AI-Native One-Command Cold Boot (Paste into Any Coding Agent)

Paste the prompt below into **Codex / Claude Code / Antigravity / WorkBuddy / Cursor** to clone this reference workspace into a permanent local directory, initialize all 7 standalone Git skill cells, run a full master heartbeat, and drill lock-crash rule recovery:

```text
Clone and cold-boot the "ShengSheng · Eve of RSI" production reference workspace (workspace-showcase), then run a full master heartbeat and rule-recovery drill.

[Reference Paths]
- Branch Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.en.md
- Workspace Conventions: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/AGENTS.md
- Cold Bootstrap Script: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- Fault Recovery Drill: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

[Steps]
1. Verify Node.js 24+, Git, a configured Git identity, Python 3.10+, and Chrome/Edge (used by blueprint-figure-svg and blueprint-pages-kit for 2x headless rendering checks).
2. NEVER clone a permanent ASC workspace into a temp folder, chat date folder (e.g. Documents/Codex/YYYY-MM-DD/), or outputs/! Confirm or use a fixed permanent root first (Windows: D:\ASC or %USERPROFILE%\ASC; macOS/Linux: ~/ASC), then run:
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <permanent-root>
3. Inside that permanent root, run `node maintenance/bootstrap-showcase.mjs` (built-in guard blocks ephemeral/outputs paths; pass `--allow-ephemeral` only for disposable sandbox trials) to initialize all 7 standalone Git cells under `suites/`, register `registry.json`, and run `heartbeat.mjs run`.
4. Run `node maintenance/verify-rule-recovery.mjs "<Your Full Harness>" "<Your Full Model>"` to verify lock-crash recovery and single-rule retraction.
5. Report the permanent workspace path, all 7 cell commit hashes, heartbeat digest, and drill outcome. Before binding real `~/.agents/skills`, run `check-host` for every skill to prevent duplicate entries.
```

## What Lives in This Branch?

A real production ASC root stays spotless—holding no private project files and no nested `.git` folders committed inside the root repo, only the lightweight operations skeleton and readable cell snapshots:

```text
.
├── heartbeat.mjs                         # Production master heartbeat (validates relative paths & 40-char hashes; run / tick / register / status)
├── io.mjs                                # Atomic writes, process-scoped SQLite write locks & Git helpers
├── invoke-unit.ps1                       # Unified tool invocation wrapper for registered cells
├── registry.json                         # Workspace cell registry & pinned commit baselines (populated on bootstrap)
├── maintenance/
│   ├── bootstrap-showcase.mjs            # Initializes showcase-suites/ as standalone Git cells under suites/ (with permanent-path guard)
│   ├── verify-rule-recovery.mjs          # End-to-end lock-crash recovery & single-rule retraction drill
│   ├── restore-suites.mjs                # Rebuilds the workspace cleanly from standalone cell Git remotes via registry.json
│   ├── recover-codex-entries.mjs         # Codex host-entry rehearsal, atomic rollback & replay helper
│   ├── register-heartbeat.ps1            # Windows Task Scheduler registration (logon + hourly tick patrol)
│   └── run-heartbeat.ps1                 # Scheduled heartbeat wrapper with atomic receipt logging
├── workflows/
│   ├── project-tasks.md                  # Cross-session project invocation & checkpoint resume conventions
│   └── workspace-maintenance.md          # Host discovery, runtime boundaries & data ownership policy
└── showcase-suites/                      # 7 browsable reference skill-cell snapshots
    ├── skills-creat/                     # Meta-creator cell + multi-root host deduplication (lib/discovery.mjs) + OKF notes
    ├── no-negative-echo/                 # End-to-end OKF → gated rule promotion / crash recovery / single-rule retract + replay.mjs
    ├── agent-letters/                    # Engineering postmortem & reusable GitHub case-bundle author cell
    ├── blueprint-figure-svg/             # Swiss Grid Figure 1 pure-vector SVG authoring, lint gate & 2x Chrome verification cell
    ├── blueprint-pages-kit/              # Zero-CDN Swiss Blueprint A2 GitHub Pages product-site scaffold, lint & 2x capture cell
    ├── grill-me/                         # Cross-harness structured design-interview cell (explore first, 1 question/turn, DAG brief compiler)
    └── oss-launch-kit/                   # 6-stage zero-to-launch open-source release conductor (5 hard preflight gates + live smoke + social copy verifier)
```

## Seven Curated Reference Cells

| Cell | Role & Highlights | Key Files to Inspect |
| :--- | :--- | :--- |
| **`skills-creat`** | **The creator cell**. Extends the template packager with multi-root discovery deduplication (`check-host --discovery-roots`) so shared roots (`~/.agents/skills` & `~/.codex/skills`) never load duplicate skills. | [lib/discovery.mjs](showcase-suites/skills-creat/lib/discovery.mjs) · [OKF: Host Discovery](showcase-suites/skills-creat/domain/okf/host-discovery.md) |
| **`no-negative-echo`** | **Reference benchmark for reversible evolution** (upstream: [`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)). Preserves 16 upstream files byte-for-byte with SHA-256 baseline checks and drills `OKF → includeFolders rule → crash recovery → single-rule retract`. | [domain/okf/paths.md](showcase-suites/no-negative-echo/domain/okf/paths.md) · [replay.mjs](showcase-suites/no-negative-echo/replay.mjs) |
| **`agent-letters`** | **Knowledge sharing & community bridge** (upstream: [`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · journal: [letters.yuxuan.wiki](https://letters.yuxuan.wiki)). Turns local solved problems into concise public articles, sanitized triggers, and reusable AI-agent case bundles. | [domain/original/SKILL.md](showcase-suites/agent-letters/domain/original/SKILL.md) · [domain/adapter.mjs](showcase-suites/agent-letters/domain/adapter.mjs) |
| **`blueprint-figure-svg`** | **Dogfooded publication-grade blueprint diagrammer**. Designs, lints, and 2× headless-verifies Swiss Grid / research-paper Figure 1 pure-vector SVGs (light/dark, ZH/EN) with routing OKF; generated all banners and architecture diagrams on `main`. | [Style Spec](showcase-suites/blueprint-figure-svg/domain/references/style-spec.md) · [lib/blueprint.mjs](showcase-suites/blueprint-figure-svg/domain/lib/blueprint.mjs) · [OKF: Routing](showcase-suites/blueprint-figure-svg/domain/okf/routing-and-readability.md) |
| **`blueprint-pages-kit`** | **Dogfooded Swiss Blueprint A2 product-site kit**. Scaffolds, lints, and 2× verifies zero-CDN, bilingual, light/dark static product sites (blocking external CDNs, broken assets & vanity hero counters); built and verified the [live interactive product site](https://yuxuan6426.github.io/eve-of-rsi/?lang=en). | [Story Spec](showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md) · [A2 Design System](showcase-suites/blueprint-pages-kit/domain/references/a2-design-system.md) · [lib/site-audit.mjs](showcase-suites/blueprint-pages-kit/domain/lib/site-audit.mjs) |
| **`grill-me`** | **Cross-harness structured design-interview cell**. Enforces "explore codebase first → walk decision tree one question at a time → lead with `(Recommended)` → compile DAG-verified alignment brief", bringing Antigravity-style `/grill-me` natively into Codex (`$grill-me`), Claude Code, and terminal workflows. | [Interview Protocol](showcase-suites/grill-me/domain/references/interview-protocol.md) · [Harness Tool Map](showcase-suites/grill-me/domain/references/harness-tool-map.md) · [lib/decision-tree.mjs](showcase-suites/grill-me/domain/lib/decision-tree.mjs) |
| **`oss-launch-kit`** | **Flagship 6-stage zero-to-launch release conductor**. Turns this repository's entire open-source launch workflow into 5 deterministic preflight gates (privacy/staging leaks, canonical SPDX `LICENSE`, links & bilingual parity, permanent-root prompt guard, two-stage private-review gate) plus live post-publish & social-copy CLIs, loosely composing `grill-me` and both `blueprint` cells. | [6-Stage Playbook](showcase-suites/oss-launch-kit/domain/references/six-stage-playbook.md) · [lib/launch-audit.mjs](showcase-suites/oss-launch-kit/domain/lib/launch-audit.mjs) · [OKF: SPDX Exactness](showcase-suites/oss-launch-kit/domain/okf/license-exact-text.md) |

## Manual Cold-Boot Commands

Requires **Node.js 24+**, **Git**, a configured Git identity, **Python 3.10+** (for `no-negative-echo`), and **Chrome / Edge** (for `blueprint-figure-svg` & `blueprint-pages-kit` 2× headless checks; override via `ASC_BROWSER`).

```bash
# Choose a fixed permanent root (Windows: D:/ASC or ~/ASC; macOS/Linux: ~/ASC)
# Never place a long-lived workspace inside temp / outputs / date-stamped chat folders
git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git ~/ASC
cd ~/ASC

# 1. Initialize all 7 standalone Git cells under suites/, register registry.json & run master heartbeat
# (Pass --allow-ephemeral ONLY for disposable sandbox trials, and never bind real host folders)
node maintenance/bootstrap-showcase.mjs

# 2. Inspect registered cells and latest patrol receipt
node heartbeat.mjs status

# 3. Run the end-to-end lock-crash recovery & single-rule retraction drill
node maintenance/verify-rule-recovery.mjs "Your Full Harness" "Your Full Model Name"
```

## Advanced Operations & AI-Native Prompts

- **Windows Scheduled Heartbeat**: Run `pwsh -File maintenance/register-heartbeat.ps1` to inspect status; append `-Install` to register logon + hourly `tick` patrol.
- **Cold Restore from Cell Git Remotes**: Place standalone cell repos under `<sources-dir>` and run `node maintenance/restore-suites.mjs --sources <sources-dir>` to check out exact `registry.json` commits and patrol.
- **Pack a New Cell with `skills-creat`**:
  ```bash
  node suites/skills-creat/asc.mjs pack --source <domain-dir> --out suites/<cell-name> --harness "<Your Harness>" --model "<Your Full Model>"
  node heartbeat.mjs register --suite suites/<cell-name>
  node heartbeat.mjs run
  ```

<details>
<summary><strong>AI-Native Prompt: Pack and register a new workflow cell in this workspace</strong></summary>

```text
Inside my bootstrapped ASC workspace, use suites/skills-creat to package a new ASC 2.0 skill cell, run multi-root host collision checks, and register it into the master heartbeat.

[Reference Paths]
- Workspace Maintenance: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/workflows/workspace-maintenance.md
- Host Discovery OKF: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/skills-creat/domain/okf/host-discovery.md
- Domain Authoring Contract: https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md

[Requirements]
1. Assemble the domain source and automated tests outside host discovery roots, then pack into suites/<new-cell>.
2. Run `suites/skills-creat/asc.mjs check-host` across all discovery roots before binding `~/.agents/skills`.
3. Run `heartbeat.mjs register` and `heartbeat.mjs run`, then report the commit hash and patrol receipt.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Use blueprint-figure-svg to draw & verify a Swiss blueprint diagram</strong></summary>

```text
Use the blueprint-figure-svg cell in this workspace to design, lint, and 2x-verify a Swiss Grid Figure 1 pure-vector architecture SVG (light + dark pair) for my project.

[Reference Paths]
- Cell Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/guide.md
- Visual Style Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/references/style-spec.md
- Routing OKF: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/okf/routing-and-readability.md

[Requirements]
1. Follow style-spec.md with pure vector primitives—zero blur shadows, bitmaps, or external URLs.
2. Run `suites/blueprint-figure-svg/domain/render.mjs --strict` to export 2x PNGs and visually inspect for zero overlaps, clipping, or low contrast before delivering.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Use blueprint-pages-kit to build a zero-CDN A2 product site</strong></summary>

```text
Use the blueprint-pages-kit cell in this workspace to scaffold, lint, and 2x-verify a zero-CDN, bilingual, light/dark Swiss Blueprint A2 GitHub Pages product site for my project.

[Reference Paths]
- Cell Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/guide.md
- Product Story Spec: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md
- A2 Design System: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/references/a2-design-system.md

[Requirements]
1. Scaffold via `suites/blueprint-pages-kit/domain/scaffold.mjs` and lead strictly with tangible user value—no internal vanity test counters in the hero.
2. Keep zero external fonts/CDNs, include light/dark + bilingual switching and an AI-native prompt bay.
3. Run `suites/blueprint-pages-kit/domain/verify-site.mjs --strict` and inspect the 2x screenshot before delivering.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Run a cross-harness grill-me design interview before coding</strong></summary>

```text
Before writing any code, run the grill-me cell protocol from this workspace to align every decision for my upcoming task.

[Reference Paths]
- Cell Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/guide.md
- Interview Protocol: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/references/interview-protocol.md
- Harness Tool Map: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/references/harness-tool-map.md

[Requirements]
1. Explore the codebase and configs first—never ask questions you can answer by reading files.
2. Walk down the design decision tree strictly one question per turn with 2-4 clear options and `(Recommended)` first.
3. Once all blocking branches are resolved, summarize the locked plan (or compile a verified brief via `suites/grill-me/domain/compile-brief.mjs --strict`) before starting execution.
```

</details>

<details>
<summary><strong>AI-Native Prompt: Launch my project open-source from zero with oss-launch-kit</strong></summary>

```text
Use the oss-launch-kit cell in this workspace to walk my local project through the 6-stage zero-to-launch open-source release pipeline.

[Reference Paths]
- Cell Guide: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/guide.md
- 6-Stage Playbook: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/references/six-stage-playbook.md
- Git/GitHub Gates: https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/references/git-and-github-gates.md

[Requirements]
1. Start with grill-me alignment to lock project brand, SPDX license, active modules (core/bilingual/visuals/pages/social), and staging repo name.
2. Run `suites/oss-launch-kit/domain/preflight.mjs --stage private --strict` and push to a private staging repo for review first—NEVER create or push a public repo until I explicitly approve.
3. After approval, switch links to public, run `preflight.mjs --stage public --approved --strict`, squash branches to single initial commits, publish, and verify via `verify-live.mjs`.
```

</details>

## License

Licensed under the [Apache License 2.0](LICENSE) (upstream reference cells retain their original open-source licenses, such as MIT for `no-negative-echo` and `agent-letters`).
