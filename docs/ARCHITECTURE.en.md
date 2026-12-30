# Architecture & Data Flow · ShengSheng (ASC 2.0)

> [简体中文](ARCHITECTURE.md) · **English**

## System Blueprint

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/architecture-en-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/architecture-en-light.svg" />
    <img alt="ShengSheng · Eve of RSI Self-Growing Loop Architecture (ASC 2.0 Swiss Blueprint)" src="../assets/architecture-en-light.svg" width="90%" />
  </picture>
</p>

The template repository handles generation and verification. The creator cell (`skills-creat`) copies only explicitly declared domain files plus fixed kernel files, delivering each skill cell as an independent Git repository. Both source and generated directories are freely movable; after moving a cell, re-bind host stubs to the new permanent path. See [packaging manifest](../cell/lib/pack.mjs) · [host binding implementation](../cell/lib/hosts.mjs).

| Artifact | Location | Machine Migration |
| --- | --- | --- |
| Cell code, guides, tests, OKF & rule ledger | Each cell's Git history | Clone the standalone cell repo preserving commits referenced by active tasks |
| User inputs, task state, stage outputs & deliverables | User project directory | Keep inputs, `.asc/tasks/<id>/`, and deliverables with the project |
| Private runtime env, host registry, pending proposals & receipts | Cell `.local/` (gitignored) | Rebuild runtime and re-bind host stubs on the new machine; check pending proposals before migrating |
| Patrol targets & latest digest | Hub `registry.json` & `.local/digest.json` | Register cell paths on the new machine and run `heartbeat.mjs run` |

## Task Execution & Knowledge Feedback Loop

```mermaid
flowchart TD
    A["Load domain guide, ASC-RUN & matching OKF"] --> B["Preflight & prepare tools"]
    B -->|Ready| C["plan + run, or read project task & resume"]
    B -->|Missing / incompatible| D["Report exact binary & path overrides"]
    D --> B
    C -->|Interrupted or paused at step| E["Persist project record, stage output & SHA-256"]
    E --> C
    C --> F["Run domain verify"]
    F -->|Failed| C
    F -->|Passed| G["Review evidence & existing OKF before replying"]
    G -->|Verified & reusable| H["Commit topic, index & manifest via learn"]
    G -->|Already known or one-off| I["Explain in project & deliver"]
    H -->|Committed or failure receipt kept| I
```

- Standard tasks record `suite`, `revision`, `rules`, `runtime`, input path/hash, and goal before running. Checkpoints advance only after atomic stage writes succeed. Resuming re-verifies suite identity, code revision, runtime digest, inputs, and stage outputs; if only rules changed, the task reads its pinned historical rule commit. See [task engine](../cell/lib/task.mjs).
- Production delivery invokes the adapter's `verify`; cold-boot, patrol, and rule-gate checks run `test`. Both hooks validate real domain behavior. See [domain authoring contract](../creator/AUTHORING.md).
- After delivery verification passes, the assistant checks OKF for deduplication and scope. `learn` commits the knowledge topic to Git; behavioral changes ship separately via test-gated rule proposals. See [runtime instructions](../cell/ASC-RUN.md) · [knowledge writer](../cell/lib/knowledge.mjs) · [rule transactions](../cell/lib/rules.mjs).

## Runtime & Maintenance Entrypoints

| Command | Output / Effect | Typical Use |
| --- | --- | --- |
| `bind --host` | Writes thin stub to host skills dir & updates local registry | First-time harness onboarding |
| `audit` | Checks installed env, registered stubs, and domain acceptance | Non-mutating health inspection |
| `pulse` | Rebuilds broken env, repairs registered stubs, runs tests & drains rule queue | Single-cell maintenance & hub patrol |
| `rebuild --ref <commit>` | Rebuilds private runtime from a historical Git commit's lockfile | Re-verifying a past dependency baseline |
| `contract` / `resolve` | Emits `< 500B` contract card or resolves an allowlisted provider port | Low-context cross-cell composition & portable resolution ([resolver](../cell/lib/resolve.mjs)) |
| `heartbeat.mjs run` / `graph` | Aggregates `pulse` results & validates workspace contract DAG (cycle-free, triangle-free, dev firewall) | Full patrol & blast-radius inspection ([topology gate](../cell/lib/topology.mjs)) |

The Windows launcher (`asc.ps1`) locates a qualified local Node.js 24+ and Git executable and propagates `ASC_GIT` into child processes. Pure standard-library cells, npm-locked cells, and custom Python venv installers share one uniform environment interface. See [Windows Quickstart](WINDOWS.en.md) · [environment manager](../cell/lib/env.mjs) · [hub usage](../hub/README.md).
