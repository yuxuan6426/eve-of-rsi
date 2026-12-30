# MATLAB PRL Scientific Figure Kit · English Manual Index (ASC v1.1)

This directory is the single authoritative English reference tree for `matlab-prl-figure-kit`. Global `SKILL.md` files mounted across Harnesses (Antigravity / Codex / Claude Code) act strictly as thin forwarding stubs.

Activate `no-negative-echo` alongside this suite and read the relevant chapter for your task:

| Scenario | Reference | Tool / Script |
| --- | --- | --- |
| Palette, font, frame, and zero-overlap contract | [PRL Style Contract & Gates](positioning.md) | `node scripts/audit-matlab-prl.mjs <file.m>` |
| End-to-end figure authoring, WebP packing, and verification | [Authoring & Verification Workflow](workflow.md) | `matlab/prl_fig_kit.m` · `python/pack_animation.py` |
| Code recipes and MATLAB R2021b pitfall checklist | [MATLAB Templates & Pitfalls](templates.md) | `matlab/prl_demo.m` |
| Cross-session milestone ledger and rollback | [Growth Ledger Contract](growth.md) | `npm run growth -- add\|list\|merge\|revert` |
| Link self-healing, Auto-Dream, and health checks | [Suite Pulse & Auto-Dream Contract](pulse.md) | `npm run pulse` |
