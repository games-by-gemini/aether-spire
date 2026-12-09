import assert from "node:assert/strict";
import { arcadible } from "@arcadible/sdk";
import { STAGES } from "../src/stages.js";
import {
  parseSemver,
  isNewer,
  createDefaultProgress,
  migrateProgress,
  mergeProgress,
  SaveManager,
} from "../src/saves.js";

function makeFakeSdk({
  initialSaves = {},
  buildVersion = "1.1.1",
  where = "game",
  failRead = null,
  failWrites = [],
} = {}) {
  const store = new Map();
  for (const [name, entry] of Object.entries(initialSaves)) {
    store.set(name, {
      data: typeof entry === "string" ? entry : JSON.stringify(entry.data),
      version: entry.version ?? "1.0.0",
      savedAt: entry.savedAt ?? "2026-11-04T03:38:00.000Z",
    });
  }
  let writeCall = 0;

  return {
    store,
    sdk: {
      version: "1.7.5",
      build: buildVersion ? { version: buildVersion, channel: "production" } : null,
      players: { primary: { id: "p_1", guest: false, name: "Gemini" } },
      async init() {},
      saves: {
        where,
        async read(name) {
          if (failRead) throw failRead;
          return store.has(name) ? store.get(name).data : null;
        },
        async info(name) {
          if (failRead) throw failRead;
          if (!store.has(name)) return null;
          const item = store.get(name);
          return { name, version: item.version, savedAt: item.savedAt };
        },
        async write(name, data) {
          const failure = failWrites[writeCall++];
          if (failure) throw failure;
          const info = {
            name,
            version: buildVersion,
            savedAt: new Date().toISOString(),
          };
          store.set(name, { data, version: info.version, savedAt: info.savedAt });
          return info;
        },
        async remove(name) {
          store.delete(name);
        },
      },
    },
  };
}

function makeArcadibleError(code, retry, message = code) {
  const err = new Error(message);
  err.name = "ArcadibleError";
  err.code = code;
  err.retry = retry;
  return err;
}

