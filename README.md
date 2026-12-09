# webMC-tinkers3

A browser-based Minecraft-style voxel game with Tinkers' Construct-inspired tools and crafting systems. It uses HTML Canvas/WebGL and plain JavaScript, with no build step required.

## Features

- Procedural block-based voxel world
- Entity and block interactions
- Save and load support
- Audio and UI systems
- Tinkers' Construct-inspired materials, tools, smeltery, work tables, JEI-style recipes, and commands
- Responsive full-window canvas rendering

### Controls

Controls are defined in the game's JavaScript and UI screens. Use the on-screen prompts and menus as the primary guide.

## Project Structure

- `index.html` — page shell, canvas elements, UI/input elements, and script loading order
- `js/assets.js` — embedded assets and resources
- `js/game.js` / `js/world.js` — core game and world logic
- `js/render.js` / `js/mesher.js` — rendering and voxel mesh generation
- `js/entity.js` / `js/blocks.js` — entities and block definitions
- `js/screens.js` / `js/ui.js` — menus and interface
- `js/audio.js` / `js/save.js` — audio and save/load support
- `js/tc/` — Tinkers' Construct-inspired content, recipes, GUI, commands, and world generation

## License

No license has been specified for this repository. All rights remain with the repository owner unless a license is added.
