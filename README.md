# Rook

**Bring your own agent into every environment.**

Rook makes the agent you already use (Claude Code, Codex, Pi, or whatever you prefer) aware of where you are and capable of what you're doing there. Open a website or switch to a Mac app, and your agent can see it, use what it offers, and work on it alongside you.

## B.Y.O.A. (Bring Your Own Agent)

Today every product ships its own assistant. You didn't choose it, you can't see its tools or instructions, it knows nothing about the rest of your work, and helping it means pasting your context into someone else's chat box.

B.Y.O.A. inverts that. The agent with your notes, your email and your project context comes with you, and each environment lets it in on your terms:

- **Your agent, your context.** Your personal AI assistant already knows your personal wiki of notes, is connected to your projects, and has the context of the project you're working on right now. An agent embedded in a web page has none of that. With B.Y.O.A., that context stays with the agent you brought, and the environment never writes messages into it (a third party writing "user" messages is a prompt injection waiting to happen). Your agent reaches in through narrow, structured, tool-shaped requests, so the third party sees only what crosses those requests.
- **Aimed at what you're looking at.** The agent can ask about, and act on, the page or app on your screen right now, not a canned, static integration.

## Participatory user experience

Working with an agent should feel like pair programming, not tossing a task over a wall. Rook is built for a **participatory user experience**: you can see what the agent is doing and what it knows, you can show it what to do on the same surface you're both looking at, and the agent stays aware of what you're doing. You and your agent work *together*, with visibility in both directions.

## Environments

An **environment** is any surface you're actually working in. Rook focuses on **websites** and **native Mac applications** today. The idea is broader: mobile applications, physical locations and real-life events are environments too. Environments nest (a site, a project inside it, a document inside that), and each is named by what it is, such as `web:example.com/docs` or `mac:com.apple.finder`.

Two ideas make an environment useful to an agent:

- **Environment-aware.** An agent can go to any environment, understand its state, and be aware as it changes. Today Rook tells your agent which environments you've recently been in and what's attached to each. Live state-change updates are the next piece.
- **Environment-capable.** An agent can step into any environment and instantly gain the capabilities associated with it, so it can help you navigate it. Today that means a site's published agent skills and `llms.txt`, the WebMCP tools a page exposes, a Mac app's own guidance and scripting dictionaries, and your own reminders attached to the place.

## How it works

Three pieces, all local to your machine:

1. **Observers** notice where you are: a Chrome extension for websites and a Mac helper for native apps. They report the environment and look for capabilities.
2. **The Rook server** keeps what the observers find and makes it available to agents.
3. **An agent plugin** tells your agent that Rook exists: go ask which environments I'm in and what they can do.

That's all there is. In [this short demo](https://www.youtube.com/shorts/tzJv7qJYC_4), an agent the user already works with makes a pizza on a page the user has open, using the tools that page publishes through WebMCP. The talk behind the idea is [B.Y.O.A. – Bring Your Own Agent](https://www.youtube.com/watch?v=4ISj9sxKDAQ).

## Where it's going

In the future your agent will be a personal AI assistant that's ever present with you: in every website, every application, every place. Rook is about making that as useful as it can be, by giving that one agent your knowledge and your context, and the capabilities of whatever you are standing in front of.

## Setup

Point your agent at [`docs/rook-setup.md`](docs/rook-setup.md). It's written for an agent: it explains the pieces, asks you the few decisions that matter, installs what you choose, and walks you through a demo to prove it works.

> Read `docs/rook-setup.md` in this repository and set up Rook for me.

## Learn more

[Product](PRODUCT/README.md) · [Architecture](ARCHITECTURE/README.md) · [Scripts](scripts/README.md)

## License

Rook is source available. The [Community License](LICENSE) permits personal
and internal business use, paid consulting and commercial integrations with
a user's separately installed copy. Bundling Rook or hosting it for others
requires a [separate commercial agreement](COMMERCIAL.md).
