import { createHash } from 'node:crypto';

// Shared builders for well-known agent-skills test inputs. Digests are computed
// over the exact raw bytes a fixture serves, so tests verify real integrity
// checks rather than a hash the probe could also have derived from the text.
export const discoverySchema = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';
export function digestOf(body: string | Uint8Array): string {
  return 'sha256:' + createHash('sha256').update(typeof body === 'string' ? Buffer.from(body, 'utf8') : body).digest('hex');
}
export function skillDocument(name: string, body = 'Do the documented thing.'): string {
  return `---\nname: ${name}\ndescription: Example ${name} skill.\n---\n\n# ${name}\n\n${body}\n`;
}
export interface IndexEntry { name: string; description: string; type: string; url: string; digest: string }
export function skillEntry(name: string, url: string, body: string | Uint8Array, type = 'skill-md'): IndexEntry {
  return { name, description: `Example ${name} skill.`, type, url, digest: digestOf(body) };
}
export function indexDocument(skills: unknown[], schema = discoverySchema): string {
  return JSON.stringify({ $schema: schema, skills });
}
