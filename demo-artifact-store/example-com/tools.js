// Rook injectable WebMCP package for https://example.com/ (a page that publishes nothing itself).
// Package contract: the body of an async function over `signal`; every tool is registered
// under that signal, the script resolves once registered and throws on failure, and tool
// names carry the `example_` prefix.
if (location.hostname !== 'example.com') throw new Error('Inject on example.com.');
if (!document.modelContext?.registerTool) throw new Error('Native WebMCP is unavailable.');
const paragraph = () => document.querySelector('p') ?? (() => { throw new Error('The page has no paragraph.'); })();
await document.modelContext.registerTool({
  name: 'example_get_text', description: 'Read the page\'s paragraph text.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true },
  execute: () => ({ text: paragraph().textContent }),
}, { signal });
await document.modelContext.registerTool({
  name: 'example_set_text', description: 'Change the visible paragraph text (undone by reloading the page).',
  inputSchema: { type: 'object', required: ['text'], additionalProperties: false, properties: { text: { type: 'string', minLength: 1, maxLength: 500 } } },
  execute: ({ text }) => { paragraph().textContent = text; return { text: paragraph().textContent }; },
}, { signal });
