import { Component, useEffect, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ApiError, diagnostic, environmentDetail, listEnvironments, type Capability, type EnvironmentDetail, type EnvironmentList } from './api';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { diagnostic('render', 'failure'); }
  render() { return this.state.failed ? <main><Banner>Something went wrong displaying this page.</Banner><a href="/rook/client/">Back to active environments</a></main> : this.props.children; }
}
function Banner({ children }: { children: ReactNode }) { return <div role="alert" className="banner">{children}</div>; }
function Text({ children }: { children: string }) { return <pre className="content">{children}</pre>; }
// Prefix prevents valid IDs '.' and '..' from becoming browser path traversal segments.
const environmentPath = (id: string) => `/environments/id-${encodeURIComponent(id)}`;
function capabilityName(capability: Capability) { return capability.type === 'skill' ? `skill ${capability.path.split('/').at(-1)}` : 'llms.txt'; }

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
    <div className="page-heading"><div><p className="eyebrow">Environment observer</p><h1>Active environments</h1></div><span className="badge">Read-only</span></div>
    <p className="intro">What Rook sees right now. Explore the capabilities and context available in each environment.</p>
    <p className="subtle">Updates every 5 seconds · Inspection does not grant permission to execute capabilities.</p>
    {failed && <Banner>Cannot connect to Rook. Retrying automatically.</Banner>}
    {data === null && !failed && <p role="status">Loading environments…</p>}
    {data && (Object.keys(data).length === 0 ? <div className="empty">No active environments</div> : <ul className="environment-list">{Object.entries(data).map(([id, capabilities]) => <li key={id} className="card">
      <Link className="environment-link" to={environmentPath(id)}>{id}</Link>
      <div className="chips">{(['skill', 'llms_txt'] as const).map(type => { const count = capabilities.filter(c => c.type === type).length; return count > 0 && <span className="chip" key={type}>{type === 'llms_txt' ? 'llms.txt' : type} · {count}</span>; })}{capabilities.length === 0 && <span className="subtle">No capabilities</span>}</div>
    </li>)}</ul>)}
  </>;
}
function DetailPage() {
  const { index } = useParams();
  // Decode the raw segment once: Router params turn a literal %2F in an ID into '/'.
  const id = decodeURIComponent((useLocation().pathname.split('/')[2] ?? '').slice(3));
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
  }, [id, index]);
  const capability = index !== undefined ? data?.capabilities[Number(index)] : undefined;
  return <>
    <nav aria-label="Breadcrumb"><Link to="/">Active environments</Link>{index !== undefined && <> / <Link to={environmentPath(id)}>Back to environment</Link></>}</nav>
    <p className="eyebrow">{index !== undefined ? 'Capability snapshot' : 'Environment snapshot'}</p>
    <h1>{index !== undefined && capability ? capabilityName(capability) : id}</h1>
    {index !== undefined && <p className="environment-id">{id}</p>}
    {error ? <Banner>{error}</Banner> : !data ? <p role="status">Loading environment…</p> : index !== undefined ? capability ? <CapabilityView capability={capability} /> : <Banner>Capability not found</Banner> : <>
      <section aria-labelledby="capabilities-heading"><h2 id="capabilities-heading">Capabilities <span className="count" aria-hidden="true">{data.capabilities.length}</span></h2>
        {data.capabilities.length === 0 ? <p className="subtle">No capabilities</p> : <ul className="capability-list">{data.capabilities.map((capability, i) => <li className="card" key={capability.path}>
          <Link to={`${environmentPath(id)}/capabilities/${i}`} aria-label={`Inspect ${capabilityName(capability)} at ${capability.path}`}>Inspect {capabilityName(capability)}</Link>
          <p className="path">{capability.path}</p>
        </li>)}</ul>}
      </section>
      <section aria-labelledby="reminders-heading"><h2 id="reminders-heading">Reminders <span className="count" aria-hidden="true">{data.reminders.length}</span></h2>
        {data.reminders.length === 0 ? <p className="subtle">No reminders</p> : data.reminders.map(reminder => <article className="card" key={reminder.path}><h3>{reminder.name}</h3><p className="subtle">{reminder.personal ? 'Personal' : 'Observer supplied'}</p><p className="path">{reminder.path}</p><Text>{reminder.text}</Text></article>)}
      </section>
      <section aria-labelledby="metadata-heading"><h2 id="metadata-heading">Metadata</h2><Text>{JSON.stringify(data.metadata, null, 2)}</Text></section>
    </>}
  </>;
}
function CapabilityView({ capability }: { capability: Capability }) {
  return <><p className="path">{capability.path}</p><p className="subtle">Supplied content is shown as plain text. Nothing is executed.</p>
    {capability.type === 'llms_txt' ? <section><h2>llms.txt</h2><Text>{capability.text}</Text></section> : <>
      <section><h2>Skill header</h2><Text>{capability.files['SKILL.md']?.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? 'No header'}</Text></section>
      <section><h2>Files <span className="count" aria-hidden="true">{Object.keys(capability.files).length}</span></h2><p className="subtle">Expand a file to inspect its complete contents.</p>{Object.entries(capability.files).map(([path, text]) => <details key={path}><summary>{path}</summary><Text>{text}</Text></details>)}</section>
    </>}
  </>;
}
export function App() {
  return <><header className="site-header"><Link to="/" className="brand" aria-label="Rook home"><span aria-hidden="true">♜</span> Rook</Link><span>Environment explorer</span></header><main><Routes><Route path="/" element={<EnvironmentListPage />} /><Route path="/environments/:id" element={<DetailPage />} /><Route path="/environments/:id/capabilities/:index" element={<DetailPage />} /><Route path="*" element={<><Banner>Page not found</Banner><Link to="/">Active environments</Link></>} /></Routes></main><footer>Local to this device · Read-only inspection</footer></>;
}
