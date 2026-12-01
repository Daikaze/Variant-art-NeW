from pathlib import Path
base=Path("source/token-variants")
hud=base/"applications/tokenHUD.js"
s=hud.read_text()
needle="                // Parse directory flag and include the images"
assert s.count(needle)==1
s=s.replace(needle,"""                // Averis: explicitly imported variants, shared with HUD-authorized users.
                if (FULL_ACCESS || PARTIAL_ACCESS) {
                    const imported = tokenActor.getFlag('token-variants', 'averisFoldersV1')?.imports;
                    if (Array.isArray(imported)) {
                        for (const variant of imported) {
                            if (typeof variant?.path === 'string' && typeof variant?.name === 'string' &&
                                (isImage(variant.path) || isVideo(variant.path))) {
                                pushImage({ path: decodeURISafely(variant.path), name: variant.name });
                            }
                        }
                    }
                }

"""+needle)
hud.write_text(s)
entry=base/"token-variants.mjs"
s=entry.read_text()
s="import { renderPalette as renderAverisPalette } from './applications/tokenHUD.js';\n"+s
needle="    const api = {"
assert s.count(needle)==1
s=s.replace(needle,needle+"\n        renderAverisPalette,")
entry.write_text(s)
