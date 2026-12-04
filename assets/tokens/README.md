# Preset token images

Drop image files in this folder to give presets a **standard token image**.
When you add a preset to the map (Bestiary → "Add to map", or the sidebar
preset menu), the app looks here for a matching image and uses it as the
token's portrait automatically. If no matching file is found, the token
falls back to its plain coloured swatch as before.

## Naming convention

Put files in **this folder** (`assets/tokens/`) - not the top-level
`assets/` folder. Name the file after the preset. Lowercase with spaces and
punctuation replaced by underscores is the canonical form, but the app now
also accepts the preset's **displayed name as-is** (so `Robin.jpg` works as
well as `robin.png`) and the preset's internal id.

| Preset            | File name (any of)                            |
| ----------------- | --------------------------------------------- |
| Goblin            | `goblin.png` · `Goblin.png`                   |
| Wolf              | `wolf.png` · `Wolf.png`                        |
| Reinforced Door   | `reinforced_door.png` · `Reinforced_Door.png` |
| Robin             | `robin.png` · `Robin.png`                     |
| Blue Tit          | `blue_tit.png` · `Blue_Tit.png`               |
| Ant Queen (Young) | `ant_queen_young.png`                         |

Supported extensions (checked in this order): **`.png`, `.webp`, `.jpg`,
`.jpeg`, `.gif`**. PNG with transparency works best for tokens.

## Notes

- Square images look best (tokens are round-cropped).
- These paths are tiny to sync, so players see the same images without the
  large file transfers that uploaded/pasted portraits require - every player
  loads the image from their own copy of the deployed site.
- The match is resolved the moment you instantiate a preset. If you add a new
  image while the app is open, reload the page to pick it up.
- You can still override any token's image by uploading one in the editor;
  an explicit upload always wins over the folder image.
