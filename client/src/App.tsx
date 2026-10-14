import { Component, useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import birdUrl from './assets/rook/rook-logo-purple.svg';
import { ApiError, diagnostic, environmentDetail, listEnvironments, type Capability, type EnvironmentDetail, type EnvironmentList } from './api';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { diagnostic('render', 'failure'); }
  render() { return this.state.failed ? <main><Banner>Something went wrong displaying this page.</Banner><a href="/rook/client/environments">Back to environments</a></main> : this.props.children; }
}
function Banner({ children }: { children: ReactNode }) { return <div role="alert" className="banner">{children}</div>; }
function Text({ children, className }: { children: string; className?: string }) { return <pre className={className ?? 'doc'}>{children}</pre>; }

const environmentPath = (id: string) => `/environments/${encodeURIComponent(id)}`;
// React Router decodes params, conflating a literal %2F inside an ID with '/'.
// Read the raw encoded segment and decode exactly once instead.
function useEnvironmentId() { return decodeURIComponent(useLocation().pathname.split('/')[2] ?? ''); }

function EnvironmentListPage() {
  const [data, setData] = useState<EnvironmentList | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    let previous = '';
    let wasFailed = false;
    async function update() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const next = await listEnvironments(controller.signal);
        if (controller.signal.aborted) return;
        const serialized = JSON.stringify(next);
        if (serialized !== previous) { setData(next); previous = serialized; }
        setFailed(false);
        if (wasFailed) diagnostic('list', 'recovery');
        wasFailed = false;
      } catch (error) {
        if (controller.signal.aborted) return;
        setFailed(true);
        if (!wasFailed) diagnostic('list', 'failure', error);
        wasFailed = true;
      } finally { pending = false; }
    }
    void update();
    const timer = setInterval(() => { void update(); }, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  return <>
    <nav aria-label="Breadcrumb" className="crumbs"><span className="here">Environments</span></nav>
    {failed && <Banner>Cannot connect to Rook. Retrying automatically.</Banner>}
    {data === null && !failed && <p role="status" className="status">Loading environments…</p>}
    {data && (Object.keys(data).length === 0 ? <div className="empty">No active environments</div> : <ul className="panel">{Object.entries(data).map(([id, capabilities]) => {
      const skills = capabilities.filter(c => c.type === 'skill').length;
      const texts = capabilities.filter(c => c.type === 'llms_txt').length;
      const bundles = capabilities.filter(c => c.type === 'webmcp').length;
      return <li key={id}>
        <Link className="row env" to={environmentPath(id)}>
          <span className="name mono">{id}</span>
          <span className="chips">
            {skills > 0 && <span className="chip">agent skill · {skills}</span>}
            {texts > 0 && <span className="chip">llms.txt · {texts}</span>}
            {bundles > 0 && <span className="chip">webmcp · {bundles}</span>}
            {capabilities.length === 0 && <span className="prov">No capabilities</span>}
          </span>
        </Link>
      </li>;
    })}</ul>)}
  </>;
}

function useEnvironment() {
  const id = useEnvironmentId();
  const [data, setData] = useState<EnvironmentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError(null);
    environmentDetail(id, controller.signal).then(next => { if (!controller.signal.aborted) setData(next); }).catch(error => {
      if (controller.signal.aborted) return;
      diagnostic('detail', 'failure', error);
      setError(error instanceof ApiError && error.status === 404 ? 'Environment not found' : 'Could not load environment. Please try opening it again.');
    });
    return () => controller.abort();
  }, [id]);
  return { id, data, error };
}

// Server payloads are JSON: treat each entry as unknown at runtime so a malformed
// or future-shaped entry degrades to a placeholder row instead of crashing the view.
function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : null;
}
// Tool definitions are site-supplied display data: coerce defensively.
function webMcpTools(capability: Capability): { name: string; description: string; inputSchema?: unknown }[] {
  if (capability.type !== 'webmcp' || !Array.isArray(capability.tools)) return [];
  return capability.tools.map((tool, index) => {
    const entry = tool !== null && typeof tool === 'object' ? tool as Record<string, unknown> : null;
    const name = entry !== null && typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name : `tool ${index + 1}`;
    const description = entry !== null && typeof entry.description === 'string' ? entry.description : 'No description';
    return { name, description, ...(entry !== null && 'inputSchema' in entry ? { inputSchema: entry.inputSchema } : {}) };
  });
}
function artifactLabel(type: string) {
  return type === 'skill' ? 'agent skill' : type === 'llms_txt' ? 'llms.txt' : type === 'webmcp' ? 'webmcp' : type;
}

function Crumbs({ id, leaf }: { id: string; leaf?: string }) {
  return <nav aria-label="Breadcrumb" className="crumbs">
    <Link to="/environments">Environments</Link>
    <span className="sep" aria-hidden="true">/</span>
    {leaf === undefined
      ? <span className="here mono">{id}</span>
      : <><Link className="mono" to={environmentPath(id)}>{id}</Link><span className="sep" aria-hidden="true">/</span><span className="here">{leaf}</span></>}
  </nav>;
}

function Pathline({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(path).then(() => setCopied(true), () => setCopied(false));
  };
  return <p className="pathline">
    <span className="path mono" title={path}>{path}</span>
    <button type="button" className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy path'}</button>
    <span className="prov">observer supplied</span>
  </p>;
}

