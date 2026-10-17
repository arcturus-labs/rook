# Backlog — general

Quick capture, not the official task system. Drop rough ideas here without interrupting work to create a fully specified official task. The orchestrator reviews this directory and can help promote selected items into official tasks. When an item is promoted, delete it from this file once it is safely captured by the official task.

- Create README for this repo.
- Rename the `capabilities` directory to `artifacts` and put every agent-readable file in it, including reminder files, so there is one agent-readable root instead of two.
- In this artifact directory, I want to make a subdirectory for skills. Because right now it's in the same directory as lms.txt. We'll need to separate out skills and reminders, and the various types of assets that we can have.```
- Flesh out basic architecture (create directory structure and add basic details to the architecture directory files, including links to the implementation directories).
- Add the ability to take state updates in the agent.
- Add hooks that inject information into user messages.
- Consider sticking all the code in a `src` dir.
- Figure out how to use headless mac VM or something to take photos so that the agent isn't always interrupting me - search online rather than reinventing
- Figure out a better template for converting MCP servers (including WebMCP) into skills
- Add QA skill that sends QA to other machine or to GitHub action (probably needs lots of secrets)