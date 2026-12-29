import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseBlockTokens(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`));
  if (!match?.[1]) {
    throw new Error(`Token block not found for ${selector}`);
  }
  const tokens: Record<string, string> = {};
  for (const decl of match[1].matchAll(/(--br-[a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})/g)) {
    if (decl[1] && decl[2]) {
      tokens[decl[1]] = decl[2];
    }
  }
  return tokens;
}

describe('Design token WCAG AA contrast verification', () => {
  const css = readFileSync(
    resolve(process.cwd(), 'src/shared/theme/tokens.css'),
    'utf-8',
  );
  const light = parseBlockTokens(css, ':root');
  const themes: ReadonlyArray<{ name: string; tokens: Record<string, string> }> = [
    { name: 'light', tokens: light },
    { name: 'cream', tokens: { ...light, ...parseBlockTokens(css, ":root[data-br-theme='cream']") } },
    { name: 'sepia', tokens: { ...light, ...parseBlockTokens(css, ":root[data-br-theme='sepia']") } },
    { name: 'dark', tokens: { ...light, ...parseBlockTokens(css, ":root[data-br-theme='dark']") } },
  ];

  for (const { name, tokens } of themes) {
    it(`meets WCAG AA (>= 4.5:1) for text, muted ink, and accent in ${name} theme`, () => {
      const pairs: Array<[string, string, string]> = [
        ['ink on bg', tokens['--br-ink']!, tokens['--br-bg']!],
        ['ink on surface', tokens['--br-ink']!, tokens['--br-surface']!],
        ['muted on bg', tokens['--br-ink-muted']!, tokens['--br-bg']!],
        ['muted on surface', tokens['--br-ink-muted']!, tokens['--br-surface']!],
        ['accent-contrast on accent', tokens['--br-accent-contrast']!, tokens['--br-accent']!],
        ['accent on bg', tokens['--br-accent']!, tokens['--br-bg']!],
        ['accent on surface', tokens['--br-accent']!, tokens['--br-surface']!],
      ];

      for (const [label, fg, bg] of pairs) {
        const ratio = contrastRatio(fg, bg);
        expect(
          ratio,
          `${name} ${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 < 4.5:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
