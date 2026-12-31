# ShengSheng · Eve of RSI — ASC 2.0 Formal Specification

> [简体中文](SPEC.md) · **English** · **Protocol Family**: `ASC 2.0` · **Current Release**: `v2.2.1` (strictly aligned with `package.json` and Git tag `v2.2.1`, including v2.1 shell hooks/`ensure`/`compact` and v2.2 versioned contract ports, allowlisted `resolve`, and anti-triangle workspace DAG gates)

**ShengSheng · Eve of RSI** defines **ASC 2.0 (Autonomous Self-Growing Skill Cell)** as its core capability unit: a standalone, deployable, project-invocable skill suite that accumulates verified knowledge and evolves safely behind automated verification gates. This specification defines observable behavior; directory layouts, processes, and file formats describe this repository's reference implementation.

## 1. Ownership & Invocation

| Entity | Persistent Contents | External Responsibility |
| --- | --- | --- |
| Template Repo | Specification, core templates, generators, acceptance examples | Derive standalone `skills-creat` creator cells and heartbeat hubs |
| `skills-creat` | Packaging CLI, kernel template copy, example domain, own OKF | Pack standalone Git skill cells from explicit domain manifests |
| Each Skill Cell | Domain code, guides, dependency locks, OKF, gated rules & Git history | Execute domain work, verify lessons, self-heal its own runtime |
| Master Hub | Registry, patrol schedule, workspace policies | Invoke each registered cell's maintenance entry and aggregate status |
| User Project | Requirements, progress, inputs, stage checkpoints, deliverables & commits | Trigger skills, verify tasks, resume cleanly across sessions/harnesses |

Each independent workspace, capability, and skill cell maintains its own Git root and write boundary. Host harnesses discover only an ultra-thin `SKILL.md` stub in their native skills directory—stating only the capability name, trigger description, and pointer path—while detailed instructions load strictly on demand from the cell. Harnesses compose capabilities per task, handing off across cells via project files, revisions, and content hashes. Cells may declare versioned public contracts (`exports` for artifact protocols or public CLI ports) and allowlisted dependencies (`consumes` with fallback behavior) in `domain/skill.json`; cross-cell collaboration strictly goes through public contracts or `asc.mjs contract` / `asc.mjs resolve` ([capability resolver](cell/lib/resolve.mjs)), forbidding cross-cell relative path escapes, hardcoded machine workspace paths, internal file piercing, cycles, and transitive triangles (`C → A → B` while `C → B`). See [topology & contract gates](cell/lib/topology.mjs).

Git author and committer follow the local environment identity. Commits authored by agents MUST append explicit `Agent-Harness` and `Agent-Model` full-name trailers. Task commits belong to user projects; maintenance commits belong to their respective cell or hub repositories.

## 2. Standalone Packaging

The template derives standalone repositories using the explicit [packaging manifest](cell/lib/pack.mjs). `skills-creat` takes a [domain package](creator/AUTHORING.md), assembles it in a sibling staging folder, initializes Git, creates the initial commit, runs self-repair and domain acceptance checks, and atomically moves the verified repository to the destination path. Existing targets, escaping paths, missing manifest entries, or failed acceptance checks fail fast without publishing. After deployment, both the template and creator cell may be removed; each cell's Git source is sufficient to redeploy cleanly on any machine meeting host prerequisites.

| Path | Contents |
| --- | --- |
| `SKILL.md`, `GUIDE.md`, `ASC-RUN.md` | In-repo thin entry, general invocation guide, and reflection contract |
| `domain/` | Domain manifest, adapter, verification tests, guides, tools & env declarations |
| `domain/okf/` | Cell-owned short knowledge topics and `index.md` |
| `asc.mjs`, `asc.ps1`, `lib/`, `repair/SKILL.md` | CLI, Windows launcher, kernel libraries, and embedded maintenance skill |
| `rules.json` | Committed rule events and verification provenance |
| `.local/` | Local host registry, private runtime env, pending candidates, write intent & receipts (gitignored) |

Generated cells commit `domain/` files byte-for-byte into Git, preserving line endings and existing checksums so independent clones can verify migration fidelity hash-for-hash.

