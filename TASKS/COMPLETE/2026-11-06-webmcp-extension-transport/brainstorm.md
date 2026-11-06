# Extension-owned WebMCP transport

User authorized implementation directly on main, without further brainstorming. Keep native tool execution in the elected isolated document; move the remaining SSE network connection into the extension worker. No page-origin localhost traffic or per-site local-network grant should be required. Preserve document/token ownership, reconnect/no-replay, deadlines and privacy. No production restart/settings/data changes.

Use a document-bound runtime Port for stream events. Page sends periodic port pings (Chrome 114+ long-lived messaging resets MV3 idle timer); worker streams SSE through fetch, aborting on port loss or heartbeat silence. A suspended/discarded owner may lose availability and reconnects with a fresh registration; no actions replay. Existing manifest permissions suffice.

QA: isolated service/nonproduction port; load real unpacked extension in fresh Chromium; visit public HTTPS PizzaMaker with local-network access denied; discover tools, invoke safe empty-argument tool, assert no page-origin localhost requests. Independently inspect the live product apart from regression tests. Verify service restart, owner transfer, registration/removal and worker loss/recovery coverage. No requested user walkthrough gate.
