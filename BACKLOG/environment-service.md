# Backlog — environment service

Quick capture, not the official task system. Deferred ideas and requirements for the environment service; see [environment-service-1](../TASKS/KANBAN/environment-service-1.md) and [Environment service](../ARCHITECTURE/environment-service.md). When an item is promoted, delete it from this file once it is safely captured by the official task.

- If the exact same page is open twice, then how do we make WebMCP work correctly? right now it's just updating the first tab; I don't think it would be possible to make it update all tabs the same b/c some of the changes aren't idempotent. Should it just warn the user? Should it require only one identical page to be open? Should it at least only update the most recent page?
- Improve the list endpoint - make it more like search and also work with environments that are not active.
- Environment display names: every environment ID needs one; source undecided. Working assumption: observer-supplied `display_name` on activate (page title for web, app name for Mac), server fallback to environment ID. Decide update semantics on reactivation and whether deactivate clears it. Coordinate with the client's list/detail presentation.
- Saved capabilities/reminders/metadata integration, delivered with [artifact-service-1](../TASKS/KANBAN/artifact-service-1.md).
- Retention or pruning of environments with no artifacts, deferred deliberately: every visited surface is now a durable row, including artifact-less ones such as individual URLs. Revisit only if row growth becomes a real problem, together with collapsing `web:<URL>` identities to origins.
- Multiple observer sources.
- Additional capability types, including MCP server details and WebMCP: the emerging standard letting websites declare agent-callable skills/tools directly on the page. Evaluate representing WebMCP-exposed tools as a capability type alongside skills/llms.txt, and how the observer discovers and reports them.
- State changes, search, and hook-facing updates.
- Hierarchical environment composition: when a deep identity activates, query saved artifacts for each ancestor level and update active state accordingly. Observers report levels they find artifacts on; composing across levels belongs here. Coordinate with the artifact service.
- Capability/reminder file-edit handling, possibly file watchers; no edit/write API endpoint.
- Revisit per-agent/session capability views if needed; iteration 1 uses shared directories.
- Per-capability get endpoint (from rook-client-1 planning): `GET /rook/environments/capability?environment_id=...&type=...&name=...` returning one artifact + path. Iteration 1 uses the full detail response; revisit size/need later.

## Environment offers

- Present observer-supplied capabilities and reminders as an **environment offer**, not automatic acceptance.
- User accepts or rejects use temporarily or permanently; temporary lifetime to define during that iteration.
- Persist decisions through the persistence layer into the database; coordinate with [artifact-service.md](artifact-service.md).
- Hash the complete contents of each capability, including all files in a skill. Re-offer only changed items when new content arrives; unchanged approvals remain applicable. Define reminder identity/version handling alongside offers.
- Coordinate approval visibility with [rook-client.md](rook-client.md).

Prior art: `/Users/johnberryman/projects/github/arcturus-labs/old-rook/ARCHITECTURE/server.md`, "Environment offer and approval"; `server/src/runtime/services/AgentRuntimeManager.ts`, `resolveEnvironmentOffer`. Old Rook offers bundles; the new requirement is finer-grained changed-capability approval, not blind reuse of bundle semantics.

## whatevs

- --fail-with-body is used in the manifested webmcp agent skills but i think it's actually important to use that flag because otherwise the cURL might fail silently - figure out if this is true - if so then add a comment to this effect. If false then simplify the example curls in the generated SKILLS.md
- When an agent contains no capabilities or refences make sure to indicate that so that it's represented well and the agent knows it doesn't need to look for anything in particular