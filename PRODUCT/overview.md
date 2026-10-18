# Overview

Rook comprises extensions that make the harness environment-aware and
environment-capable. An environment is a web application (website or page),
native application, mobile application, physical location, or real-life event,
etc. The server talks to observers — a Chrome extension, a background Mac app —
and researches capabilities: agent skills, MCP servers, llms.txt. Reminders are
attached text files, to-dos, memories, anything attached to an environment.
Environment-capable means the agent gains the capabilities of the environment;
environment-aware means it knows when the user enters an environment, with
state-change awareness coming soon.

## Environments

An environment is a surface the user is actually working in: a web application
(website or page), native application, mobile application, physical location, or
real-life event, etc. See [environments](environments.md) for identity,
hierarchy, attachments, agent access, and lifecycle.

## Observers

Observers discover environments and their artifacts and report them to Rook: the
Chrome extension observes focused web pages; the background Mac app observes
native applications. Observers discover; they do not decide what the findings
mean. Reporting is best-effort: if Rook is not running, observations are dropped
rather than queued.

## Capabilities

A capability is an artifact an agent can put to work. Agent skills, `llms.txt`
files and raw WebMCP bundles with generated skills are implemented, including
agent skills a website publishes at `/.well-known/agent-skills/` (a single file
or a `.tar.gz`/`.zip` archive, text files only) and verifies with a digest.
WebMCP browser discovery and invocation remain future work. MCP servers, A2A agent cards, and
other agent types are future examples, not current behavior. Capabilities are
researched per environment and materialized as agent-readable files. A verified
digest means the published bytes are intact; it is not approval of what they say.

## Reminders

Reminders are notes carried along with an environment: to-dos, memories, standing
instructions, anything attached as a text file. They persist with the saved
environment and remain recoverable long after it was last active.

See [vocabulary](vocabulary.md) for the shared terms used here and throughout
`ARCHITECTURE/`.
