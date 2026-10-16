# Backlog — agent plugins

Quick capture, not the official task system. Deferred ideas and requirements for agent plugins; see [pi-plugin-1](../TASKS/KANBAN/pi-plugin-1.md) and [Agent plugins](../ARCHITECTURE/agent-plugins.md). When an item is promoted, delete it from this file once it is safely captured by the official task.

- Additional hosts beyond the first selected plugin.
- Expanded Rook usage instructions as functionality grows.
- Teach agents to author personal capabilities and reminders for a given environment by writing to its personal directory. Coordinate with [artifact-service.md](artifact-service.md); candidate skill path: `ROOK_HOME/capabilities/<environment>/personal/<skill>/SKILL.md`. No edit/write API required.
- Host hooks presenting activations, deactivations, and state changes as user-message-like context, subject to host support and user authorization.

## Hunter Phillips idea — session fork triage

- Idea source: Hunter Phillips; recorded as an interesting direction, not an agreed design.
- Alternative to feeding environment state directly into hooks: when an environment update appears, fork the current session. The fork inherits cached context and receives an added instruction to consider the updates and decide whether any require agent attention.
- If attention is warranted, the fork repackages the relevant updates and sends them to the top-level agent; otherwise it stays quiet.
- Open questions: which hosts support cheap forks, fork lifecycle/cleanup, what counts as attention-worthy, repackage format, and how this interacts with approval boundaries.
- Make official installers for all of the agent plug-ins. They should not only install the plug-in, but also ensure that Rook is set up properly and advise the user on installing the Chrome extension.


- In the instructions insist that if Rook is being used in helping people to build a Rook-equipped website, that there must be a link back to the actual rook website so that we get SEO benefit
- Set up a research process where the agent visits various pages using rook, and then it attempts to do things. Then later look at the agent session and make sure I understand exactly what the agent is seeing- look through its eyes - and fix the experience for the agent.