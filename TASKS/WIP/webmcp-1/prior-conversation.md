The following is a copy paste from a chat GPT conversation where I was starting to think about this problem. Use it for context, but not as any definitive decision for anything. It's just extra brainstorming that might or might not be relevant.

---
What's the canonical authority on Webmcp?
The canonical authority for WebMCP is the W3C Web Machine Learning Community Group (WebML CG).

Here are the primary sources, in order of authority:

1. 
WebMCP Specification
 – The canonical, continuously updated technical specification. This is the authoritative reference for API behavior and semantics.

2. 
Official WebMCP GitHub repository
 – The source repository, maintained by the specification contributors. Contains the explainer, proposals, design discussions, issues, and implementation guidance.

3. 
Chrome for Developers: WebMCP
 – Google's implementation-oriented documentation, particularly useful for browser support and practical development.

Who maintains it?
The specification lists three editors:

Brandon Walderman, Microsoft

Khushal Sagar, Google

Dominic Farolino, Google

Important distinction
As of October 9, 2026, WebMCP is a W3C Community Group Draft Report, not an approved W3C Standard or a specification on the W3C Standards Track. 

Web Machine Learning
+1

WebMCP is also distinct from the original Model Context Protocol (MCP). It borrows MCP's tool concepts but defines a browser-native interface, including document.modelContext, for exposing web application functionality to AI agents.

My recommendation: Treat the WebML CG specification as the source of truth, GitHub issues as the record of evolving design decisions, and Chrome documentation as the reference for Google's implementation.

Help me understand Web McP
WebMCP explained: Giving AI agents a native interface to websites
WebMCP is a proposed browser API that allows websites to expose structured tools directly to AI agents.

The central idea is simple: instead of forcing an AI agent to figure out how to operate a website by inspecting HTML, clicking buttons, and filling out forms, the website can explicitly tell the agent what operations it supports and how to invoke them.

Think of it as turning a website into an agent-accessible application without requiring a separate MCP server.

1. The problem WebMCP solves
Imagine an AI agent trying to book a flight.

Today, an agent using browser automation might have to:

Find the flight search form.

Identify the origin, destination, and date fields.

Fill them out.

Click Search.

Interpret the resulting page.

Find the correct flight.

Navigate the booking process.

This is fragile. The agent has to reverse-engineer the UI, and small changes to the website can break the workflow.

With WebMCP, the website could expose a tool like:

{
  "name": "searchFlights",
  "description": "Search available flights",
  "inputSchema": {
    "type": "object",
    "properties": {
      "origin": { "type": "string" },
      "destination": { "type": "string" },
      "departureDate": {
        "type": "string",
        "format": "date"
      }
    },
    "required": [
      "origin",
      "destination",
      "departureDate"
    ]
  }
}

Now the agent doesn't need to discover the search form or understand its HTML structure.

It can discover the searchFlights tool, supply structured arguments, and receive a structured result.

Traditional browser automation

AI Agent
Screenshots / DOM / Clicks
Website UI
WebMCP

AI Agent
Structured WebMCP tool call
Website JavaScript / App Logic
Conceptual comparison. WebMCP provides a structured interaction path, rather than requiring the agent to infer every action from the visible UI.
The important shift is that the website author defines the actions, rather than the agent guessing how to perform them.

2. How WebMCP actually works
There are three participants:

Website: Defines tools and implements their behavior.

Browser: Mediates tool discovery, execution, and access.

AI agent: Discovers available tools, decides which to call, and supplies arguments.

The tools execute in the context of the website, so they can reuse its existing JavaScript, authentication state, and application logic.

Here's a simplified example based on the current specification:


await document.modelContext.registerTool({
  name: "search_products",
  description: "Search the product catalog",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "What to search for"
      }
    },
    required: ["query"]
  },
  annotations: {
    readOnlyHint: true
  },
  async execute({ query }) {
    const response = await fetch(
      `/api/products?q=${encodeURIComponent(query)}`
    );
    return await response.json();
  }
});

A few details are important:

The tool is registered by the website's JavaScript.

Its schema tells agents how to call it.

The execute callback can reuse existing APIs and application logic.

The website remains responsible for authorization and validation.

The browser provides the discovery and execution interface. It doesn't automatically make every website capability available to agents. 

Web Machine Learning
+1

3. WebMCP versus traditional MCP
This is probably the most important architectural distinction.

Dimension

Traditional MCP

WebMCP

Tool provider

MCP server

Web page

Where tools run

Typically backend or local process

Browser page JavaScript

