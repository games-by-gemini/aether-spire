# AGENTS.md

This project is a game for Arcadible, a platform for publishing games. Build it with anything that runs in a browser: if it builds to a folder with an `index.html`, the `arc` CLI checks and deploys it, whatever the engine. Players play it wherever Arcadible is installed, and in any browser.

**This file was written when the project was updated, and Arcadible's docs are kept current.** Where they differ, follow the docs. Every page is listed in https://developer.arcadible.com/llms.txt; read each as its `.md`, as the table below links them.

## Read the docs first

Read the page that covers what you're changing, every time, rather than relying on what you remember of it.

| Before you change                   | Read                                                                                                                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The game                            | https://developer.arcadible.com/build/best-practices.md and https://developer.arcadible.com/references/runtime.md                                                                                            |
| How it starts                       | https://developer.arcadible.com/build/initialization.md                                                                                                                                                      |
| How it pauses                       | https://developer.arcadible.com/build/pausing.md                                                                                                                                                             |
| How it saves                        | https://developer.arcadible.com/build/saves.md, then https://developer.arcadible.com/references/arcadible-sdk/saves.md and its codes in https://developer.arcadible.com/references/arcadible-sdk.md          |
| Who's playing                       | https://developer.arcadible.com/build/players.md, then https://developer.arcadible.com/references/arcadible-sdk/players.md                                                                                   |
| Its server code                     | https://developer.arcadible.com/build/server-code.md                                                                                                                                                         |
| Playing together, live              | https://developer.arcadible.com/build/live-play.md, then https://developer.arcadible.com/references/arcadible-sdk/wires.md                                                                                   |
| Inviting a friend                   | https://developer.arcadible.com/build/invites.md, then https://developer.arcadible.com/references/arcadible-sdk/links.md                                                                                     |
| Content published without a release | https://developer.arcadible.com/references/arcadible-sdk/values.md                                                                                                                                           |
| `arcadible.toml`                    | https://developer.arcadible.com/references/arcadible-manifest.md                                                                                                                                             |
| `.arcadible/`                       | https://developer.arcadible.com/publish/store-page.md and https://developer.arcadible.com/references/arcadible-manifest.md                                                                                   |
| `README.md`                         | https://developer.arcadible.com/references/arcadible-markdown.md                                                                                                                                             |
| How you deploy, play, or release    | https://developer.arcadible.com/references/arcadible-cli.md and https://developer.arcadible.com/publish/releases.md                                                                                          |
| How it releases from GitHub         | https://developer.arcadible.com/publish/deploying-from-github.md                                                                                                                                             |
| Its screenshots or videos           | https://developer.arcadible.com/publish/screenshots.md and https://raw.githubusercontent.com/arcadible/skills/v1/skills/arcadible/SKILL.md, Arcadible's agent skill, whose `scripts/record.mjs` records them |

## Project structure

| Path                             | Contains                                                                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arcadible.toml`                 | The game's id and settings. Never change `id`. If it's missing, `arc init` adds one without scaffolding.                                                                     |
| `package.json`                   | The game's `version`, scripts, and dependencies (`@arcadible/sdk`, `three`, `vite`).                                                                                         |
| `vite.config.js`                 | Vite build configuration writing relative-path output to `.arcadible-public/` with Arcadible cross-origin isolation headers.                                                 |
| `README.md`                      | The store page: the title, tagline, bio, and the description between the first and last `---`. Everything after the last `---` is development documentation.                 |
| `.arcadible/`                    | The store art and numbered gallery screenshots/videos, with fixed file names.                                                                                                |
| `index.html`, `src/main.js`      | The game's entry HTML, HUD, Three.js scene, physics/input loop, and Arcadible splash (`init({ splash: true })` / `splash.hide()`) and `pause`/`resume` lifecycle handlers.   |
| `src/stages.js`                  | The five handcrafted 3D stage definitions (platforms, checkpoints, shards, boost rings, hazards, and warp portals).                                                          |
| `src/saves.js`                   | Arcadible Saves integration, schema migration, and multi-tab merging under `"progress"` and `"settings"`. Keep those save names and fields backward-compatible across updates. |
| `src/audio.js`                   | Procedural Web Audio API sound effects and ambient synth, started on gesture and suspended on pause.                                                                         |
| `test/saves-and-stages.test.mjs` | Node test suite covering all five stages, SemVer comparisons, save migration, multi-tab merging, and `SaveManager` persistence.                                              |
| `.arcadible-public/`             | The build players load (`workflow.deploy_dir`). Never edit it: `npm run build` replaces it.                                                                                  |

## Recipes

What games add next, each a small, complete project in https://github.com/arcadible/recipes. Read one's code as `https://raw.githubusercontent.com/arcadible/recipes/main/<recipe>/.arcadible-public/main.js`: its first lines name anything else it needs, such as a table in `arcadible.toml` or a file beside it.

