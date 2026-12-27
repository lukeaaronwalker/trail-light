// One whole version of the app from the server, or nothing. A host may answer 200 with its own page
// for a missing file, or serve an old page beside a new worker, and either would be kept for good.

export async function fetchVersion(
  files: string[], version: string, fetch: (file: string) => Promise<Response>,
): Promise<[string, Response][]> {
  const got = await Promise.all(files.map(async (file): Promise<[string, Response]> => {
    const response = await fetch(file);
    const isPage = file === './';
    const right = response.ok && (isPage
      ? (await response.clone().text()).includes(`name="version" content="${version}"`)
      : !response.headers.get('content-type')?.includes('text/html'));
    if (!right) throw new Error(`not version ${version}: ${file}`);
    return [file, response];
  }));
  // The page is written last, so a cache that has it has everything.
  return got.sort(([a], [b]) => Number(a === './') - Number(b === './'));
}