Discovery

MCP client connects to server

Agent discovers tools exposed by the page

Authentication

Depends on MCP integration

Can reuse website session

UI relationship

Often independent of website UI

Shares website application context

Availability

Can work without visiting a website

Typically requires the page to be loaded

Traditional MCP makes services accessible to agents. WebMCP makes the currently loaded web application accessible to agents.

They're complementary rather than mutually exclusive.

For example, a SaaS application could expose a traditional MCP server for agents operating independently of its UI, while exposing WebMCP tools for agents helping users interact with its web application.

4. Two ways websites can expose tools
Imperative API

Register JavaScript functions with document.modelContext.registerTool().

Best for complex application logic, dynamic state, and multi-step actions.

Declarative API

Annotate HTML forms with attributes such as toolname and tooldescription.

Best for exposing existing form workflows with minimal additional code.

For example, a search form can be described as a tool:


<form
  toolname="search_products"
  tooldescription="Search the product catalog"
  action="/search"
>
  <input
    name="query"
    toolparamdescription="Product search query"
    required
  />
  <button type="submit">Search</button>
</form>

The declarative approach is especially interesting because it can make existing HTML forms agent-discoverable without building a separate tool implementation. 

GitHub

5. What WebMCP doesn't solve
WebMCP is an interface standard, not an entire agent platform.

It doesn't automatically solve:

Agent reasoning: The agent still needs to determine which tools to use and in what sequence.

Trust and safety: Websites must still enforce permissions and authorization. Tool annotations aren't a replacement for security checks.

Universal interoperability: Browsers and agent environments need to implement the API.

Off-site automation: A tool registered by a page isn't automatically available to an agent running elsewhere.

Semantic quality: Poorly described tools and ambiguous schemas can still lead to incorrect agent behavior.

And critically, WebMCP doesn't eliminate the need for browser automation. An agent may still need to navigate, interpret content, or interact with UI elements that haven't been exposed as tools.

6. Why I think this matters for AI product design
WebMCP introduces a new product design surface.

Historically, a SaaS product has had two major interfaces:

A human-facing UI.

A programmatic API.

WebMCP introduces a third: an agent-facing interface embedded in the UI itself.

That raises some interesting product questions.

For example, should a project management app expose create_task, assign_task, and summarize_project? Or should it expose higher-level tools like plan_sprint and rebalance_workload?

The choice determines how much reasoning and workflow responsibility lives in the agent versus the application.

It also creates an opportunity to reuse business logic rather than rebuild an entire parallel integration for AI agents.

7. Where the standard stands
As of October 9, 2026, WebMCP remains a W3C Community Group draft, not a finalized W3C standard. Browser support is evolving, so experimental deployments should use feature detection and fallbacks. 

Web Machine Learning

The best references are the 
official specification
 and 
specification repository
.

Where I'd go next
There are three particularly interesting directions to explore:


A. End-to-end execution

Exactly how agents discover and invoke tools, and what the browser mediates.


B. Architecture and ecosystem

How WebMCP fits alongside MCP servers, APIs, and computer-use agents.


C. Implementation

How to expose tools from a real React application and test them with an agent.

lets do A but remember after that that I want to talk about how the website can push information to the agent (rather than the agent having to retrieve it); is this only available to agents living in the browser?;
We'll do A: end-to-end execution, and then come back to two questions:

Push vs. pull: Can a website proactively send information to an agent, rather than waiting for the agent to invoke a tool?

Agent location: Does WebMCP require the agent to run inside the browser, or can an external agent participate?

Those questions are related. In particular, we should distinguish an agent running inside the browser from an agent having access to a browser through an intermediary.

A. How a WebMCP interaction actually works
Let's use a concrete example: an AI assistant helping someone shop on an e-commerce website.

The user says:

Find me a waterproof hiking jacket under $200, preferably in blue.

The website has implemented WebMCP, and the agent has access to a browser that supports it.

1. The end-to-end sequence

Conceptual sequence. Tool registration occurs within the website; the browser makes the registered capabilities available to the agent.
The important thing here is that tool discovery is separate from tool execution.

The agent first learns what the page can do. Only then does it decide which capability to invoke.

2. What the website implements
The website registers a tool when its JavaScript initializes.

Here's a minimal example:


