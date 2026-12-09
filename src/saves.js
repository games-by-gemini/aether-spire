import { arcadible, isArcadibleError } from "@arcadible/sdk";

const PROGRESS_KEY = "progress";
const SETTINGS_KEY = "settings";
const SCHEMA_VERSION = 1;

export function parseSemver(version) {
  if (!version || typeof version !== "string") return null;
  const match = version.trim().match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || null,
  };
}

function comparePrerelease(preA, preB) {
  const partsA = preA.split(".");
  const partsB = preB.split(".");
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    if (i >= partsA.length) return -1;
    if (i >= partsB.length) return 1;
    const idA = partsA[i];
    const idB = partsB[i];
    if (idA === idB) continue;
    const numA = /^\d+$/.test(idA);
    const numB = /^\d+$/.test(idB);
    if (numA && numB) return Number(idA) > Number(idB) ? 1 : -1;
    if (numA !== numB) return numA ? -1 : 1;
    return idA > idB ? 1 : -1;
  }
  return 0;
}

// Returns true if versionA is strictly newer than versionB according to SemVer.
export function isNewer(versionA, versionB) {
  const a = parseSemver(versionA);
  const b = parseSemver(versionB);
  if (!a || !b) return false;
  if (a.major !== b.major) return a.major > b.major;
  if (a.minor !== b.minor) return a.minor > b.minor;
  if (a.patch !== b.patch) return a.patch > b.patch;
  if (!a.prerelease && b.prerelease) return true;
  if (a.prerelease && !b.prerelease) return false;
  if (a.prerelease && b.prerelease) return comparePrerelease(a.prerelease, b.prerelease) > 0;
  return false;
}

export function createDefaultProgress() {
  return {
    schemaVersion: SCHEMA_VERSION,
    currentStage: 1,
    currentCheckpoint: 0,
    currentStageShards: [],
    currentStageElapsed: 0,
    unlockedStage: 1,
    completedStages: {},
    totalShards: 0,
    totalResets: 0,
    updatedAt: Date.now(),
  };
}

