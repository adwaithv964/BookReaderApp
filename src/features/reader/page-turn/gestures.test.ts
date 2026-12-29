import { describe, expect, it } from 'vitest';
import {
  classifySwipeGesture,
  classifyTapZone,
  parseJumpPageInput,
} from './gestures';

describe('page-turn gesture and jump helpers', () => {
  it('classifies left, center, and right tap zones accurately', () => {
    expect(classifyTapZone(10, 0, 400)).toBe('prev');
    expect(classifyTapZone(99, 0, 400)).toBe('prev');
    expect(classifyTapZone(100, 0, 400)).toBe('toggle');
    expect(classifyTapZone(200, 0, 400)).toBe('toggle');
    expect(classifyTapZone(300, 0, 400)).toBe('toggle');
    expect(classifyTapZone(301, 0, 400)).toBe('next');
    expect(classifyTapZone(50, 0, 0)).toBe('toggle');
  });

  it('classifies horizontal swipes and fast flicks while ignoring vertical scroll', () => {
    expect(classifySwipeGesture(-80, 10, 300)).toBe('next');
    expect(classifySwipeGesture(80, -10, 300)).toBe('prev');
    // Fast flick under thresholdPx
    expect(classifySwipeGesture(-30, 5, 120)).toBe('next');
    // Vertical movement dominates
    expect(classifySwipeGesture(-60, 80, 200)).toBeNull();
    // Too short and too slow
    expect(classifySwipeGesture(-20, 0, 500)).toBeNull();
  });

  it('validates 1-indexed jump-to-page input strictly', () => {
    expect(parseJumpPageInput('1', 10)).toBe(0);
    expect(parseJumpPageInput('10', 10)).toBe(9);
    expect(parseJumpPageInput(' 4 ', 10)).toBe(3);
    expect(parseJumpPageInput('0', 10)).toBeNull();
    expect(parseJumpPageInput('11', 10)).toBeNull();
    expect(parseJumpPageInput('2.5', 10)).toBeNull();
    expect(parseJumpPageInput('abc', 10)).toBeNull();
    expect(parseJumpPageInput('1', 0)).toBeNull();
  });
});
