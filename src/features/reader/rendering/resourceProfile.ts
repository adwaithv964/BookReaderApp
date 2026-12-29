export interface HardwareHints {
  /** RAM in GiB reported by navigator.deviceMemory (when available). */
  readonly deviceMemoryGb?: number;
  /** Logical CPU cores reported by navigator.hardwareConcurrency. */
  readonly hardwareConcurrency?: number;
  /** Battery level in [0, 1] when Battery Status API is available. */
  readonly batteryLevel?: number;
  /** True when plugged into power. */
  readonly batteryCharging?: boolean;
}

export interface ReaderResourceBudget {
  readonly profile: 'low-power' | 'balanced';
  readonly maxCacheEntries: number;
  readonly maxCacheBytes: number;
  readonly maxDevicePixelRatio: number;
  readonly prefetchAdjacent: boolean;
}

export const LOW_POWER_RAM_THRESHOLD_GB = 3;
export const LOW_BATTERY_THRESHOLD = 0.25;

export const BALANCED_RESOURCE_BUDGET: ReaderResourceBudget = {
  profile: 'balanced',
  maxCacheEntries: 3, // visible page + +/-1 max
  maxCacheBytes: 24 * 1024 * 1024, // 24 MB RGBA ceiling
  maxDevicePixelRatio: 2,
  prefetchAdjacent: true,
};

export const LOW_POWER_RESOURCE_BUDGET: ReaderResourceBudget = {
  profile: 'low-power',
  maxCacheEntries: 2, // visible page + at most 1 cached page
  maxCacheBytes: 12 * 1024 * 1024, // 12 MB RGBA ceiling
  maxDevicePixelRatio: 1.5, // cuts GPU fill & bitmap RAM ~44% vs DPR 2
  prefetchAdjacent: false, // keep CPU idle during battery-constrained reading
};

/**
 * Selects a conservative RAM & battery budget based solely on standard,
 * permission-free browser hardware hints.
 */
export function resolveResourceBudget(
  hints: HardwareHints = {},
): ReaderResourceBudget {
  const lowRam =
    typeof hints.deviceMemoryGb === 'number' &&
    Number.isFinite(hints.deviceMemoryGb) &&
    hints.deviceMemoryGb <= LOW_POWER_RAM_THRESHOLD_GB;

  const lowCpu =
    typeof hints.hardwareConcurrency === 'number' &&
    Number.isFinite(hints.hardwareConcurrency) &&
    hints.hardwareConcurrency <= 2;

  const lowBattery =
    typeof hints.batteryLevel === 'number' &&
    Number.isFinite(hints.batteryLevel) &&
    hints.batteryLevel <= LOW_BATTERY_THRESHOLD &&
    hints.batteryCharging !== true;

  if (lowRam || lowCpu || lowBattery) {
    return LOW_POWER_RESOURCE_BUDGET;
  }
  return BALANCED_RESOURCE_BUDGET;
}

export function readSyncHardwareHints(): HardwareHints {
  if (typeof navigator === 'undefined') {
    return {};
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
  };
  return {
    deviceMemoryGb:
      typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    hardwareConcurrency:
      typeof nav.hardwareConcurrency === 'number'
        ? nav.hardwareConcurrency
        : undefined,
  };
}

export async function readFullHardwareHints(): Promise<HardwareHints> {
  const base = readSyncHardwareHints();
  if (typeof navigator === 'undefined') {
    return base;
  }
  const nav = navigator as Navigator & {
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
  };
  if (typeof nav.getBattery !== 'function') {
    return base;
  }
  try {
    const battery = await nav.getBattery();
    return {
      ...base,
      batteryLevel: battery.level,
      batteryCharging: battery.charging,
    };
  } catch {
    return base;
  }
}

/**
 * Schedules background prefetch work during browser idle time so active page
 * turns and scrolling stay responsive with minimal CPU wakeups.
 */
export function scheduleIdleWork(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  const win = window as Window & {
    requestIdleCallback?: (
      cb: () => void,
      opts?: { timeout: number },
    ) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(callback, { timeout: 600 });
    return () => {
      win.cancelIdleCallback?.(id);
    };
  }

  const timer = window.setTimeout(callback, 180);
  return () => {
    window.clearTimeout(timer);
  };
}
