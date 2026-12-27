// The shared controls and the kept settings, as story 003 words them.

import { describe, expect, test } from 'vitest';
import { bar, button, choiceGroup, toggle } from '../../src/app/controls';
import { choose, loadPreferences } from '../../src/app/preferences';

function memory(start: Record<string, string> = {}) {
  const values = new Map(Object.entries(start));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const unset = { appearance: 'timeOfDay', findOnOpen: 'on', hand: 'right', focus: 'horizon' };

describe('the kept settings', () => {
  test('start as the story says, also when unreadable or refused', () => {
    expect(loadPreferences(memory())).toEqual(unset);
    expect(loadPreferences(memory({ 'trail-light.findOnOpen': 'no', 'trail-light.hand': 'both' }))).toEqual(unset);
    expect(loadPreferences({ getItem: () => { throw new Error('blocked'); } })).toEqual(unset);
  });
  test('are there again after a reload', () => {
    const storage = memory({ 'trail-light.appearance': 'dark' });
    const preferences = loadPreferences(storage);
    choose(storage, preferences, 'findOnOpen', 'off');
    choose(storage, preferences, 'hand', 'left');
    expect(loadPreferences(storage)).toEqual({ appearance: 'dark', findOnOpen: 'off', hand: 'left', focus: 'horizon' });
  });
  test('still apply when storage refuses the write', () => {
    const preferences = loadPreferences(memory());
    choose({ setItem: () => { throw new Error('full'); } }, preferences, 'hand', 'left');
    expect(preferences.hand).toBe('left');
  });
});

describe('the controls', () => {
  test('a button carries its action and data, and a drawing its name', () => {
    expect(button({ action: 'month', icon: '<svg></svg>', name: 'Next month', data: { by: '1' } }))
      .toBe('<button type="button" class="button outlined" data-action="month" data-by="1" aria-label="Next month"><svg></svg></button>');
  });
  test('a bar keeps the order it was given, thumb first', () => {
    expect(bar(['a', 'b'])).toBe('<div class="bar">ab</div>');
  });
  test('a choice group checks the chosen one only', () => {
    const html = choiceGroup({ name: 'hand', legend: 'Hand', chosen: 'right', choices: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] });
    expect(html.match(/value="\w+"[^>]* checked/g)).toEqual([expect.stringContaining('value="right"')]);
  });
  test('a switch says whether it is on', () => {
    expect(toggle({ name: 'findOnOpen', label: 'Find me', on: true })).toMatch(/role="switch".* checked/);
    expect(toggle({ name: 'findOnOpen', label: 'Find me', on: false })).not.toContain('checked');
  });
});
