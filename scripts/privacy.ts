// What must never be published in this public repository, as patterns. It finds the shapes of
// private data, not its meaning: a full name or a described place still needs a reader. Service
// tokens are left to GitHub's push protection, which knows their formats.

const RULES: [string, RegExp][] = [
  ['email address', /(?<![\w.+-])(?!git@github\.com)[\w.+-]+@(?!\d+x\.(?:png|webp|jpe?g|svg)\b)(?!(?:[\w-]+\.)*(?:example\.(?:com|org|net)|noreply\.github\.com)\b)(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i],
  ['phone number', /(?<![\w.-])(?:\+?1[-. ]?)?(?:\(\d{3}\) ?|\d{3}[-. ])\d{3}[-. ]\d{4}(?![\w-]|\.\d)/],
  ['social security number', /(?<![\w-])\d{3}-\d{2}-\d{4}(?![\w-])/],
  ['street address', /\b\d{1,5} (?:[NSEW]\.? )?(?:[A-Z][a-z]+ ){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Circle|Cir|Place|Pl)\b/],
  // Four decimals is about 11 m: enough to name a house. Trail examples need no more than three.
  // A pair after an SVG path letter or translate( is a drawing.
  ['precise coordinates', /(?<!translate\()(?<![\d.-]|(?<![A-Za-z])[MLHVCSQTA] ?)-?\d{1,2}\.\d{4,}°?\s*[NS]?\s*,\s*-?\d{1,3}\.\d{4,}|\b(?:lat|latitude|lon|lng|longitude)\b\W{1,4}-?\d{1,3}\.\d{4,}|\d{1,3}° ?\d{1,2}['′] ?\d{1,2}(?:\.\d+)?["″]/i],
  ['home folder path', /(?:\/Users\/|\/home\/|[A-Z]:\\+Users\\+)[A-Za-z][\w.-]*/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

const NO_REPLY = /^(?:noreply@(?:anthropic|github)\.com|(?:\d+\+)?[\w-]+(?:\[bot\])?@users\.noreply\.github\.com)$/;

export interface Finding { rule: string; line: number }

/** Never returns the text itself: the report is printed in a public log. */
export function findPrivate(text: string): Finding[] {
  return text.split('\n').flatMap((line, i) => {
    const shown = line.replaceAll('noreply@anthropic.com', '');
    return RULES.filter(([, shape]) => shape.test(shown)).map(([rule]) => ({ rule, line: i + 1 }));
  });
}

/** A name with a space is taken for a person's full name; a username has none. */
export const isUsername = (name: string): boolean => !/\s/.test(name.trim());

export const isNoReply = (email: string): boolean => NO_REPLY.test(email);

/** Why a file can't be published whatever its text says, or null. */
export function refuseFile(path: string, bytes: Buffer): string | null {
  const name = path.split('/').at(-1)!;
  if (name !== '.env.example' && (/^(?:\.env.*|\.netrc|\.npmrc|id_(?:rsa|dsa|ecdsa|ed25519)|service-account.*\.json)$/i.test(name)
    || /\.(?:env|pem|key|p8|p12|pfx|jks|keystore|mobileprovision|gpx|kml|kmz|fit|tcx)$/i.test(name))) {
    return 'a file type that holds secrets or tracks';
  }
  if (/\.(?:jpe?g|heic|tiff?|webp|avif|mov|mp4|pdf|docx?|xlsx?|pptx?|zip)$/i.test(name)) {
    return 'a file type that can carry a location or author: use a plain PNG or text';
  }
  if (/\.png$/i.test(name)) {
    for (let at = 8; at + 8 <= bytes.length; at += 12 + bytes.readUInt32BE(at)) {
      const chunk = bytes.toString('latin1', at + 4, at + 8);
      if (/^(?:tEXt|zTXt|iTXt|eXIf)$/.test(chunk)) return `a PNG with ${chunk} metadata: save it without`;
    }
  }
  return null;
}
