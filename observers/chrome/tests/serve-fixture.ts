import { fixture } from './fixture.js';
const site = await fixture();
console.log(site.base);
process.on('SIGINT', () => { void site.close().then(() => process.exit()); });
process.on('SIGTERM', () => { void site.close().then(() => process.exit()); });
