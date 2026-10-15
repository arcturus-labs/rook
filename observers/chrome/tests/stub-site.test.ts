import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { agentSkillsProbe } from '../src/agent-skills.js';
import { agentSkillsPath } from '../src/agent-skills-index.js';
import { probeContext } from '../src/fetching.js';
import { examples } from '../../../service/dev/seed.js';
import { skillData } from '../../../service/services/artifact/validation.js';
import { docsSkillFiles, rejected, serveStub, tarSkillFiles, zipSkillFiles, fixtureSkills } from './stub-site.js';

async function discover(base: string, path = '') {
  const logged: string[] = [];
  const capabilities = await agentSkillsProbe.run(base + path, probeContext(fetch, (event, outcome) => logged.push(outcome), { servicePort: 1, permitted: async () => true }));
  return { capabilities: capabilities as { type: 'skill'; files: Record<string, string> }[], logged };
}

test('the stub site publishes multi-file archives at three levels and excludes every rejected skill', async () => {
  const site = await serveStub();
  try {
    const root = await discover(site.base);
    assert.deepEqual(root.capabilities.map(capability => capability.files), [{ 'SKILL.md': fixtureSkills.root }, tarSkillFiles]);
    for (const name of Object.keys(rejected)) assert.equal(root.capabilities.some(capability => capability.files['SKILL.md']!.includes(`name: ${name}`)), false, name);
    assert.ok(site.requests.includes('/.well-known/agent-skills/bad-wrongtype.tar.gz'));
    for (const outcome of ['archive_unsafe', 'archive_binary_unsupported', 'archive_bomb', 'archive_unsupported', 'artifact_rejected', 'digest_mismatch']) assert.ok(root.logged.includes(outcome), outcome);
    const project = await discover(site.base, '/project/no-file');
    assert.deepEqual(project.capabilities.map(capability => capability.files), [{ 'SKILL.md': fixtureSkills.project }, zipSkillFiles]);
    const docs = await discover(site.base, '/docs');
    assert.deepEqual(docs.capabilities.map(capability => capability.files), [docsSkillFiles]);
    assert.ok(site.requests.includes('/' + agentSkillsPath));
  } finally { await site.close(); }
});
test('seed data is valid for the service and equals what extracting the stub site archives produces', () => {
  const demo = examples.find(example => example.environment_id === 'web:skills.example.test');
  assert.ok(demo && 'capabilities' in demo);
  const skills = (demo.capabilities as { type: string; files: Record<string, string> }[]).filter(capability => capability.type === 'skill').map(capability => capability.files);
  assert.deepEqual(skills, [tarSkillFiles, zipSkillFiles]);
  // Every seeded skill is something the environment API accepts.
  for (const example of examples) for (const capability of ('capabilities' in example ? example.capabilities : []) as { type: string; files?: Record<string, string> }[]) {
    if (capability.type === 'skill') assert.doesNotThrow(() => skillData(capability.files));
  }
});
