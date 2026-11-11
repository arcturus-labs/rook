# Overview

Rook comprises extensions that make the harness environment-aware and environment-capable. The server talks to observers — a Chrome extension, a background Mac app — and researches capabilities: agent skills, MCP servers, llms.txt. Reminders are attached text files, to-dos, memories, anything attached to an environment. Environment-capable means the agent gains the capabilities of the environment; environment-aware means it knows when the user enters an environment, with state-change awareness coming soon.

## Environments

An environment is a context the user is actually working in or interacting with: a web application (website or page), native application, mobile application, physical location, real-life event, or physical object such as a consumer EEG headset, 3D printer, or espresso machine. An object can provide its own state, instructions, and capabilities, not just an app for controlling it. Physical objects, locations, and events are future directions, not implemented observers. See [environments](environments.md) for identity, hierarchy, attachments, agent access, and lifecycle.

## Observers

Observers discover environments and their artifacts and report them to Rook: the Chrome extension observes focused web pages; the background Mac app observes native applications. Observers discover; they do not decide what the findings mean. Reporting is best-effort: if Rook is not running, observations are dropped rather than queued.

## Capabilities

A capability is an artifact an agent can put to work. Agent skills, `llms.txt` files and raw WebMCP bundles with generated skills are implemented, including agent skills a website publishes at `/.well-known/agent-skills/` (a single file or a `.tar.gz`/`.zip` archive, text files only) and verifies with a digest. Chrome discovers and invokes native WebMCP tools, and can inject store-held WebMCP packages into matching pages (see [environments](environments.md#artifact-stores-and-injectable-webmcp)). MCP servers, A2A agent cards, and other agent types are future examples, not current behavior. Capabilities are researched per environment and materialized as agent-readable files. A verified digest means the published bytes are intact; it is not approval of what they say.

## Reminders

Reminders are notes carried along with an environment: to-dos, memories, standing instructions, anything attached as a text file. They persist with the saved environment and remain recoverable long after it was last active.

See [vocabulary](vocabulary.md) for the shared terms used here and throughout `ARCHITECTURE/`.
