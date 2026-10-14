import { Plugin, Skill } from '@opencode/plugin';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { configuration } from '../../service/config.ts';

export default Plugin.define({
  id: 'rook',
  async setup(ctx) {
    let port;
    try { ({ port } = configuration()); }
    catch { throw new Error('Rook configuration invalid; check service settings'); }
    const guidance = `Rook environment service base URL: http://127.0.0.1:${port}\n\n${readFileSync(new URL('../rook-instructions.md', import.meta.url), 'utf8')}`;
    const path = fileURLToPath(new URL('../skills/rook/SKILL.md', import.meta.url));
    const content = readFileSync(path, 'utf8');
    const description = content.match(/^description: (.+)$/m)[1];
    const registrations = [];
    try {
      registrations.push(await ctx.skill.transform(editor => {
        // Do not silently replace a skill contributed by another source.
        if (editor.get('rook')) throw new Error('Rook skill ID already registered');
        editor.add({ id: Skill.ID.make('rook'), name: Skill.Name.make('rook'), description, path: Skill.Info.fields.path.make(path), content });
      }));
      const contribute = event => {
        if (!event.system.some(part => part.type === 'text' && part.text === guidance)) {
          event.system.push({ type: 'text', text: guidance });
        }
      };
      registrations.push(await ctx.session.hook('context', contribute));
      registrations.push(await ctx.session.hook('compaction', contribute));
    } catch (error) {
      await Promise.all(registrations.map(registration => registration.dispose()));
      throw error;
    }
    return async () => { await Promise.all(registrations.map(registration => registration.dispose())); };
  },
});
