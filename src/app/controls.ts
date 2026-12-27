// The controls every screen is composed from, each from what it says to HTML. They hold no state:
// main.ts hears them by `data-action` and, for a setting, by the input's `name`.

import { sliders } from './icons';

export function button({ action, label = '', icon = '', kind = 'outlined', name, look, data = {}, disabled }: {
  /** `submit` sends its form, which main.ts hears as a submit rather than by name. */
  action: string;
  label?: string;
  icon?: string;
  /** `icon` is a bare drawing, which then needs a `name`. */
  kind?: 'filled' | 'outlined' | 'icon';
  name?: string;
  look?: string;
  data?: Record<string, string>;
  disabled?: boolean;
}): string {
  const attributes = [
    `class="button ${kind}${look ? ` ${look}` : ''}"`,
    ...(action === 'submit' ? [] : [`data-action="${action}"`]),
    ...Object.entries(data).map(([key, value]) => `data-${key}="${value}"`),
    ...(name ? [`aria-label="${name}"`] : []),
    ...(disabled ? ['disabled'] : []),
  ];
  return `<button type="${action === 'submit' ? 'submit' : 'button'}" ${attributes.join(' ')}>${icon}${label}</button>`;
}

export const settingsButton = button({ action: 'settings', kind: 'icon', icon: sliders, name: 'Settings' });

/** A screen's actions at its foot, given from the thumb's edge inward; CSS mirrors them by hand. */
export const bar = (items: string[]): string => `<div class="bar">${items.join('')}</div>`;

/** A titled part of a page that is read. */
export const section = (title: string, body: string): string => `<section><h2>${title}</h2>${body}</section>`;

/** A label with its input, and a line of small text that describes it. */
function control(type: 'radio' | 'checkbox', name: string, value: string, label: string, about: string, checked: boolean): string {
  const id = `${name}-${value}`;
  const input = `<input type="${type}"${type === 'checkbox' ? ' role="switch"' : ''} name="${name}" value="${value}"`
    + ` aria-labelledby="name-${id}"${about ? ` aria-describedby="about-${id}"` : ''}${checked ? ' checked' : ''}>`;
  const text = `<span class="text"><span id="name-${id}">${label}</span>${about ? `<small id="about-${id}">${about}</small>` : ''}</span>`;
  return `<label class="${type}">${type === 'radio' ? input + text : text + input}</label>`;
}

/** One choice of several, under its own name; `row` sets short ones side by side. */
export function choiceGroup({ name, legend, choices, chosen, row }: {
  name: string;
  legend: string;
  choices: readonly { value: string; label: string; about?: string }[];
  chosen: string;
  row?: boolean;
}): string {
  const items = choices.map(({ value, label, about = '' }) => control('radio', name, value, label, about, value === chosen));
  return `<fieldset><legend>${legend}</legend><div class="choices${row ? ' row' : ''}">${items.join('')}</div></fieldset>`;
}

export const toggle = ({ name, label, about = '', on }: { name: string; label: string; about?: string; on: boolean }): string =>
  control('checkbox', name, 'on', label, about, on);

/**
 * A labeled control with room under it for what was read and what is wrong. `control` is given the
 * attributes that tie it to both.
 */
export function field({ name, label, control, hint = '' }: {
  name: string;
  label: string;
  hint?: string;
  control: (attributes: string) => string;
}): string {
  return `<div class="field"><label for="${name}">${label}</label>${control(`id="${name}" name="${name}" aria-describedby="${name}-hint ${name}-error"`)}`
    + `<p class="hint" id="${name}-hint" aria-live="polite">${hint}</p><p class="error" id="${name}-error"></p></div>`;
}

/** Writes a field's hint or error; an empty one takes no room. */
export function note(root: ParentNode, name: string, kind: 'hint' | 'error', words: string): void {
  root.querySelector(`#${name}-${kind}`)!.textContent = words;
  if (kind === 'error') root.querySelector(`#${name}`)!.setAttribute('aria-invalid', String(words !== ''));
}