function EnvironmentPage() {
  const { id, data, error } = useEnvironment();
  return <>
    <Crumbs id={id} />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p> : <>
      <div className="section-label">Capabilities</div>
      {data.capabilities.length === 0 ? <p className="subtle">No capabilities</p> : <ul className="panel">
        {data.capabilities.map(capability => {
          const entry = asRecord(capability);
          const type = typeof entry?.type === 'string' ? entry.type : 'unknown';
          const name = typeof entry?.name === 'string' && entry.name !== '' ? entry.name as string : type;
          const target = type === 'skill' ? `${environmentPath(id)}/skills/${name}`
            : type === 'webmcp' ? `${environmentPath(id)}/webmcp`
            : type === 'llms_txt' ? `${environmentPath(id)}/llms.txt`
            : undefined;
          const row = <><span className="type">{artifactLabel(type)}</span><span className="name">{name}</span><span className="prov">observer supplied</span></>;
          return <li key={`${type}:${name}`}>{target
            ? <Link className="row artifact" to={target}>{row}</Link>
            : <span className="row artifact">{row}</span>}</li>;
        })}
      </ul>}
      <div className="section-label">Reminders</div>
      {data.reminders.length === 0 ? <p className="subtle">No reminders</p> : <ul className="panel">
        {data.reminders.map(reminder => <li key={reminder.name}>
          <Link className="row artifact" to={`${environmentPath(id)}/reminders/${encodeURIComponent(reminder.name)}`}>
            <span className="type">reminder</span>
            <span className="name">{reminder.name}</span>
            <span className="prov">{reminder.personal ? 'personal' : 'observer supplied'}</span>
          </Link>
        </li>)}
      </ul>}
      <Link className="footer-link" to={`${environmentPath(id)}/metadata`}><span className="mono">Metadata</span><span className="arrow" aria-hidden="true">→</span></Link>
    </>}
  </>;
}

function WebMcpPage() {
  const { id, data, error } = useEnvironment();
  const capability = data?.capabilities.find(capability => asRecord(capability)?.type === 'webmcp');
  const tools = capability ? webMcpTools(capability) : [];
  return <>
    <Crumbs id={id} leaf="webmcp" />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p>
      : !capability ? <Banner>WebMCP bundle not found</Banner> : <>
        <Pathline path={capability.path} />
        <div className="section-label">Tools</div>
        {tools.length === 0 ? <p className="subtle">No tools</p> : <ul className="panel files">
          {tools.map(tool => <li key={tool.name}>
            <details>
              <summary><span className="arrow" aria-hidden="true">▶</span><span className="mono">{tool.name}</span></summary>
              <Text className="file-text">{`${tool.description}${tool.inputSchema !== undefined ? `\n\nInput schema:\n${JSON.stringify(tool.inputSchema, null, 2)}` : ''}`}</Text>
            </details>
          </li>)}
        </ul>}
      </>}
  </>;
}

function SkillPage() {
  const { id, data, error } = useEnvironment();
  const { skillName } = useParams();
  const found = data?.capabilities.find(capability => asRecord(capability)?.name === skillName);
  const capability = asRecord(found)?.type === 'skill' ? found as Extract<Capability, { type: 'skill' }> : undefined;
  return <>
    <Crumbs id={id} leaf={skillName ?? ''} />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p>
      : !capability ? <Banner>Skill not found</Banner> : <>
        <Pathline path={capability.path} />
        <div className="meta-block">{capability.files['SKILL.md']?.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? 'No header'}</div>
        <div className="section-label">Files</div>
        <div className="files">{Object.entries(capability.files).map(([path, text]) => <details key={path}>
          <summary><span className="arrow" aria-hidden="true">▶</span><span className="mono">{path}</span></summary>
          <Text className="file-text">{text}</Text>
        </details>)}</div>
      </>}
  </>;
}

function LlmsPage() {
  const { id, data, error } = useEnvironment();
  const capability = data?.capabilities.find(capability => asRecord(capability)?.type === 'llms_txt') as Extract<Capability, { type: 'llms_txt' }> | undefined;
  return <>
    <Crumbs id={id} leaf="llms.txt" />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p>
      : !capability ? <Banner>llms.txt not found</Banner> : <>
        <Pathline path={capability.path} />
        <Text>{capability.text}</Text>
      </>}
  </>;
}

function ReminderPage() {
  const { id, data, error } = useEnvironment();
  const { reminderName } = useParams();
  const reminder = data?.reminders.find(reminder => reminder.name === reminderName);
  return <>
    <Crumbs id={id} leaf={reminderName ?? ''} />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p>
      : !reminder ? <Banner>Reminder not found</Banner> : <>
        <Pathline path={reminder.path} />
        <Text>{reminder.text}</Text>
      </>}
  </>;
}

function MetadataPage() {
  const { id, data, error } = useEnvironment();
  return <>
    <Crumbs id={id} leaf="metadata" />
    {error ? <Banner>{error}</Banner> : !data ? <p role="status" className="status">Loading environment…</p> : <>
      <Text>{JSON.stringify(data.metadata, null, 2)}</Text>
    </>}
  </>;
}

export function App() {
  return <>
    <header className="site">
      <Link to="/environments" className="brand" aria-label="Rook home"><img className="logo" src={birdUrl} alt="Rook" /><span>Rook</span></Link>
      <span className="spacer" />
    </header>
    <main><Routes>
      <Route path="/" element={<Navigate to="/environments" replace />} />
      <Route path="/environments" element={<EnvironmentListPage />} />
      <Route path="/environments/:id" element={<EnvironmentPage />} />
      <Route path="/environments/:id/skills/:skillName" element={<SkillPage />} />
      <Route path="/environments/:id/webmcp" element={<WebMcpPage />} />
      <Route path="/environments/:id/llms.txt" element={<LlmsPage />} />
      <Route path="/environments/:id/reminders/:reminderName" element={<ReminderPage />} />
      <Route path="/environments/:id/metadata" element={<MetadataPage />} />
      <Route path="*" element={<><Banner>Page not found</Banner><Link to="/environments">Back to environments</Link></>} />
    </Routes></main>
  </>;
}
