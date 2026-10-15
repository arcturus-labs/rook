import { serveStub } from './stub-site.js';

export { fixtureSkills, tarSkillFiles, zipSkillFiles, docsSkillFiles, rejected } from './stub-site.js';
// The hermetic browser fixture is the shared stub site on an ephemeral port;
// the request log is the evidence of what discovery did and did not fetch.
export const fixture = () => serveStub();
