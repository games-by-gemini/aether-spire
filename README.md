![Aether Spire banner](.arcadible/banner.png)

# Aether Spire

## Ascend five 3D sky stages.

Roll, double-jump, and dash a luminous sphere across five 3D stages. Every checkpoint, shard, and stage unlock saves automatically so you carry on right where you left off.

---

Welcome to **Aether Spire**, an original 3D action-platformer built for Arcadible. Pilot the **Aether Sphere** through a vertical gauntlet of five handcrafted 3D stages suspended in deep space, featuring moving void ferries, high-velocity boost conduits, rotating plasma beams, and glowing Aether Shards.

![Ascending through the 3D stages of Aether Spire](.arcadible/gallery/ascension_gameplay.mp4 "Real-time 3D platforming across Prism Causeway, Kinetic Foundry, and Laser Sanctum")

### Five Handcrafted 3D Stages

1. **Stage 1 — Prism Causeway:** Awaken the Aether Sphere, master aerial double-jumps and pulse dashes, and cross oscillating sky-bridges to the Resonance Warp Gate.
2. **Stage 2 — Kinetic Foundry:** Time rotating pendulum sweepers and launch across chasm gaps on high-velocity boost conduits.
3. **Stage 3 — Laser Sanctum:** Weave between counter-rotating plasma beams, angled launch pads, and elevated emerald relays.
4. **Stage 4 — Orbital Conduit:** Ride cross-axis void ferries and chain vertical boost rings high above the abyss.
5. **Stage 5 — Crown of the Spire:** Conquer the final celestial gauntlet and ignite the Apex Core at the summit.

![Automatic Checkpoint and Stage Saves](.arcadible/gallery/checkpoint_saves.mp4 "Seamless stage and checkpoint persistence powered by Arcadible Saves")

### Seamless Progress with Arcadible Saves

- **Carry On Where You Left Off:** Every time you activate a **Checkpoint Beacon**, collect an **Aether Shard**, or enter a **Warp Portal** to clear a stage, your exact stage, checkpoint position, unlocked stages, star ratings, and best times are saved with Arcadible Saves.
- **Cross-Update and Multi-Tab Safe:** Progress carries forward automatically across game updates, merges unlocked stages safely across tabs, and pauses and saves automatically whenever the game is backgrounded.

### Controls

- **Keyboard:** W, A, S, D or Arrow Keys to roll, Space to jump and double-jump, Shift or E to pulse dash, R to respawn at checkpoint, M to toggle audio, P or Escape for Stage Select, 1 to 5 to jump to unlocked stages (drag with a mouse or trackpad to orbit the 3D camera).
- **Gamepad:** Left Stick to move, Right Stick to orbit camera, South button to jump, East or West button to dash, Start for Stage Select.
- **Touch:** Virtual left joystick to steer, drag on the view to orbit the camera, and dedicated JUMP and DASH buttons on the right.

---

## Develop

The game is built with [Three.js](https://threejs.org/docs/), [Vite](https://vite.dev), and [`@arcadible/sdk`](https://developer.arcadible.com/references/arcadible-sdk), into `.arcadible-public/`.

```sh
npm install
npm run dev     # a local server that reloads as you edit
npm test        # run the stage and save unit tests
arc serve       # the game as Arcadible serves it, in the Arcadible sandbox
arc validate    # check the manifest, README, and store art
arc deploy      # validate, build, publish, and wait until it's published
```

`package.json` holds the game's `version` and `build` script (`vite build`). A prerelease version (such as `1.1.0-beta.1`) deploys to `staging`, and a release version (such as `1.1.0`) deploys to `production` and updates the store page. With the repository connected in [Arcadible Studio](https://studio.arcadible.com), `arc deploy git` tags a release (`arcadible/release/v<version>`) for `.github/workflows/arcadible-release.yml` to build and publish from GitHub Actions.

The values you publish for the game, such as a daily puzzle or an event's switch, are JSON files in `.arcadible-data/values/`, which `arc serve` reads: `arc value set` writes one, making the folder, and publishes them with `--production` or `--staging` ([arc value](https://developer.arcadible.com/references/arcadible-cli/arc-value)).

### References

- [Arcadible SDK](https://developer.arcadible.com/references/arcadible-sdk)
  - [Initialization & Splash](https://developer.arcadible.com/build/initialization)
  - [Pausing](https://developer.arcadible.com/build/pausing)
  - [Saves](https://developer.arcadible.com/build/saves)
- [Arcadible Manifest](https://developer.arcadible.com/references/arcadible-manifest)
  - [game.title](https://developer.arcadible.com/references/arcadible-manifest#game.title)
  - [game.tagline](https://developer.arcadible.com/references/arcadible-manifest#game.tagline)
  - [game.bio](https://developer.arcadible.com/references/arcadible-manifest#game.bio)
  - [game.description](https://developer.arcadible.com/references/arcadible-manifest#game.description)
  - [game.gallery](https://developer.arcadible.com/references/arcadible-manifest#game.gallery)
- [Deploying from GitHub](https://developer.arcadible.com/publish/deploying-from-github)
