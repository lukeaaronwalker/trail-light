// The few drawn icons, and the Settings button that carries one.

export const pin = '<svg class="pin" aria-hidden="true" viewBox="0 0 16 16"><path d="M8 14.5C4 10.5 3 8.6 3 6.6A5 5 0 0 1 13 6.6C13 8.6 12 10.5 8 14.5Z"/><circle cx="8" cy="6.6" r="1.6"/></svg>';

export const chevron = (way: -1 | 1): string =>
  `<svg class="chevron" aria-hidden="true" viewBox="0 0 20 20"><path d="${way < 0 ? 'M12.5 4L6.5 10L12.5 16' : 'M7.5 4L13.5 10L7.5 16'}"/></svg>`;

export const slidersButton = '<button type="button" class="settings-button" data-action="settings" aria-label="Settings">'
  + '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7H13M19 7H21M3 17H5M11 17H21"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg></button>';

export const downArrow = '<svg class="down" aria-hidden="true" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8L9.5 4.5"/></svg>';
