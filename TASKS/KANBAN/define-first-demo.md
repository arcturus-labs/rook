# Define first demo

Status: Needs discussion — first planning priority; no demo selected or implementation authorized yet.

## Goal

Choose a useful, impactful first demonstration of an existing agent equipped with Rook. Define the smallest end-to-end product slice needed to make it real, drawing only the necessary pieces from the component placeholders below. Do not build the whole platform before demonstrating value.

## Discussion scope

- Choose one recognizable user problem, environment, and agent host.
- Describe the short before/after demo: what the user does, what the agent learns or can do, and the observable useful result.
- Address cold start: explain how this helps now, without requiring an ecosystem of environments already publishing agent capabilities.
- Identify the minimum implementation slice across each component, explicitly deferring anything unnecessary. Component boundaries are not a requirement to build five complete systems or force every feature into the demo.
- Set basic privacy, authorization, and user-feedback boundaries, including any logged-in access or actions.
- Agree how to exercise the actual running workflow and verify its result; identify access/tooling requirements before implementation.
- Turn the agreed slice into bounded implementation work and a short demo-clip outline.

## Component placeholders

- [Environment service](environment-service.md)
- [Outside observers and integrations](outside-observers-and-integrations.md)
- [Connection to the existing agent](agent-connection.md)
- [Personal repository of capabilities and memories](personal-capabilities-and-memories.md)
- [User-facing feedback and review](user-feedback-and-review.md)

These are contributing work areas, **not prerequisites that must be completed first**. This task defines the demo and the minimal implementation work needed; implementation follows agreement and planning.

## Candidates, not decisions

The conversation raised a browser reading/context companion, game copilot, and tourism assistance. Generic browser context and interaction may address cold start. No candidate, browser extension, memory feature, or particular host is selected by this card.

## Completion criteria

- User agrees the demo's problem, workflow, and observable payoff.
- Minimum component slices and explicit exclusions are recorded.
- Implementation follow-ups, actual-product validation expectations, and a short clip outline are defined.

## Background

[Prior inversion brainstorm in old-rook](../../../old-rook/TASKS/WIP/2026-09-29-invert-rook/brainstorm.md) contains the conversation and component discussion. This reference assumes the two repositories remain sibling checkouts.
