---
'@florent-uzio/custody-mcp': minor
---

Every tool now carries MCP annotations, so clients can auto-allow reads and ask before a write: tools that need the `propose` or `approve` Access level (`proposeXrplIntent`, `proposeIntent`, `signBatchSigner`, `proposeBatchIntent`, `releaseQuarantinedTransfers`, `approveIntent`, `rejectIntent`) are destructive writes, every other Custody tool is a read-only open-world read, and `getMcpVersion` and `listEnvironments` are closed-world local reads. Mastra updated to `@mastra/core` 1.89 and `@mastra/mcp` 2.13.
