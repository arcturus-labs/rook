# Product

Much of the work we do here will be patterned after the learnings from an earlier project /Users/johnberryman/projects/github/arcturus-labs/old-rook/. The distinction is that in the earlier project I built a full agent harness with a user interface. We decided that that was not business viable because everyone will want to use Codex or Claude Cowork and it would be difficult to compete. In this new attempt we are taking much of the same functionality but building it so that it serves as a plug-in for other agent harnesses.

See [overview](overview.md) for what Rook is. See the [setup guide](../docs/rook-setup.md) for how a person gets Rook running. See [vocabulary](vocabulary.md) for the shared terms used here and throughout `ARCHITECTURE/`. See [environments](environments.md) for the environment concept, hierarchy, attachments, agent access, and lifecycle.

## Core Components

- Environment service — maintains active environments reported by observers, combines incoming and saved artifacts, and makes permitted capabilities available to agents.
- External observers — connects actual user environments to the service (e.g. Mac accessibility daemon, Chrome extension, participating environments reporting their own state).
- Agent plugins — provide instructions for using Rook in Claude Code, Claude Cowork, Codex, and other agents, starting with the environment service's list environments endpoint; future hooks will present environment updates as user-message-like context.
- Artifact service — stores each environment's artifacts: capabilities, reminders, and metadata. Tracks versions of public capabilities and the user's approval decisions.
- Rook client — read-only browser views of active environments and their artifacts. Future access approval/rejection will fit around the existing app/agent experience.

## How observation works

Observers watch the contexts a user actually works in or interacts with and report which environments are present. Environments include applications and websites, and can also be physical locations, events, or objects such as a consumer EEG headset, 3D printer, or espresso machine. An object can expose its own state, instructions, and capabilities. Chrome and Mac observers are implemented; physical-object, location, and event observation remain future directions. The same model applies to every observer, whatever the platform.

- **Identity is independent of the observer.** An environment is named by what it is, not by what noticed it. Two observers seeing the same thing report the same identity and the same metadata.
- **Environments are hierarchical.** A web address, a project inside a workspace, and a document inside that project are distinct environments, and artifacts can hang off any level independently. The surface the user is on always becomes an environment, even when nothing is attached to it and whatever kind of document it is. Ancestor levels become environments only when they carry artifacts of their own.
- **Observers discover, they do not decide.** An observer looks for published artifacts at each level and reports what it finds. Deciding what the combination means, what to retain, and what an agent may use belongs to the environment and artifact services.
- **Presence is a recent-activity window, not stored state.** A surface becomes active as soon as the observer reports it, and stays active while its latest activation is no older than `ENVIRONMENT_ACTIVATION_TTL_SECONDS` (30 minutes by default). Nothing expires or is collected: environments outside the window stop being listed while their saved details, files and capabilities remain, and a restart keeps whatever is still recent. Leaving a page never deactivates it directly and never ends conversational relevance — see [environments](environments.md).
- **Discovery respects the user's own access.** Observers see what the signed-in user can see, so published material behind a login is discoverable. Exclusion is governed by the host platform's own access controls rather than by a list inside the observer, so withholding a site from Rook is done the same way as withholding it from any other extension or application.
- **Reporting is best-effort.** If Rook is not running, observations are dropped rather than queued; a missing environment is better than a stale one.

## Setup guide

[`docs/rook-setup.md`](../docs/rook-setup.md) is the agent-readable setup guide that the root README points people to. An agent reads it to explain the pieces (server, observers, agent plugins), ask the person which to install and whether to start them at login, install what they choose, walk them through the Chrome extension, and prove it works with the Pizza Maker demo.

It is part of the product: how someone gets Rook working is behavior, so the guide must stay accurate as the repo changes. Update it in the same change whenever a change affects:

- starting, stopping or defaults of the service or helpers (`scripts/`, port, home, activity window), or a database reset/upgrade a person must act on;
- the Mac helper's build, launch, start-at-login or permissions;
- the Chrome extension's build, loading, options, permissions or required browser flags;
- any agent plugin's install steps, or which agents have a plugin;
- what observers see or report, since the guide tells the person this before they consent;
- the demo page or its expected result.

Check a change by following the guide's steps, not by reading it.
