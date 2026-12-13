// Resolve the schema library bundled with this copy of Harness (macOS desktop).
// User Cordis plugins live in the profile, outside the application's node_modules.
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
const resources = process.resourcesPath || join(dirname(process.execPath), '..', 'Resources');
const hostRequire = createRequire(join(resources, 'app.asar', 'dsh', 'package.json'));
const library = hostRequire('@deepseek-ai/schemastery');
const z = library.default || library;
const choices = ["05","06","11","12","19","35","39","40","42","45","original"];
export const Config = z.object({ skin: z.union(choices).default('06').volatile(), studio: z.string().default('').volatile() });
export function apply(ctx) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({auto:false}, ctx.fiber));
  });
}
