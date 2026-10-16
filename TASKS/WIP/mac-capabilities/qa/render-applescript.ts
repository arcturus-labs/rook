// Reads service detail capability JSON on stdin and prints the deterministic
// service rendering of the generated SKILL.md for byte comparison with disk.
import { readFileSync } from 'node:fs';
import { appleScriptBundle, renderAppleScriptSkill } from '../../../../service/services/artifact/applescript.ts';
const { environment_id, capability } = JSON.parse(readFileSync(0, 'utf8'));
const bundle = appleScriptBundle({ type: 'applescript', application_name: capability.application_name, sources: capability.sources });
process.stdout.write(renderAppleScriptSkill(bundle, environment_id)['SKILL.md']);
