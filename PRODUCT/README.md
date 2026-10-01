# Product

Much of the work we do here will be patterned after the learnings from an earlier project /Users/johnberryman/projects/github/arcturus-labs/old-rook/. The distinction is that in the earlier project I built a full agent harness with a user interface. We decided that that was not business viable because everyone will want to use Codex or Claude Cowork and it would be difficult to compete. In this new attempt we are taking much of the same functionality but building it so that it serves as a plug-in for other agent harnesses.

## Core Components

- Environment service — maintains a common picture of the user's environments, discovers available capabilities, and coordinates notifying the user and accepting/rejecting those capabilities.
- Outside observers and environment integrations — connects actual user environments to the service (e.g. Mac accessibility daemon, Chrome extension, participating environments reporting their own state).
- Connection to the existing agent — lets the user's chosen agent harness discover current environments, inspect capabilities, and perform permitted actions, starting with an MCP-facing connection.
- Personal repository of capabilities and memories — stores user-attached skills, instructions, and memories per environment, plus approved external capabilities with version tracking and revalidation.
- User-facing feedback and review — shows what Rook sees and does, lets the user inspect capability contents and accept/reject access without intruding on their existing app/agent experience.
