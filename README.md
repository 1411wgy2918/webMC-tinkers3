# webMC-tinkers3

A browser-based Minecraft-style voxel game with Tinkers' Construct-inspired tools and crafting systems. It uses HTML Canvas/WebGL and plain JavaScript, with no build step required.

## Features

- Procedural block-based voxel world
- Entity and block interactions
- Save and load support
- Audio and UI systems
- Tinkers' Construct-inspired materials, tools, smeltery, work tables, JEI-style recipes, and commands
- Responsive full-window canvas rendering

## Getting Started

### Run locally

Because the project uses browser resources and modules-free JavaScript, serve the repository with a local web server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a modern browser.

On Windows, you can use the same command if Python is installed, or install a simple static-server package such as `npx serve`.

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

## Development

Edit the files under `js/` and refresh the browser to test changes. JavaScript files are loaded explicitly in `index.html`, so new scripts must be added to the page unless loaded from existing modules.

## License

No license has been specified for this repository. All rights remain with the repository owner unless a license is added.