export function migrateProgress(raw) {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== "object") return base;

  const currentStage = Math.max(
    1,
    Math.min(5, Number(raw.currentStage ?? raw.stage ?? raw.level ?? 1) || 1)
  );
  const unlockedStage = Math.max(
    currentStage,
    Math.min(5, Number(raw.unlockedStage ?? raw.maxStage ?? currentStage) || currentStage)
  );
  const currentCheckpoint = Math.max(0, Number(raw.currentCheckpoint ?? raw.checkpoint ?? 0) || 0);
  const currentStageShards = Array.isArray(raw.currentStageShards)
    ? raw.currentStageShards.filter((id) => typeof id === "number")
    : [];
  const currentStageElapsed = Math.max(0, Number(raw.currentStageElapsed) || 0);

  const completedStages = {};
  if (raw.completedStages && typeof raw.completedStages === "object") {
    for (const [k, val] of Object.entries(raw.completedStages)) {
      const stNum = Number(k);
      if (stNum >= 1 && stNum <= 5 && val && typeof val === "object") {
        completedStages[stNum] = {
          bestTime: Math.max(0, Number(val.bestTime) || 0),
          shardsCollected: Math.max(0, Number(val.shardsCollected) || 0),
          totalShards: Math.max(0, Number(val.totalShards) || 0),
          stars: Math.max(1, Math.min(3, Number(val.stars) || 1)),
          completions: Math.max(1, Number(val.completions) || 1),
        };
      }
    }
  }

  let computedTotalShards = Number(raw.totalShards) || 0;
  let sumCompletedShards = 0;
  for (const rec of Object.values(completedStages)) {
    sumCompletedShards += rec.shardsCollected;
  }
  computedTotalShards = Math.max(computedTotalShards, sumCompletedShards);

  return {
    schemaVersion: SCHEMA_VERSION,
    currentStage,
    currentCheckpoint,
    currentStageShards,
    currentStageElapsed,
    unlockedStage,
    completedStages,
    totalShards: computedTotalShards,
    totalResets: Math.max(0, Number(raw.totalResets) || 0),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

// Safely merges an existing stored save (e.g. from another open tab) with local updates
// so unlocked stages, best times, stars, and shard records never regress.
export function mergeProgress(olderOrOtherTab, latestLocal) {
  if (!olderOrOtherTab) return migrateProgress(latestLocal);
  const a = migrateProgress(olderOrOtherTab);
  const b = migrateProgress(latestLocal);

  const mergedCompleted = { ...a.completedStages };
  for (const [stageId, record] of Object.entries(b.completedStages)) {
    const prev = mergedCompleted[stageId];
    if (!prev) {
      mergedCompleted[stageId] = { ...record };
    } else {
      mergedCompleted[stageId] = {
        bestTime:
          prev.bestTime > 0 && record.bestTime > 0
            ? Math.min(prev.bestTime, record.bestTime)
            : Math.max(prev.bestTime, record.bestTime),
        shardsCollected: Math.max(prev.shardsCollected, record.shardsCollected),
        totalShards: Math.max(prev.totalShards, record.totalShards),
        stars: Math.max(prev.stars, record.stars),
        completions: Math.max(prev.completions, record.completions),
      };
    }
  }

  return {
    ...b,
    unlockedStage: Math.max(a.unlockedStage, b.unlockedStage),
    completedStages: mergedCompleted,
    totalShards: Math.max(a.totalShards, b.totalShards),
    totalResets: Math.max(a.totalResets, b.totalResets),
    updatedAt: Date.now(),
  };
}

export class SaveManager {
  constructor(sdk = arcadible) {
    this.sdk = sdk;
    this.ready = false;
    this.where = "game";
    this.build = null;
    this.player = null;
    this.loadError = null;
    this.fromNewerVersion = false;
    this.newerVersionString = null;
    this.progress = createDefaultProgress();
    this.settings = { muted: false, cameraSensitivity: 1.0 };
    this.hadExistingSave = false;
    this.onStatusChange = null;
    this._writeChain = Promise.resolve();
  }

  notify(status) {
    if (typeof this.onStatusChange === "function") {
      this.onStatusChange(status);
    }
  }

  async init(options) {
    if (options || this.sdk.build === undefined) {
      await this.sdk.init(options);
    }
    this.ready = true;
    this.where = this.sdk.saves.where || "game";
    this.build = this.sdk.build || null;
    this.player = this.sdk.players?.primary ?? null;

    await this.loadSettings();
    return await this.loadProgress();
  }

  async loadSettings() {
    try {
      const raw = await this.sdk.saves.read(SETTINGS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        this.settings = {
          muted: Boolean(parsed.muted),
          cameraSensitivity: Number(parsed.cameraSensitivity) || 1.0,
        };
      }
    } catch {
      // Settings fallback silently per Arcadible best practices
    }
  }

  async saveSettings(partial) {
    this.settings = { ...this.settings, ...partial };
    try {
      await this.sdk.saves.write(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore settings write failure
    }
  }

  async loadProgress() {
    this.loadError = null;
    try {
      const rawStr = await this.sdk.saves.read(PROGRESS_KEY);
      let info = null;
      if (rawStr !== null) {
        info = await this.sdk.saves.info(PROGRESS_KEY);
      }

      if (info?.version && this.build?.version && isNewer(info.version, this.build.version)) {
        this.fromNewerVersion = true;
        this.newerVersionString = info.version;
      } else {
        this.fromNewerVersion = false;
        this.newerVersionString = null;
      }

      if (rawStr !== null) {
        this.hadExistingSave = true;
        const parsed = JSON.parse(rawStr);
        this.progress = migrateProgress(parsed);
      } else {
        this.hadExistingSave = false;
        this.progress = createDefaultProgress();
      }
      return { ok: true, progress: this.progress, hadExistingSave: this.hadExistingSave };
    } catch (err) {
      const code = err?.code || "unavailable";
      const retry = isArcadibleError(err) ? err.retry : "later";
      this.loadError = {
        code,
        retry,
        message: err?.message || "Saves could not be reached. Retry before saving over progress.",
      };
      this.notify({ type: "error", code, retry, message: this.loadError.message });
      return { ok: false, error: this.loadError, progress: this.progress };
    }
  }

  writeProgress(patch = {}) {
    const task = () => this._performWriteProgress(patch);
    const next = this._writeChain.then(task, task);
    this._writeChain = next.catch(() => {});
    return next;
  }

  async _performWriteProgress(patch = {}) {
    // Never overwrite a player's progress if the initial load failed
    if (this.loadError) {
      return { ok: false, skipped: "load_error" };
    }

    // Read before write via Arcadible Saves to merge multi-tab state and guard newer versions
    let latestSynced = null;
    if (this.ready) {
      try {
        const existingStr = await this.sdk.saves.read(PROGRESS_KEY);
        if (existingStr !== null) {
          const info = await this.sdk.saves.info(PROGRESS_KEY);
          if (info?.version && this.build?.version && isNewer(info.version, this.build.version)) {
            this.fromNewerVersion = true;
            this.newerVersionString = info.version;
          }
          latestSynced = JSON.parse(existingStr);
        }
      } catch {
        // Proceed with in-memory progress if pre-write read fails transiently
      }
    }

    const updatedLocal = migrateProgress({
      ...this.progress,
      ...patch,
      updatedAt: Date.now(),
    });
    this.progress = mergeProgress(latestSynced, updatedLocal);

    if (this.fromNewerVersion) {
      this.notify({
        type: "newer_version",
        message: `Save belongs to newer version v${this.newerVersionString}; playing without overwriting.`,
      });
      return { ok: false, skipped: "newer_version" };
    }

    const payload = JSON.stringify(this.progress);
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await this.sdk.saves.write(PROGRESS_KEY, payload);
        this.notify({ type: "saved", progress: this.progress });
        return { ok: true, progress: this.progress };
      } catch (err) {
        const code = err?.code || "unavailable";
        const shouldRetryNow = isArcadibleError(err)
          ? err.retry === "yes"
          : code === "busy" || code === "unavailable";
        if (shouldRetryNow && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        this.notify({
          type: "save_warning",
          code,
          message:
            code === "full" || code === "too_large"
              ? "Device save storage is full."
              : "Could not save right now; will retry at next checkpoint.",
        });
        return { ok: false, code };
      }
    }
  }

  resetProgress() {
    const task = async () => {
      if (this.loadError) {
        return { ok: false, skipped: "load_error" };
      }
      if (this.fromNewerVersion) {
        return { ok: false, skipped: "newer_version" };
      }
      try {
        await this.sdk.saves.remove(PROGRESS_KEY);
        this.progress = createDefaultProgress();
        this.hadExistingSave = false;
        this.notify({ type: "saved", progress: this.progress });
        return { ok: true, progress: this.progress };
      } catch (err) {
        const code = err?.code || "unavailable";
        this.notify({
          type: "save_warning",
          code,
          message: "Could not reset progress right now.",
        });
        return { ok: false, code };
      }
    };
    const next = this._writeChain.then(task, task);
    this._writeChain = next.catch(() => {});
    return next;
  }
}
