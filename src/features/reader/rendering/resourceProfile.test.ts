import { describe, expect, it, vi } from 'vitest';
import {
  BALANCED_RESOURCE_BUDGET,
  LOW_POWER_RESOURCE_BUDGET,
  resolveResourceBudget,
  scheduleIdleWork,
} from './resourceProfile';

describe('resolveResourceBudget (RAM & battery tuning)', () => {
  it('uses balanced conservative defaults when hardware hints are missing', () => {
    const budget = resolveResourceBudget({});
    expect(budget).toEqual(BALANCED_RESOURCE_BUDGET);
    expect(budget.maxCacheEntries).toBeLessThanOrEqual(3);
    expect(budget.maxCacheBytes).toBeLessThanOrEqual(24 * 1024 * 1024);
  });

  it('switches to low-power profile on low RAM devices', () => {
    expect(resolveResourceBudget({ deviceMemoryGb: 2 })).toEqual(
      LOW_POWER_RESOURCE_BUDGET,
    );
    expect(resolveResourceBudget({ deviceMemoryGb: 3 })).toEqual(
      LOW_POWER_RESOURCE_BUDGET,
    );
  });

  it('switches to low-power profile on low-core CPU devices', () => {
    expect(resolveResourceBudget({ hardwareConcurrency: 2 })).toEqual(
      LOW_POWER_RESOURCE_BUDGET,
    );
  });

  it('switches to low-power profile on low discharging battery, not while charging', () => {
    expect(
      resolveResourceBudget({
        deviceMemoryGb: 8,
        hardwareConcurrency: 8,
        batteryLevel: 0.2,
        batteryCharging: false,
      }),
    ).toEqual(LOW_POWER_RESOURCE_BUDGET);

    expect(
      resolveResourceBudget({
        deviceMemoryGb: 8,
        hardwareConcurrency: 8,
        batteryLevel: 0.2,
        batteryCharging: true,
      }),
    ).toEqual(BALANCED_RESOURCE_BUDGET);
  });

  it('cancels scheduled idle work cleanly before execution', () => {
    vi.useFakeTimers();
    const work = vi.fn();
    const cancel = scheduleIdleWork(work);
    cancel();
    vi.advanceTimersByTime(1000);
    expect(work).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