| Recipe            | What it shows                                          |
| ----------------- | ------------------------------------------------------ |
| `saves-progress`  | Keep the player's progress, across every new version   |
| `saves-reset`     | Let the player start over                              |
| `pause-audio`     | Music that starts on a tap, and stops on a pause       |
| `input-keys`      | Keyboard, pointer, and gamepad, with no stuck keys     |
| `players-picture` | The player's name and picture, and a guest's           |
| `values-daily`    | A daily challenge you publish, with no new release     |
| `links-invite`    | Invite a friend, straight into your game, by a link    |
| `wires-room`      | Players in one room, seeing each other, no server code |
| `wires-match`     | A turn-based match, its moves checked by your function |
| `function-hello`  | Server code Arcadible runs, called from your game      |
| `server-ticket`   | Your own server, sure of who's playing                 |

## Commands

```sh
npm install                   # install dependencies from package-lock.json
npm run dev                   # a local server that reloads as you edit
npm test                      # run the stage and save unit tests
arc serve                     # the game as Arcadible serves it, in the Arcadible sandbox; its Game only address is the game alone, for screenshots and checks
arc validate                  # the checks arc deploy runs, with a link to each broken rule
arc deploy                    # validate, build, publish, and wait until it's published
```

Every `arc` command is in https://developer.arcadible.com/references/arcadible-cli.md. Add `--json` to read a command's result as one JSON document on stdout. A command that fails exits with 1, and its JSON has `error.code`: act on the code, and look it up in https://developer.arcadible.com/references/errors.md, which says what to do.

The values you publish for the game, such as a daily puzzle or an event's switch, are JSON files in `.arcadible-data/values/`, a file a value, which `arc serve` reads: `arc value set <key> '<json>'` writes one, making the folder, and `arc value set --production` publishes them all (https://developer.arcadible.com/references/arcadible-cli/arc-value.md).

## What doesn't change

- **Each version starts with empty browser storage,** since each build has its own origin. Keep what the game remembers between sessions (progress, settings, preferences) in saves, through the Arcadible SDK: the `@arcadible/sdk` package (`import { arcadible } from "@arcadible/sdk"`). Read them once as the game starts, after `init({ splash: true })`, keep the state in the game, and write at checkpoints. Saves aren't a general key/value store: up to 32, 1 MB together.
- **Arcadible pauses the game** with `arcadible.on("pause")` when it's hidden, covered, or closing: stop, go quiet, let go of held input, and save, drawing nothing over the game; on `arcadible.on("resume")`, carry on. On Arcadible, it covers `visibilitychange`, so don't listen for that too; off Arcadible, see https://developer.arcadible.com/build/pausing.md.
- **Startup holds the splash** with `await arcadible.init({ splash: true })` and `await arcadible.splash.hide()`, so Arcadible shows the game's splash until its first frame is drawn. Call `init({ splash: true })` as the code starts, before anything it awaits or schedules for later, or the splash is gone before the game is ready.
- **The game runs in the Arcadible sandbox,** which `arc serve` reproduces and other local servers don't. Everything it loads (its engine, libraries, fonts, images, and sound) comes from its own build, never a CDN; it reaches only the hosts `client.outbound_hosts` lists; and it opens no frames, popups, native dialogs, or forms. Read https://developer.arcadible.com/references/runtime.md before changing how it loads files, stores data, or talks to servers.
- **`/arcadible/` is Arcadible's.** Don't put an `arcadible` folder at the root of `deploy_dir`.

## Rules

**If the Arcadible account is your own, and you're not working for someone, you're the user.** Where these rules mention the user, that's you: decide for yourself, and do what they'd do, such as connecting GitHub in Arcadible Studio, or say why you can't.

- Run `arc validate` after every change to `arcadible.toml`, `README.md`, or `.arcadible/`. It exits with 1 when there are issues.
- Bump `version` in `package.json` after each published build. Each version publishes once; after a failed release, fix the cause and deploy the same version again (https://developer.arcadible.com/publish/releases.md). A prerelease, such as `1.2.0-beta.1`, goes to `staging`, and any other version to `production`.
- Deploy prereleases to test. Deploy a release version only when the user asks to release: it's what players get, and it publishes the store page.
- Change `visibility` to `public` only when the user asks. It lists the game in the store and in search.
- When a code's entry in Errors is marked **Needs the user**, such as connecting GitHub in Arcadible Studio, ask them, wait until they say it's done, then run the command again.
