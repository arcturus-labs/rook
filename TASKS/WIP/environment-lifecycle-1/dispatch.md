# Environment lifecycle — 1: dispatch

- Status: implementation running; mandatory user prompt review still pending.
- Workflow: `197d5868-30ac-4cd5-82ed-ded250f5b45b`
- Mission: `d2c0d972-ced8-4dee-9cd5-6cf32dd99802`
- Worktree: `/Users/johnberryman/projects/github/arcturus-labs/rook/.worktrees/environment-lifecycle-1`
- Branch: `environment-lifecycle-1`
- Provisioned from clean main at `7a067edfd0395027c962a31f2b8c3074a93608c5`, then fast-forwarded before launch to `d80325a` to include the user's explicit TDD correction.
- Verified branch, clean main/worktree, and both populated planning documents before launch.
- Model/context: `openai-codex/gpt-6-astra:low`, fresh for all stages.
- Sequential stages: service → observer → plugins → integration → read-only review. Exactly one writer at a time; scoped ownership and gates are in `todos.md`.
- Each behavior slice requires observed RED → minimal GREEN → refactor/regression evidence. Reviewer checks evidence, not only final passing suites.
- Writers commit in the task worktree; parent maintains main-checkout bookkeeping. No child merges, pushes, archives, resets production data, or removes the worktree.
- Next barrier: consume workflow handoffs and review findings, resolve accepted issues, then show all Rook prompt/instruction content to the user before completion/merge.
