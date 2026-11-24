# Backlog — general

Quick capture, not the official task system. Drop rough ideas here without interrupting work to create a fully specified official task. The orchestrator reviews this directory and can help promote selected items into official tasks. When an item is promoted, delete it from this file once it is safely captured by the official task.

- WebMCP has output schema now - make sure to include this in rendered SKILL describing the WebMCP tools.
- Right now, Rook connects a user to website capabilities, and it also can now inject capabilities into websites. Make it so that we can use one or the other or both. So that users that already have an Agentic skill look up. Can just use Rook to inject capabilities.
- Add a prominent disclaimer to README about how dangerous Rook can be (can call MCP tools on user's behalf, will soon be able to let webpages to directly update it with state - which could constitute prompt injection))
- Figure out what to do for https://www.youtube.com/watch?v=l53tVaOa0RI the full environment is sorta captured in the URL params and the agent doesn't know this. This means that the tool calls need to specify URL parameters sometimes. It also means that we need to inject more information whenever we register environments such as the parameters and the name of the page.
- Rename the `capabilities` directory to `artifacts` and put every agent-readable file in it, including reminder files, so there is one agent-readable root instead of two.
- In this artifact directory, I want to make a subdirectory for skills. Because right now it's in the same directory as lms.txt. We'll need to separate out skills and reminders, and the various types of assets that we can have.```
- Flesh out basic architecture (create directory structure and add basic details to the architecture directory files, including links to the implementation directories).
- Add the ability to take state updates in the agent.
- Consider sticking all the code in a `src` dir.
- Figure out how to use headless mac VM or something to take photos so that the agent isn't always interrupting me - search online rather than reinventing
- Figure out a better template for converting MCP servers (including WebMCP) into skills
- Add QA skill that sends QA to other machine or to GitHub action (probably needs lots of secrets)
- WebMCP depends upon tools being dynamically registered (and deregistered?) and the capabilities associated with a site need to account for this
  - Read this https://github.com/webmachinelearning/webmcp
  - Is there a hook or something to notify us when a change has happened?
  - How do we dynamically modify that skill. The rest of the service assumes capabilities are not dynamic
- See if https://ai-catalog.io/#get-started this is another good standard to investigate for agent resource discovery ARD.
- Add indicator on the chrome plugin describing how many recent environments have capabilities attached
- WebMCP has annotations that describe how dangerous a tool is to run (`readonly`, `consequential`, etc.), the harness needs to notice these and do things like asking for user permissions.
- Investigate [Universal Commerce Protocol (UCP)](https://ucp.dev/) and [Agentic Commerce Protocol (ACP)](https://www.agenticcommerce.dev/) as other technologies for Rook to explore: how agents discover commerce capabilities and use product discovery and purchase flows. Reference: [Cloudflare agent readiness](https://blog.cloudflare.com/agent-readiness/).
