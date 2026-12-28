// Today with a browser's bars round it: the whole screen shows without a scroll.
import { AC1, expect, shows, test } from './app';

test.describe.configure({ mode: 'parallel' });

const AFTER_DARK = '2026-10-20T21:30:00-07:00'; // the list in the table's place

for (const [width, height] of [[393, 675], [390, 664]] as const) {
  for (const [name, at] of [['the table', AC1], ['the list', AFTER_DARK]] as const) {
    test(`at ${width} × ${height} Today fits with ${name}`, async ({ open }) => {
      const page = await open({ at, viewport: { width, height } });
      await shows(page, 'Update GPS');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight)).toBeLessThanOrEqual(height);
    });
  }
}
