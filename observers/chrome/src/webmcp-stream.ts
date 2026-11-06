// Extension-owned SSE. The document Port binds delivery to one isolated world;
// periodic Port messages keep MV3 awake (Chrome 114+). Merely opening a Port does
// not. Frozen/discarded owners may disconnect; neither calls nor results replay.
export interface StreamOwner { environmentId: string; token: string; port: number }
export async function* sseEvents(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 2 * 1024 * 1024) throw new Error('Oversized SSE frame');
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        let event = '', data = '';
        for (const line of frame.split(/\r?\n/)) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          if (line.startsWith('data:')) data += (data ? '\n' : '') + line.slice(5).replace(/^ /, '');
        }
        if (['ready', 'heartbeat', 'call'].includes(event)) yield { event, data: JSON.parse(data) };
      }
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

export function relayWebMcpStream(port: chrome.runtime.Port, authorize: (message: Record<string, unknown>) => Promise<StreamOwner | undefined>) {
  const abort = new AbortController();
  let opened = false, closed = false, lastPing = Date.now(), lastEvent = Date.now();
  const close = () => {
    if (closed) return;
    closed = true; abort.abort(); clearInterval(watchdog);
    port.onMessage.removeListener(receive); port.onDisconnect.removeListener(close);
    try { port.disconnect(); } catch { /* Already gone. */ }
  };
  const watchdog = setInterval(() => {
    if (Date.now() - lastPing > 45_000 || Date.now() - lastEvent > 45_000) close();
  }, 5_000);
  const receive = (message: Record<string, unknown>) => {
    if (message?.type === 'ping') { lastPing = Date.now(); return; }
    if (opened || message?.type !== 'open') { close(); return; }
    opened = true;
    void (async () => {
      const owner = await authorize(message);
      if (!owner || closed) { close(); return; }
      const query = new URLSearchParams({ environment_id: owner.environmentId, document_token: owner.token });
      const response = await fetch(`http://127.0.0.1:${owner.port}/rook/webmcp/events?${query}`, { signal: abort.signal, credentials: 'omit', redirect: 'error' });
      if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) throw new Error('Stream unavailable');
      for await (const event of sseEvents(response.body)) {
        if (closed) break;
        lastEvent = Date.now();
        // The Port targets the exact document that registered, never a tab's new
        // document. Do not queue/retry delivery after disconnect or navigation.
        port.postMessage(event);
      }
    })().catch(() => {
      if (!closed) console.info(JSON.stringify({ component: 'rook.chrome', operation: 'webmcp.stream', outcome: 'disconnected' }));
    }).finally(close);
  };
  port.onMessage.addListener(receive);
  port.onDisconnect.addListener(close);
}