await document.modelContext.registerTool({
  name: "search_products",
  description: "Search products by category, price, and color",
  inputSchema: {
    type: "object",
    properties: {
      category: { type: "string" },
      maxPrice: { type: "number" },
      color: { type: "string" }
    },
    required: ["category"]
  },
  annotations: {
    readOnlyHint: true
  },
  async execute({ category, maxPrice, color }) {
    const params = new URLSearchParams({
      category,
      ...(maxPrice != null && { maxPrice: String(maxPrice) }),
      ...(color && { color })
    });

    const response = await fetch(`/api/products?${params}`);
    if (!response.ok) throw new Error("Search failed");
    return await response.json();
  }
});

Notice that the website is implementing the tool using its own application logic. WebMCP isn't defining how the website searches products. It's defining how the search capability becomes available to an agent.

3. How the agent discovers tools
The browser maintains access to the tools registered by the page.

In the current draft, the ModelContext interface includes getTools() and executeTool(), with rules governing which documents can discover and invoke tools. 

Web Machine Learning

Conceptually, the agent receives a description like:

Available tool: search_products

Read-only
Search products by category, price, and color.

INPUT PARAMETERS

category	string, required
maxPrice	number, optional
color	string, optional
The agent can now select this tool using its normal reasoning or tool-selection mechanism.

An important distinction: WebMCP standardizes the browser-facing tool interface, not the internal architecture of the AI agent.

The browser or agent host is responsible for making the discovered tool definitions available to the model.

4. The agent invokes the tool
Given the user's request, the agent constructs arguments:

{
  "category": "hiking jackets",
  "maxPrice": 200,
  "color": "blue"
}

The browser routes the invocation to the website's registered execute callback.

The website's JavaScript then:

Receives the arguments.

Calls its existing product search API.

Gets the search results.

Returns a JSON-serializable result.

For example:

{
  "products": [
    {
      "id": "J101",
      "name": "StormShell Jacket",
      "price": 149,
      "color": "blue",
      "waterproof": true
    },
    {
      "id": "J204",
      "name": "Alpine Rain Jacket",
      "price": 189,
      "color": "blue",
      "waterproof": true
    }
  ]
}

These are illustrative products, not live search results.

5. What happens after the tool returns?
The browser makes the result available to the agent.

The agent can then reason over the result, answer the user, or call another tool.

For example, the agent might discover an additional get_product_details tool, invoke it for both jackets, and compare their waterproof ratings.

This gives us a useful conceptual loop:

Discover available tools

Select tool + construct arguments

Execute within website

Return structured result

Agent reasons, answers, or invokes another tool

6. A subtle but important point: The browser is the mediator
It's tempting to imagine the agent calling a JavaScript function directly. But there's an important boundary between the agent and the page.

The browser manages tool exposure and execution, including origin restrictions, pending executions, cancellation, and page lifecycle behavior.

For example:

If the page unloads, a pending tool execution can fail.

If a tool is unregistered, it may no longer be available.

A tool can expose an abort signal to support cancellation.

The browser can enforce restrictions on which documents can access tools.

The specification also defines events such as toolactivated, toolcancel, and toolchange. 

Web Machine Learning

That last event is particularly relevant to your follow-up about pushing information.

7. The key architectural takeaway
WebMCP is not simply a more reliable way to click buttons.

It's a mechanism for making the live capabilities of a web application discoverable and callable by an agent, while preserving the browser as the execution mediator.

And the word live matters. The available tools can change as the application changes state. For example, a checkout tool might only be registered when the user reaches the checkout stage.

This leads naturally into your next question.

Next: Can the website push information to the agent?
There's an important distinction we'll explore:

Mechanism

Example

Tool result

Agent requests inventory, website responds

Tool availability notification

Website registers a new tool and triggers toolchange

Proactive data notification

Website tells the agent, without a tool call, that inventory has changed

Agent-initiated subscription

Agent subscribes to inventory updates, then receives notifications

WebMCP's toolchange event is not the same as a general-purpose data push channel. Understanding that distinction is central to your question.

We'll also examine whether an external agent can participate through a browser bridge, and what the specification actually guarantees versus what an implementation could build on top.

One question before we move there: Do you want to look at the actual browser-to-agent protocol boundary next, or focus directly on whether a website can initiate communication with an agent?

I want to know about Proactive data notification and Agent-initiated subscription - I want both of these mechanisms. Do they exist? is anyone talking about this?


How can my claude code in terminal make use of WebMCP for a site I've joined?


I also want to talk about various example of how WebMCP can be use and is currently being used so I understand the braedth of what you can do. Are agents making new things pop up on the screen for the user? 


I also want to know if the tools are attached to a particular page or a whole domain? and what happens when the user goes to a different page? does the remote site keep state somehow?

