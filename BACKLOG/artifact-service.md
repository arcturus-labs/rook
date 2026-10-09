# Backlog — artifact service

Quick capture, not the official task system. Deferred ideas and requirements for the artifact service; see [artifact-service-1](../TASKS/KANBAN/artifact-service-1.md) and [Artifact service](../ARCHITECTURE/artifact-service.md). When an item is promoted, check it off and link/reference the official task.

- [ ] Capture items excluded while scoping iteration 1: richer approval/version handling, additional capability types, and personal-artifact editing.
- [ ] Personal authoring: add capabilities and reminders to an environment through files. Candidate skill path: `ROOK_HOME/capabilities/<environment>/personal/<skill>/SKILL.md`; reminder layout to define.
- [ ] Explore file-based write-back, potentially watchers; no capability/reminder edit API selected.
- [ ] Persist temporary/permanent accept/reject decisions for [environment offers](environment-service.md#environment-offers) through the persistence layer to SQLite. Define temporary-decision expiry when scoped.
- [ ] Store content hashes for every capability type; skill hashes cover the complete skill contents. Compare incoming versions at item granularity so only changed capabilities need renewed approval.
- [ ] Coordinate reminder decisions/versioning with environment offers, and expose approval status for the Rook client.
- [ ] Retained inactive environments/history: clarify meaning and ownership before scheduling. Working direction: persist only environments with attached artifacts (see [environment-service.md](environment-service.md)); artifact-less activations are not durable records.

Saved-artifact integration into the environment service belongs to iteration 1, not an unspecified later task.
