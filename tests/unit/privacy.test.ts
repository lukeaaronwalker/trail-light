import { describe, expect, it } from 'vitest';
import { findPrivate, isNoReply, isUsername, refuseFile } from '../../scripts/privacy';

// Joined here so that this file doesn't hold what the check refuses.
const at = '@';
const png = (chunk: string) => {
  const bytes = Buffer.alloc(8 + 12);
  bytes.write(chunk, 12, 'latin1');
  return bytes;
};

describe('findPrivate', () => {
  it.each([
    ['email address', `write to hiker${at}mail.test`],
    ['email address', `cc: a.b+c${at}sub.domain.co`],
    ['phone number', `call 312-${555}-0142`],
    ['phone number', `call (312) ${555}-0142`],
    ['social security number', `123-${45}-6789`],
    ['street address', `12 North Trail ${'Road'}`],
    ['precise coordinates', `36.${10000}, -112.${10000}`],
    ['precise coordinates', `latitude: 36.${12345}`],
    ['precise coordinates', `camp is at 36.${1000}, -112.${1000}`],
    ['precise coordinates', `near -36.${1000}, 112.${1000}`],
    ['precise coordinates', `Camp 36.${1000}° N, 112.${1000}° W`],
    ['precise coordinates', `36° 6' ${12}" N`],
    ['home folder path', `/${'Users'}/someone/app`],
    ['home folder path', `C:\\${'Users'}\\someone`],
    ['private key', `-----BEGIN RSA ${'PRIVATE'} KEY-----`],
  ])('finds a %s in %j', (rule, text) => {
    expect(findPrivate(`fine\n${text}`)).toEqual([{ rule, line: 2 }]);
  });

  it.each([
    '43.115, -109.640',
    'Co-Authored-By: Claude <noreply@anthropic.com>',
    '134977978+someone@users.noreply.github.com',
    'git@github.com:someone/repo.git',
    'hiker@example.com',
    '@openwaters/almanac@0.16.0',
    'uses: actions/checkout@v7',
    '2027-09-11T22:40:00.000Z',
    '0.2126 * r + 0.7152 * g',
    'src="image@2x.png"',
    'M12.3456,7.8901 L 22.3456,17.8901',
    'translate(12.3456, 7.8901)',
  ])('allows %j', (text) => {
    expect(findPrivate(text)).toEqual([]);
  });
});

it('accepts only no-reply addresses for authors', () => {
  expect(isNoReply('134977978+someone@users.noreply.github.com')).toBe(true);
  expect(isNoReply('noreply@anthropic.com')).toBe(true);
  expect(isNoReply(`someone${at}mail.test`)).toBe(false);
  expect(isNoReply(`noreply@anthropic.com.mail${at}mail.test`)).toBe(false);
});

it('takes a name with a space for a full name', () => {
  expect(isUsername('someone')).toBe(true);
  expect(isUsername('Some One')).toBe(false);
});

it('refuses files that can carry secrets, tracks or a location', () => {
  for (const path of ['.env', 'a/.env.local', 'key.pem', 'trip.gpx', 'docs/IMG_1.HEIC', 'photo.jpg',
    'id_rsa', '.npmrc', 'prod.env', 'AuthKey.p8', 'service-account.json', 'notes.docx']) {
    expect(refuseFile(path, Buffer.alloc(0)), path).not.toBeNull();
  }
  expect(refuseFile('shot.png', png('eXIf'))).toContain('eXIf');
  expect(refuseFile('shot.png', png('IDAT'))).toBeNull();
  expect(refuseFile('.env.example', Buffer.from('x'))).toBeNull();
  expect(refuseFile('src/sky.ts', Buffer.from('x'))).toBeNull();
});