Host stubs follow the [Agent Skills](https://agentskills.io/specification) name/description convention. `bind --host` accepts a host skills parent directory and writes a thin stub pointing to the deployed cell path. First-time collisions with existing files are rejected. If a registered stub goes missing or drifts while still carrying this cell's ownership tag, `pulse` repairs it in place. On machine migration, rebuild from Git and re-bind host paths.

## 3. Tasks & Cross-Process Resume

Before invoking domain tools, create a unique project task record via `plan`. The generic reference adapter handles single-file input/output pipelines passing reusable step artifacts as byte streams; complex pipelines may use project manifests, file sets, and domain-specific CLIs while preserving the semantics below:

1. Record task ID, goal, cell name, code revision, rule commit, runtime fingerprint, project-relative paths, and input SHA-256 at start.
2. Before each step, record `running` and `next`. Write completed stage outputs back to the project with SHA-256 and next step using atomic same-directory temp-file rename. Clean temporary workspace copies on completion; orphaned scratch files from hard crashes are swept on the next run or maintenance pass.
3. On session switch or resume, read the project task record first, then invoke the cell's `resume` command. Re-verify input hashes, stage artifacts, and versions. If only rules evolved, run against the task's pinned historical rule commit while new tasks use the live head. If code or runtime diverged, rebuild from recorded refs or start a new task. Delivered tasks may be re-verified idempotently.
4. After domain `verify` passes, write the final deliverable exclusively (allowing retries only if an existing file matches the exact SHA-256). Mark status `delivered` with path and SHA-256. The user project owns all stage checkpoints and deliverables.

Interruptible steps must be safe to re-run; external side effects rely on target idempotency in the domain adapter. The reference implementation uses process-scoped SQLite write locks per cell and per project task (auto-released by the OS on process exit), allowing independent cells to run concurrently.

## 4. Knowledge (OKF), Gated Rules & Retraction

Cell knowledge follows [OKF 0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md) with JSON-parseable YAML mapping frontmatter (`okf_version` on index, `type` on topics). Internal links stay strictly within the knowledge pack; similar issues are verified and maintained independently per cell.

Hosts load [ASC runtime instructions](cell/ASC-RUN.md) through the cell guide. After domain acceptance passes and before first user reply, the assistant reviews existing OKF topics to check whether a verified, reusable method emerged and records either the committed note or failure receipt.

`learn` accepts reusable reproduction conditions, method, verification evidence, topic ID, and real actor attribution, committing the topic, index, and domain manifest inside the cell. OKF topics inform reading and reuse only; changing deterministic runtime behavior requires a separate schema-valid rule proposal containing a unique event ID, OKF source, base commit, actor attribution, operation, and payload. `apply` processes immediately; `queue` defers to `pulse`.

**Rule promotion strictly follows: verify candidate set → commit → atomically activate.**

- Under the cell write lock, reload live state and verify base ancestry, clean Git worktree, tracked OKF source, and digests. Identical event ID + payload retries idempotently; conflicting payloads are rejected.
- Overlay the proposal onto active rules and execute the full domain acceptance test suite, recording parent commit, base, digest, runtime fingerprint, passed tests, and timestamp. Concurrent proposals serialize under the write lock so the second validates against the combined state.
- Write a publish intent, stage strictly `rules.json`, commit, re-read from Git to confirm byte equality, and update `refs/asc/live` with compare-and-swap (`git update-ref`). Daily runs read from `refs/asc/live`; full history remains inspectable via `git log -- rules.json`.
- Failed acceptance or commit failures keep the previous live ref intact. Crashes before commit roll back uncommitted ledger writes; crashes after commit reconcile parent + verified content before finishing activation. Unexplained manual edits preserve the working state and report a conflict. Fresh clones resolve live state from the latest commit touching `rules.json`.
- Retraction submits a new event targeting an earlier rule ID, re-verifies the remaining active set, commits, and activates atomically—preserving full history and keeping subsequent valid rules intact.

## 5. Environments, Maintenance & Rollback

The host provides Git, Node.js 24+, and any domain-declared bootstrap toolchain. The Windows launcher selects a qualified local Node.js and Git binary (with explicit override via `ASC_NODE` / `ASC_GIT`) and diagnoses missing prerequisites before domain installs. Cells version their runtime requirements, registries, and dependency locks inside Git. Pure standard-library cells, npm-locked installs, and custom installers (e.g., private Python venvs) share one environment interface: build into a fresh directory from the target Git commit and pass real tests before switching over.

`pulse` checks runtime digests, rebuilds broken environments as needed, cleans stale temp directories, verifies/repairs registered host stubs, runs domain checks, drains queued rule proposals, and refreshes `.local/ready.stamp.json`. `ensure` provides a sub-10ms lazy pre-invocation gate ([cell/lib/ensure.mjs](cell/lib/ensure.mjs)): if `HEAD`, runtime state, bound stubs, and inbox are all clean within 24 hours it returns immediately, otherwise it auto-invokes `pulse` to self-heal.

`compact` bounds per-cell Git commit growth ([cell/lib/compact.mjs](cell/lib/compact.mjs)): once commit count reaches a threshold (default 24, or `--force true`), it losslessly archives all commit metadata and file changes into tracked `history/epoch-NNN.jsonl`, `history/index.json`, and `history/INDEX.md` (with SHA-256), rebuilds the branch as a single root commit, atomically advances `refs/asc/live`, and re-runs domain acceptance—rolling back cleanly to a backup ref on any failure.

The master `heartbeat` invokes the exact same `pulse` entry across registered cells, isolating single-cell failures, validating the workspace contract DAG (cycle-free, triangle-free, `consumes ↔ exports` port matching, and production-vs-dev isolation firewall), and returning an aggregated exit code; `heartbeat.mjs graph` renders the full contract DAG and blast radius. In addition to on-demand `heartbeat run` / `tick`, host harnesses can mount the event-driven shell-layer lifecycle hook ([hub/asc-hook.mjs](hub/asc-hook.mjs)) instead of OS scheduled tasks: `SessionStart` silently heals missing/drifted owner-marked stubs and reports inbox/compaction/isolation/topology issues with zero subprocesses; `PostToolUse` passively tracks touched production suites and tool errors; `Stop` wakes reflection at most once per turn only when an errored suite has not yet recorded an OKF lesson or queued rule. See [hub/README.md](hub/README.md).

## 6. Verification & Evolution

Behavioral guarantees are anchored by the automated suite documented in [docs/VERIFICATION.md](docs/VERIFICATION.md). Interface changes must re-verify newly packed cells, Git-rebuilt cold clones, and existing project task checkpoints. When migrating legacy skills, identify existing data ownership first and validate semantics cell-by-cell before switching host bindings. Long-term maintenance prioritizes keeping host stubs tiny while storing rich guides, templates, and checklists strictly on demand inside cells.
