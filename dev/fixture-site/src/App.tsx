import { useEffect, useState, type ReactNode } from 'react';
import { WebMCPProvider, useMcpTool } from 'webmcp-react';
import { queryCatalog } from './catalog';

type McpKind = 'native' | 'polyfill' | 'absent';

function detectKind(): McpKind {
  const mc = (document as Document & { modelContext?: { __isWebMCPPolyfill?: boolean } }).modelContext;
  if (!mc) return 'absent';
  return '__isWebMCPPolyfill' in mc ? 'polyfill' : 'native';
}

// Native support (--enable-features=WebMCP) is visible immediately; the library's
// polyfill is installed in a provider effect, so re-check on the next task.
function useMcpKind(): McpKind {
  const [kind, setKind] = useState<McpKind>(() => detectKind());
  useEffect(() => {
    setKind(detectKind());
    const id = setTimeout(() => setKind(detectKind()), 0);
    return () => clearTimeout(id);
  }, []);
  return kind;
}

function StatusBadge({ kind }: { kind: McpKind }) {
  const color = kind === 'native' ? '#1a7f37' : kind === 'polyfill' ? '#9a6700' : '#cf222e';
  const label = kind === 'native' ? 'WebMCP: native' : kind === 'polyfill' ? 'WebMCP: polyfill (native flag absent)' : 'WebMCP: absent';
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px', border: `1px solid ${color}`, borderRadius: 6, color, fontWeight: 600 }}>
      <span aria-hidden>{kind === 'native' ? '✓' : kind === 'polyfill' ? '△' : '✕'}</span>
      <span data-testid="mcp-kind">{label}</span>
    </div>
  );
}

// set_status: mutates the visible status banner. Proves agent-directed UI change.
function StatusTool() {
  const [status, setStatus] = useState('idle');
  const [color, setColor] = useState('#6e7781');
  useMcpTool({
    name: 'set_status',
    description: 'Set the visible fixture status banner to a new text value (and optional CSS color).',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'New status text to display in the banner.' },
        color: { type: 'string', description: 'Optional CSS color (hex or name) for the banner.' },
      },
      required: ['status'],
    },
    handler: ({ status: next, color: nextColor }) => {
      const prev = status;
      setStatus(String(next));
      if (typeof nextColor === 'string' && nextColor) setColor(nextColor);
      return {
        content: [{ type: 'text' as const, text: `Status changed from "${prev}" to "${String(next)}".` }],
        structuredContent: { previous: prev, current: String(next), color: nextColor ?? color },
      };
    },
  });
  return (
    <section style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: 16, marginTop: 16 }}>
      <h2>Status (mutated by <code>set_status</code>)</h2>
      <div data-testid="status-banner" style={{ padding: '12px 16px', borderRadius: 6, background: color, color: '#fff', fontWeight: 600 }}>
        {status}
      </div>
    </section>
  );
}

// query_fixture: read-only query with a required argument and an optional limit.
function QueryTool() {
  const [results, setResults] = useState<ReturnType<typeof queryCatalog>>([]);
  const [lastQuery, setLastQuery] = useState<string>('');
  useMcpTool({
    name: 'query_fixture',
    description: 'Query the fictional fixture catalog by substring match on name or category. Returns matching items.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Substring to match against item name or category. Empty matches all.' },
        limit: { type: 'number', description: 'Optional maximum number of results to return.' },
      },
      required: ['query'],
    },
    annotations: { readOnlyHint: true },
    handler: ({ query, limit }) => {
      const items = queryCatalog(String(query ?? ''), typeof limit === 'number' ? limit : undefined);
      setResults(items);
      setLastQuery(String(query ?? ''));
      return {
        content: [{ type: 'text' as const, text: `Found ${items.length} item(s) matching "${String(query ?? '')}".` }],
        structuredContent: { query: String(query ?? ''), total: items.length, items },
      };
    },
  });
  return (
    <section style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: 16, marginTop: 16 }}>
      <h2>Query results (populated by <code>query_fixture</code>)</h2>
      <p data-testid="query-summary">{lastQuery ? `Last query: "${lastQuery}" — ${results.length} result(s).` : 'No query yet.'}</p>
      <ul data-testid="query-results">
        {results.map(item => (
          <li key={item.id}>
            <strong>{item.name}</strong> ({item.category})
          </li>
        ))}
      </ul>
    </section>
  );
}