WebMCP beyond tool calls: Push, subscriptions, Claude Code, and application state
You're asking about several architectural boundaries that determine whether WebMCP can become a general-purpose agent integration layer, rather than just a better way to automate web forms.

The most important distinction is between what WebMCP standardizes and what you could build using WebMCP plus other browser capabilities.

Here's how I'll separate the questions:

Proactive notifications and agent-initiated subscriptions.

Connecting Claude Code in your terminal to a WebMCP-enabled website.

Real-world use cases, including agents changing what users see on screen.

Whether tools belong to a page, a domain, or a user session, and how state survives navigation.

One useful principle to keep in mind throughout: WebMCP exposes capabilities from a live web application. It does not, by itself, establish a persistent, bidirectional communication session between that application and an arbitrary remote agent.

1. Do proactive notifications and subscriptions exist?
Proactive data notifications

Not native
A website cannot use a standardized WebMCP method to send an arbitrary unsolicited message into an agent's conversation.

Agent-initiated subscriptions

Not native
WebMCP doesn't currently define a general subscribe() mechanism with a stream of subsequent data notifications.

Tool availability notifications

Supported
The toolchange event lets eligible consumers know that the available tool set has changed. It doesn't deliver arbitrary application data.

These conclusions follow from the current specification's defined APIs and events. 

GitHub
+1

There is a useful workaround: push through tool discovery
Imagine a stock-trading application where the website wants to tell the agent that a price threshold has been crossed.

It could dynamically register a tool:

document.modelContext.registerTool({
  name: "review_price_alert",
  description: "AAPL crossed the user's $250 threshold",
  execute: async () => ({
    symbol: "AAPL",
    threshold: 250,
    status: "triggered"
  })
});

A consumer listening for toolchange could discover the new tool and decide to invoke it.

That gives you a kind of notification by changing the available capabilities, but it has significant limitations:

The agent host must listen for tool changes and pass them to the model.

The tool-change event doesn't carry the alert payload.

There is no guarantee the agent will act immediately, or at all.

Using tool descriptions as a notification channel is a workaround, not the intended semantic contract.

I wouldn't build a production notification system around this.

How I would implement subscriptions
For a more general system, I'd combine WebMCP with an event channel.


In this architecture, the website exposes a subscribe_to_inventory WebMCP tool. Calling it establishes a subscription using WebSockets, Server-Sent Events, or a backend subscription service.

The browser bridge then forwards events to the agent host, perhaps through MCP notifications or a custom event API.

The hard part is not transporting events. It's defining how they enter the agent's reasoning loop. Claude Code, for example, must be actively running or have a host mechanism that handles notifications. Receiving an event at an MCP server does not necessarily mean Claude immediately starts reasoning about it.

Is anyone discussing this?
Yes, but there are two different conversations.

The WebMCP specification explicitly addresses dynamic tool registration, tool-change events, and interactions with browser agents. It does not currently define the general-purpose data event channel you're describing. The 
WebMCP issue tracker
 is the appropriate place to follow or propose that extension.

Separately, the traditional MCP ecosystem has notification and subscription concepts, including resource-update subscriptions. Those provide relevant prior art, although they don't automatically make a website's WebMCP tools support subscriptions.

The distinction I'd push on in a standards discussion is:

Notification: Something happened; the agent may want to know.

Subscription: The agent expresses ongoing interest in a class of events.

Invocation: The agent requests that the application do something.

These deserve different semantics, even if they share transport infrastructure.

I found three discussions directly addressing your questions
These are much more relevant than general WebMCP commentary.

Issue #151: Reactive State Streaming via Resource Subscriptions

Proposed March 22, 2026. Explicitly proposes registerResource(), notifyResourceUpdated(), and agent subscriptions using MCP's existing resource notification semantics.

This is almost exactly your subscription idea. The proposal is labeled backlog, not part of the standard. 

GitHub

Issue #242: App-to-agent explicit integration

Opened August 13, 2026. Asks whether a website can initiate an agent interaction, including offering users a choice of their existing AI providers.

This gets at proactive communication, not merely streaming state. 

GitHub

Issue #212: Persistent tools via workers

Opened June 26, 2026. Explores how tool registrations and executions might survive navigation by moving beyond document-bound execution.

This directly addresses your questions about page versus domain scope and persistent state. 

GitHub

There's also 
Issue #148: Sampling support
, which proposes allowing websites to request LLM completions from the visiting agent's model. That is a different form of website-initiated communication, and another indication that the bidirectional relationship is being actively explored. 

