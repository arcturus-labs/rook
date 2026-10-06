# Product

Much of the work we do here will be patterned after the learnings from an earlier project /Users/johnberryman/projects/github/arcturus-labs/old-rook/. The distinction is that in the earlier project I built a full agent harness with a user interface. We decided that that was not business viable because everyone will want to use Codex or Claude Cowork and it would be difficult to compete. In this new attempt we are taking much of the same functionality but building it so that it serves as a plug-in for other agent harnesses.

## Core Components

- Environment service — maintains active environments reported by observers, combines incoming and saved capabilities and reminders, and makes permitted capabilities available to agents.
- External observers — connects actual user environments to the service (e.g. Mac accessibility daemon, Chrome extension, participating environments reporting their own state).
- Agent plugins — provide instructions for using Rook in Claude Code, Claude Cowork, Codex, and other agents, starting with the environment service's list environments endpoint; future hooks will present environment updates as user-message-like context.
- Repository service — stores capabilities, reminders/memories, and metadata by environment; tracks external capability versions and approval decisions.
- Rook client — read-only browser views of active environments, capabilities, reminders, and metadata. Future access approval/rejection will fit around the existing app/agent experience.
