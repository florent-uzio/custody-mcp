import type { ToolAnnotations } from '@mastra/core/tools'

/**
 * MCP tool annotations: hints clients use to auto-allow reads and confirm writes. Every tool sets one of these
 * presets with `mcp: { annotations }` (checked by src/tools/index.test.ts). Custody tools get theirs from their
 * Access level (see define.ts).
 */

/** The server's own state: its version and Environments. Does not reach Custody. */
export const LOCAL_READ = {
  readOnlyHint: true,
  openWorldHint: false,
} as const satisfies ToolAnnotations

/** Reads from a Custody instance (including Dry runs, waits and proof or decryption requests) and moves no funds. */
export const CUSTODY_READ = {
  readOnlyHint: true,
  openWorldHint: true,
} as const satisfies ToolAnnotations

/**
 * Proposes, signs, releases, approves or rejects in Custody: it can move funds for good, and sending it again acts
 * again.
 */
export const CUSTODY_WRITE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
} as const satisfies ToolAnnotations
