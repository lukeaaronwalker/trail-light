// The few drawn icons.

export const pin = '<svg class="pin" aria-hidden="true" viewBox="0 0 16 16"><path d="M8 14.5C4 10.5 3 8.6 3 6.6A5 5 0 0 1 13 6.6C13 8.6 12 10.5 8 14.5Z"/><circle cx="8" cy="6.6" r="1.6"/></svg>';

export const chevron = (way: -1 | 1): string =>
  `<svg class="chevron" aria-hidden="true" viewBox="0 0 20 20"><path d="${way < 0 ? 'M12.5 4L6.5 10L12.5 16' : 'M7.5 4L13.5 10L7.5 16'}"/></svg>`;

export const sliders = '<svg class="sliders" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7H13M19 7H21M3 17H5M11 17H21"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg>';

export const target = '<svg class="target" aria-hidden="true" viewBox="0 0 20 20"><circle cx="10" cy="10" r="5.5"/><circle cx="10" cy="10" r="1.5"/><path d="M10 1.5V4.5M10 15.5V18.5M1.5 10H4.5M15.5 10H18.5"/></svg>';

export const question = '<svg class="question" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9 9.700A3 3 0 1 1 13.200 12.400C12.300 12.900 12 13.300 12 14.300M12 17.300V17.400"/></svg>';

export const downArrow = '<svg class="down" aria-hidden="true" viewBox="0 0 12 12"><path d="M2.5 4.5L6 8L9.5 4.5"/></svg>';

export const pencil = '<svg class="pencil" aria-hidden="true" viewBox="0 0 16 16"><path d="M2.5 13.500L3.500 10L11 2.500L13.500 5L6 12.500ZM9.500 4L12 6.500"/></svg>';