async function runTests() {
  // 0. Verify @arcadible/sdk 1.7.5
  assert.equal(arcadible.version, "1.7.5");
  assert.equal(typeof arcadible.init, "function");
  assert.equal(typeof arcadible.on, "function");
  assert.equal(typeof arcadible.splash?.hide, "function");
  console.log("PASS: @arcadible/sdk 1.7.5 exports verified");

  // 1. STAGES validation
  assert.equal(STAGES.length, 5);
  const ids = new Set();
  for (const stage of STAGES) {
    ids.add(stage.id);
    assert.ok(stage.name.length > 0);
    assert.ok(stage.checkpoints.length >= 2, `Stage ${stage.id} must have at least 2 checkpoints`);
    assert.ok(stage.platforms.length >= 6, `Stage ${stage.id} must have at least 6 platforms`);
    assert.ok(stage.shards.length >= 5, `Stage ${stage.id} must have at least 5 shards`);
    assert.ok(stage.portal && typeof stage.portal.z === "number");
  }
  assert.deepEqual([...ids], [1, 2, 3, 4, 5]);
  console.log("PASS: 5 3D stages validated");

  // 2. SemVer comparison (including numeric multi-digit prereleases)
  assert.equal(isNewer("1.0.0", "0.1.0-beta.1"), true);
  assert.equal(isNewer("1.0.0", "1.0.0-beta.1"), true);
  assert.equal(isNewer("1.0.0-beta.1", "1.0.0"), false);
  assert.equal(isNewer("1.1.0-beta.10", "1.1.0-beta.2"), true);
  assert.equal(isNewer("1.1.0-beta.2", "1.1.0-beta.10"), false);
  assert.equal(isNewer("1.2.0", "1.1.9"), true);
  assert.equal(isNewer("1.0.0", "1.0.0"), false);
  assert.deepEqual(parseSemver("1.2.3-beta.4"), {
    major: 1,
    minor: 2,
    patch: 3,
    prerelease: "beta.4",
  });
  console.log("PASS: SemVer version comparison validated");

  // 3. Migration & multi-tab merging
  const def = createDefaultProgress();
  assert.equal(def.currentStage, 1);
  assert.equal(def.currentCheckpoint, 0);
  assert.equal(def.unlockedStage, 1);

  const migrated = migrateProgress({
    level: 3,
    checkpoint: 2,
    currentStageShards: [301, 302],
    completedStages: {
      1: { bestTime: 24.5, shardsCollected: 5, totalShards: 5, stars: 3, completions: 2 },
      2: { bestTime: 33.1, shardsCollected: 4, totalShards: 6, stars: 2, completions: 1 },
    },
  });
  assert.equal(migrated.currentStage, 3);
  assert.equal(migrated.unlockedStage, 3);
  assert.equal(migrated.currentCheckpoint, 2);
  assert.deepEqual(migrated.currentStageShards, [301, 302]);

  const tabA = migrateProgress({
    currentStage: 4,
    unlockedStage: 4,
    completedStages: {
      2: { bestTime: 35.0, shardsCollected: 4, totalShards: 6, stars: 2, completions: 1 },
    },
  });
  const tabB = migrateProgress({
    currentStage: 2,
    unlockedStage: 2,
    completedStages: {
      2: { bestTime: 29.8, shardsCollected: 6, totalShards: 6, stars: 3, completions: 2 },
    },
  });
  const merged = mergeProgress(tabA, tabB);
  assert.equal(merged.unlockedStage, 4);
  assert.equal(merged.completedStages[2].bestTime, 29.8);
  assert.equal(merged.completedStages[2].stars, 3);
  console.log("PASS: Save migration and multi-tab merging validated");

  // 4. End-to-end SaveManager persistence with real @arcadible/sdk 1.7.5 standalone bus
  const mgr1 = new SaveManager();
  await mgr1.init();
  await mgr1.writeProgress({
    currentStage: 3,
    currentCheckpoint: 1,
    currentStageShards: [301, 302, 303],
    unlockedStage: 3,
    completedStages: {
      1: { bestTime: 22.1, shardsCollected: 5, totalShards: 5, stars: 3, completions: 1 },
      2: { bestTime: 31.4, shardsCollected: 5, totalShards: 6, stars: 2, completions: 1 },
    },
  });

  const mgr2 = new SaveManager();
  const res = await mgr2.init();
  assert.equal(res.ok, true);
  assert.equal(res.hadExistingSave, true);
  assert.equal(mgr2.progress.currentStage, 3);
  assert.equal(mgr2.progress.currentCheckpoint, 1);
  assert.deepEqual(mgr2.progress.currentStageShards, [301, 302, 303]);
  assert.equal(mgr2.progress.unlockedStage, 3);
  assert.equal(mgr2.progress.completedStages[1].stars, 3);
  console.log("PASS: Real @arcadible/sdk 1.7.5 SaveManager persistence validated");

  // 5. v1.0.0 & v1.1.0 -> v1.1.1 backward compatibility & async multi-tab merge
  const v100Save = {
    schemaVersion: 1,
    currentStage: 4,
    currentCheckpoint: 2,
    currentStageShards: [401, 404],
    currentStageElapsed: 42.6,
    unlockedStage: 4,
    completedStages: {
      1: { bestTime: 21.0, shardsCollected: 5, totalShards: 5, stars: 3, completions: 3 },
      2: { bestTime: 30.2, shardsCollected: 6, totalShards: 6, stars: 3, completions: 1 },
      3: { bestTime: 38.5, shardsCollected: 5, totalShards: 7, stars: 2, completions: 1 },
    },
    totalShards: 16,
    totalResets: 4,
    updatedAt: 1762227517000,
  };
  const { sdk: v111Sdk, store: v111Store } = makeFakeSdk({
    initialSaves: {
      progress: { data: v100Save, version: "1.1.0" },
      settings: { data: { muted: true, cameraSensitivity: 1.25 }, version: "1.0.0" },
    },
    buildVersion: "1.1.1",
  });
  const upgradedMgr = new SaveManager(v111Sdk);
  const upRes = await upgradedMgr.init();
  assert.equal(upRes.ok, true);
  assert.equal(upRes.hadExistingSave, true);
  assert.equal(upgradedMgr.fromNewerVersion, false);
  assert.equal(upgradedMgr.settings.muted, true);
  assert.equal(upgradedMgr.progress.currentStage, 4);
  assert.equal(upgradedMgr.progress.currentCheckpoint, 2);
  assert.equal(upgradedMgr.progress.unlockedStage, 4);
  assert.equal(upgradedMgr.progress.completedStages[2].stars, 3);

  // Simulate another tab unlocking stage 5 while this tab writes stage 4 checkpoint 2
  v111Store.set("progress", {
    data: JSON.stringify({ ...v100Save, unlockedStage: 5 }),
    version: "1.1.1",
    savedAt: new Date().toISOString(),
  });
  const writeMerged = await upgradedMgr.writeProgress({ currentCheckpoint: 2 });
  assert.equal(writeMerged.ok, true);
  assert.equal(upgradedMgr.progress.unlockedStage, 5);
  console.log("PASS: v1.0.0 & v1.1.0 -> v1.1.1 save compatibility & async multi-tab merge validated");

  // 6. Newer-version guard, 1.7.5 unanswered play-page load-error guard, ArcadibleError.retry, and resetProgress()
  const { sdk: newerSdk } = makeFakeSdk({
    initialSaves: { progress: { data: v100Save, version: "2.0.0" } },
    buildVersion: "1.1.1",
  });
  const newerMgr = new SaveManager(newerSdk);
  await newerMgr.init();
  assert.equal(newerMgr.fromNewerVersion, true);
  const newerWrite = await newerMgr.writeProgress({ currentStage: 1 });
  assert.equal(newerWrite.ok, false);
  assert.equal(newerWrite.skipped, "newer_version");

  const { sdk: failReadSdk } = makeFakeSdk({
    buildVersion: null,
    where: null,
    failRead: makeArcadibleError(
      "unavailable",
      "yes",
      "The play page didn't answer; reload the game."
    ),
  });
  const failReadMgr = new SaveManager(failReadSdk);
  const failReadRes = await failReadMgr.init();
  assert.equal(failReadRes.ok, false);
  assert.equal(failReadMgr.where, "game");
  assert.equal(failReadMgr.loadError?.code, "unavailable");
  assert.equal(failReadMgr.loadError?.retry, "yes");
  const skippedWrite = await failReadMgr.writeProgress({ currentStage: 2 });
  assert.equal(skippedWrite.ok, false);
  assert.equal(skippedWrite.skipped, "load_error");

  const { sdk: retrySdk } = makeFakeSdk({
    failWrites: [makeArcadibleError("busy", "yes", "Busy")],
  });
  const retryMgr = new SaveManager(retrySdk);
  await retryMgr.init();
  const retried = await retryMgr.writeProgress({ currentStage: 2, unlockedStage: 2 });
  assert.equal(retried.ok, true);

  const resetRes = await retryMgr.resetProgress();
  assert.equal(resetRes.ok, true);
  assert.equal(retryMgr.progress.currentStage, 1);
  assert.equal(retryMgr.progress.unlockedStage, 1);
  console.log("PASS: Newer-version guard, load-error guard, retry='yes', and resetProgress validated");
}

await runTests();