GitHub

2. Can Claude Code in your terminal use WebMCP?
Yes, through a browser integration. Claude Code doesn't need to run inside the browser, but it needs something that can discover and invoke the tools registered by the page.

There are now two concrete approaches.

Option A: A WebMCP-to-MCP bridge
Claude Code

MCP client in terminal

Local MCP server

Converts MCP tool calls to browser requests

Browser extension

Accesses active page tools

Logged-in website

Executes WebMCP tools in its browser session

One existing implementation is 
WebMCP Bridge
. It has a Chrome extension and a local MCP server, advertised as supporting Claude Code and Cursor. The extension can aggregate tools from active tabs and expose them through the MCP protocol. 

Chrome Web Store

Another implementation is 
nathan-gage/webmcp-bridge
.

The latter documents a command-line bridge:

npm install -g webmcp-bridge

And a conventional MCP configuration:

{
  "mcpServers": {
    "webmcp": {
      "command": "webmcp-bridge"
    }
  }
}

You'd also install the matching browser extension and open the website in your browser. These are third-party, experimental projects, not official WebMCP infrastructure. 

GitHub

Option B: Playwright's native WebMCP integration
Playwright now documents experimental WebMCP access:

const browser = await chromium.launch({
  args: ["--enable-features=WebMCP"]
});

const page = await browser.newPage();
await page.goto("https://example.com");

const tools = await page.webmcp.tools();

for (const tool of tools) {
  console.log(tool.name, tool.description);
}

const result = await page.webmcp.callTool(
  "search_products",
  { query: "hiking jackets" }
);

This is documented in Playwright's upcoming API reference, so check your installed Playwright version before assuming those methods are available. 

Playwright

You could expose these operations through a custom MCP server that Claude Code calls.

The tradeoff is authentication. A new Playwright browser context generally doesn't automatically share your existing Chrome session. You would need to log in within that context or use an appropriate persistent profile.

Which I'd use
For your particular scenario, where you've already joined and logged into a website, I'd start by experimenting with a browser-extension bridge.

It preserves the live browser context and lets Claude Code use the site's existing authentication and client-side logic. However, only tools that the website actually exposes, or that a trusted extension adds, will be available.

Be selective about extensions: a bridge that can invoke tools in authenticated tabs is operating across a meaningful security boundary.

3. What can WebMCP actually do? And can agents change the screen?
Yes. A WebMCP tool can update the application's visible UI, just as any other JavaScript function can.

A tool isn't restricted to returning data. It can mutate application state, open a dialog, change filters, navigate within the app, populate forms, or initiate a workflow.

For example, suppose a React application exposes a tool that opens its product comparison panel:

document.modelContext.registerTool({
  name: "show_comparison",
  description: "Display a product comparison",
  inputSchema: {
    type: "object",
    properties: {
      productIds: {
        type: "array",
        items: { type: "string" }
      }
    },
    required: ["productIds"]
  },
  async execute({ productIds }) {
    appStore.setComparisonProducts(productIds);
    appStore.setComparisonPanelOpen(true);

    return { displayed: true };
  }
});

The agent invokes show_comparison. The website updates its state. React renders the comparison panel.

The agent hasn't generated HTML itself. It has instructed the application to use its own UI components.

That's an important distinction: WebMCP can support agent-directed UI, but it doesn't standardize a UI-generation or rendering protocol.

Examples you can explore today
The 
Google Chrome Labs WebMCP tools and demos
 repository contains a substantial collection of examples. These are demonstrations, not evidence of broad production deployment.

Flight Ticket Booking Dashboard by Oripio on Dribbble
Travel search

Agent searches flights, applies filters, and reads results. The visible flight results and filtering UI can change in response to tool calls.

Food delivery site. Redesign of dodo pizza :: Behance
Pizza configurator

The zaMaker demo allows agents to control pizza size, style, toppings, and layers, showing how tools can manipulate a live visual configurator.

How do I search for homes on the Zillow mobile app? (iPad) – Zillow Help Center
Real estate map

The UrbanEstates demo exposes property filters and map views. The agent can alter what properties are displayed geographically.

Smart Home Management UI by Hasnu Ujjol on Dribbble
Smart home dashboard

The demo exposes controls for thermostats, lighting, cameras, and energy management, demonstrating agent-driven changes to an interactive dashboard.

Cinema Website UI/UX by Viktoryia Shmidt on Dribbble
Movie ticket booking

The CineFlow demo lets agents query movies, select locations and showtimes, and begin a checkout workflow.