// fail_deliberately: returns a structured error result (isError: true), never throws.
function FailTool() {
  const { state } = useMcpTool({
    name: 'fail_deliberately',
    description: 'Always fails with a deliberate, structured error result. Used to prove error-as-result handling.',
    handler: () => ({
      content: [{ type: 'text' as const, text: 'Deliberate failure requested by the agent.' }],
      isError: true,
      structuredContent: { reason: 'deliberate' },
    }),
  });
  return (
    <section style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: 16, marginTop: 16 }}>
      <h2>Error result (from <code>fail_deliberately</code>)</h2>
      <div data-testid="error-result" style={{ color: '#cf222e', minHeight: '1.25em' }}>
        {state.error ? `Handler error: ${state.error.message}` : state.lastResult?.isError ? `Tool returned isError=true (executions: ${state.executionCount}).` : 'Not invoked yet.'}
      </div>
    </section>
  );
}

// dynamic_echo: mounted (and therefore registered) only while the toggle is on;
// unmounting removes the tool via the registration signal.
function DynamicEchoTool() {
  useMcpTool({
    name: 'dynamic_echo',
    description: 'Echoes back the provided text. Registered only while the dynamic-tool toggle is enabled.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: 'Text to echo.' } },
      required: ['text'],
    },
    annotations: { readOnlyHint: true },
    handler: ({ text }) => ({
      content: [{ type: 'text' as const, text: `Echo: ${String(text ?? '')}` }],
      structuredContent: { echoed: String(text ?? '') },
    }),
  });
  return null;
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '0 auto', padding: 24, color: '#1f2328' }}>
      <h1>Fixture API documentation</h1>
      <p>
        This fixture exposes WebMCP tools through <code>webmcp-react</code>. Open it with Chrome launched with{' '}
        <code>--enable-features=WebMCP</code> so the tools register natively and are discoverable by the Rook observer.
      </p>
      <div data-testid="llms-link">
        <a href="/llms.txt">Agent documentation (llms.txt)</a>
      </div>
      {children}
    </main>
  );
}

export function App() {
  const kind = useMcpKind();
  const [dynamicEnabled, setDynamicEnabled] = useState(false);
  return (
    <WebMCPProvider name="rook-fixture" version="1.0.0">
      <Layout>
        <div style={{ marginTop: 16 }}>
          <StatusBadge kind={kind} />
          {kind !== 'native' && (
            <p style={{ color: '#9a6700', marginTop: 8 }}>
              Native WebMCP is not active. Launch Chrome with <code>--enable-features=WebMCP</code> and reload for Rook discovery.
            </p>
          )}
        </div>

        <section style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: 16, marginTop: 16 }}>
          <h2>Available tools</h2>
          <ul data-testid="tool-list">
            <li><code>query_fixture</code> — read-only query (required <code>query</code>, optional <code>limit</code>)</li>
            <li><code>set_status</code> — mutates the status banner</li>
            <li><code>fail_deliberately</code> — returns a structured error</li>
            {dynamicEnabled && <li><code>dynamic_echo</code> — echoes text (dynamically registered)</li>}
          </ul>
        </section>

        <section style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: 16, marginTop: 16 }}>
          <h2>Dynamic registration</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              data-testid="dynamic-toggle"
              checked={dynamicEnabled}
              onChange={event => setDynamicEnabled(event.target.checked)}
            />
            Register <code>dynamic_echo</code> (unchecking removes it)
          </label>
          {dynamicEnabled && <DynamicEchoTool />}
        </section>

        <StatusTool />
        <QueryTool />
        <FailTool />
      </Layout>
    </WebMCPProvider>
  );
}
