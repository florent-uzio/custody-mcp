---
'@florent-uzio/custody-mcp': minor
---

Update `@florent-uzio/custody` to 3.1.0 and use its quarantine helpers. New `releaseQuarantinedTransfers` write tool (`propose` Access level) proposes a Release of Quarantined transfers, by XRPL `address` (optionally narrowed to an IOU, XRP, MPT or ticker) or by `accountId`, with explicit `transferIds` or `all: true`. `listTransfers` gains a `quarantined` filter, and `dryRunXrplIntent` returns `quarantineHint` when a `CurrentlyNotEnoughFunds` failure is caused by Quarantined transfers.
