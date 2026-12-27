// Skeleton: the location screen's structure and names, before any behavior.

document.querySelector('#app')!.innerHTML = `
  <button type="button" aria-label="Settings"></button>
  <h1 tabindex="-1">Where are you?</h1>
  <p>Trail Light works out sun and moon times from your location. It stays on this phone.</p>
  <button type="button">Use my location</button>
`;
