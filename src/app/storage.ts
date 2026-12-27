// The phone's storage, which some settings of a browser make throw on the very first touch.

type Kept = Pick<Storage, 'getItem' | 'setItem'>;

const refused = (): never => {
  throw new Error('storage is not available');
};

export function phoneStorage(): Kept {
  try {
    return window.localStorage;
  } catch {
    return { getItem: refused, setItem: refused };
  }
}
