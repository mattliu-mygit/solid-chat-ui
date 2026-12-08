// Invented data for the gallery: a review of a cache config change.
export const QUOTE = "const DefaultTTL = 18 * time.Minute";

export const ANSWER = `It matches the upstream proxy's eviction window. \`DefaultTTL\` was 15 minutes until the proxy moved to 20; 18 keeps entries a little under the proxy's window so a stale entry never outlives it.

\`\`\`go
const DefaultTTL = 18 * time.Minute // under the proxy's 20-minute window
\`\`\`

Nothing else in the PR depends on the exact value.`;

export const TOOL_STEPS = [
  "Reading diff.patch",
  "Searching for DefaultTTL",
  "Reading internal/cacheconfig/config.go",
  "Reading internal/server/cache.go",
  "Searching for cacheconfig.Load",
];

export const STREAM = `Three places read it. \`cache.New\` takes it as the default when a route sets no TTL. \`server.Start\` logs it once at startup. The test helper \`newTestCache\` copies it into every fixture, so tests follow the default without saying so.

None of them read it before \`init\` runs.`;

export const CODEX_STREAM = `\`uploadWithRetry\` reads \`maxAttempts\` from the request options, and \`createUploader\` passes \`{}\` when the caller sets none, so \`maxAttempts\` is \`undefined\` and the loop's \`attempt < maxAttempts\` is false after the first try.

The fix is a default of 3 in \`createUploader\`. I'll run the upload tests once you allow it.`;

export const GO = `package cacheconfig

import "time"

// DefaultTTL keeps entries under the upstream proxy's 20-minute window.
const DefaultTTL = 18 * time.Minute`;
