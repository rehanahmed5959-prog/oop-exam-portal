// Stand-in for a provider that could not be created: every call reports the configuration error,
// so the UI shows "configuration error" instead of the server failing to start.
export function brokenProvider(name, error) {
  return { name, kind: name, supportsSanitizers: false, isolation: null, limits: null, verified: false, async runMany() { throw error; } };
}