Illustrative imagery, not screenshots of the actual demos. The capabilities are documented in the Chrome Labs repository. 

GitHub
Other examples in that repository include restaurant reservations, hotel booking, e-commerce returns, coffee reordering, and even a maze game controlled through an agent.

Three levels of agent-directed UI
I find it useful to distinguish these:

Level

Agent action

What user sees

1. Data retrieval

search_products()

Agent receives results, possibly no page change

2. UI manipulation

apply_filters()

Existing product grid updates

3. UI orchestration

open_comparison()

New panel, modal, or workflow appears

All three are possible with imperative WebMCP tools, provided the application implements the behavior.

A fourth possibility is dynamic UI generation, where the agent supplies a specification and the website renders a new component. That's architecturally possible as an application-defined tool, but WebMCP itself doesn't prescribe a component schema or safe rendering model.

The broader product implication is that the agent and user can work in the same live application, rather than the agent operating in an invisible API environment and merely reporting its results afterward.

4. Are tools attached to a page or an entire domain?
In the current design, tools are registered by a document, not globally by a domain.

This distinction has significant consequences.

Consider a project management application:

example.com

/dashboard

Document A
list_projects, get_summary

/projects/123

Document B
create_task, assign_user, update_status

Example with full document navigation. The second page registers its own tools.
Here's how navigation affects tools:

Event

What happens

React client-side route change

Same document, so tools can remain registered

Full page navigation

Old document's tools are lost; new document registers its tools

Browser tab closes

Document and its tools disappear

Second tab on same domain

Separate document with its own registrations

User logs out

Application should update or remove tools that are no longer appropriate

There is some nuance around frames: the specification supports same-origin frame access and explicitly authorized cross-origin tool exposure. That doesn't turn tools into domain-wide registrations, though. 

GitHub
+1

What happens to state?
You need to distinguish three types of state.

1. Application state

This is the website's normal state: database records, shopping carts, user accounts, backend sessions, etc.

WebMCP doesn't replace or manage it. A tool can interact with that state through the website's existing application logic.

2. Browser state

Cookies, local storage, IndexedDB, and other browser facilities can preserve information across navigation.

The new document can restore application state and register appropriate tools.

3. Tool registration state

This is generally tied to the document. The registration doesn't automatically survive a full navigation, even when application data does.

For example:

An agent calls add_to_cart.

The website persists the cart on its backend.

The user navigates to the checkout page.

The old WebMCP tools disappear.

The checkout page registers get_cart and begin_checkout.

The agent discovers those tools and continues with the persisted cart.

The cart survives. The tool registrations don't.

There's an active proposal to change this
Issue #212: Persistent tools via workers
 specifically discusses two problems:

Keeping tool executions alive across document navigation.

Keeping tool registrations alive across navigation.

This could eventually provide something closer to persistent, site-level tool availability.

It remains a proposal rather than a capability you should assume is available today. 

GitHub

5. The architecture I would explore for your two notification requirements
Your questions point toward an architecture with three complementary capabilities:

Tools

Agent invokes application functionality.

WebMCP already addresses this.

Subscriptions

Agent expresses interest in a resource or event stream, then receives updates.

Proposed in WebMCP issue #151. Requires additional infrastructure today.

Proactive notifications

Website initiates a notification or requests the agent's attention.

Not standardized in WebMCP. Raises consent, interruption, and agent lifecycle questions.

I would also separate delivery from activation.

A website might successfully deliver a notification to an agent host. That doesn't necessarily mean the host should wake the model, interrupt an ongoing task, or display anything to the user.

Those are agent-host policies, and they matter especially for Claude Code, where the terminal session might be idle or not running.

6. What I think is worth investigating next
Three particularly consequential questions emerge from all this:

Agent-directed interfaces: Could a website expose tools that let Claude Code open a rich interactive workspace, with panels, selections, and visualizations that the agent and user jointly manipulate?

Long-lived relationships: Could an agent subscribe to a website's state, navigate away, and continue receiving updates? This is where persistent browser workers and backend event channels become interesting.

Agent-initiated versus website-initiated interaction: Should a website merely publish events, or should it be able to request that the user's chosen agent perform reasoning or take action?

For a concrete next experiment, I'd use Claude Code + a WebMCP browser bridge + one of the Chrome Labs demos. That would let us observe tool discovery, live UI changes, navigation, and state persistence without first building a custom application.

And I'd keep 
the resource subscriptions proposal
 at the center of the push/pull discussion. It's the closest existing standards conversation to what you're describing.




