# October 14 audit — execution

- [ ] Verify assigned worktree/branch and read AGENTS.md, scope, and audit guidance.
- [ ] Audit PRODUCT and ARCHITECTURE against current implementation; cite concrete evidence.
- [ ] Inspect task/artifact hygiene and worktree/branch/process registry without deleting or stopping unrelated resources.
- [ ] Run relevant documented validation on Node >=24 with isolated temporary homes/nonproduction ports; record actual results and coverage gaps. Never inspect full process environments or expose secrets.
- [ ] Write findings.md with prioritized findings, follow-up proposals, validation, and limitations; update this checklist and commit only audit artifacts.
- [ ] Return commit SHA, findings path, concise summary, and any owned resource cleanup confirmation. Do not merge or remove your own checkout; parent owns final integration and worktree/branch cleanup.
