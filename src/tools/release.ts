import { z } from 'zod'
import type { DefineCustodyTool } from './define'
import { withStatus } from './propose'

const asset = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('Currency'), code: z.string(), issuer: z.string() }),
    z.object({ type: z.literal('Native') }),
    z.object({ type: z.literal('MultiPurposeToken'), issuanceId: z.string() }),
    z.object({ type: z.literal('TickerId'), tickerId: z.string() }),
  ])
  .describe(
    'With `all`, release only this asset: an IOU, XRP (`Native`), an MPT issuance (public and confidential tickers) or a Custody ticker. With `accountId`, only `TickerId` applies.',
  )

const releaseInput = {
  address: z
    .string()
    .optional()
    .describe('XRPL address of the Custody account that received the transfers. Give this or `accountId`.'),
  accountId: z
    .string()
    .optional()
    .describe('Id of the Custody account that received the transfers, on any ledger. Give this or `address`.'),
  ledgerId: z.string().optional().describe('With `address`: id of the ledger, when the address is on several.'),
  transferIds: z
    .array(z.string())
    .min(1)
    .optional()
    .describe(
      'Release exactly these Quarantined transfers (see listTransfers with `quarantined`). Give this or `all`.',
    ),
  all: z
    .literal(true)
    .optional()
    .describe(
      'Release every Quarantined transfer of the account, optionally narrowed by `asset`. Give this or `transferIds`.',
    ),
  asset: asset.optional(),
  description: z.string().optional().describe('A human-readable description of the Intent, shown to approvers.'),
}

/** Write tools for Quarantined transfers. */
export const createReleaseTools = (defineCustodyTool: DefineCustodyTool) => ({
  releaseQuarantinedTransfers: defineCustodyTool({
    id: 'releaseQuarantinedTransfers',
    description:
      "Propose the Release of Quarantined transfers so their amount becomes spendable. A Release skips Custody's compliance review. Proposes nothing (`proposed: false`) when nothing matches. Returns the Intent id, the transfers it covers and status at once, without waiting for approvals (see waitForIntent).",
    access: 'propose',
    domain: true,
    input: releaseInput,
    run: async args => {
      const { custody, input, domainId } = args
      const { address, accountId, transferIds, all, asset, ledgerId, description } = input
      if ((address === undefined) === (accountId === undefined)) {
        throw new Error('Give exactly one of `address` or `accountId`.')
      }
      // No default selection, as in custody.js: a Release skips compliance review.
      if ((transferIds === undefined) === (all === undefined)) {
        throw new Error('Give exactly one of `transferIds` or `all: true`.')
      }
      if (transferIds !== undefined && asset !== undefined) {
        throw new Error('`asset` only narrows `all: true`; with `transferIds` leave it out.')
      }
      const envelope = description === undefined ? {} : { description }

      let result
      if (address !== undefined) {
        const options = { domainId, ...(ledgerId === undefined ? {} : { ledgerId }), ...envelope }
        result = await custody.xrpl.releaseQuarantinedTransfers(
          transferIds === undefined
            ? { address, all: true, ...(asset === undefined ? {} : { asset }) }
            : { address, transferIds },
          options,
        )
      } else {
        if (asset !== undefined && asset.type !== 'TickerId') {
          throw new Error('With `accountId`, `asset` must be a `TickerId`; use `address` to name an IOU, XRP or MPT.')
        }
        const account = { domainId, accountId: accountId as string }
        result = await custody.transactions.releaseQuarantinedTransfers(
          transferIds === undefined
            ? { ...account, all: true, ...(asset === undefined ? {} : { tickerId: asset.tickerId }) }
            : { ...account, transferIds },
          envelope,
        )
      }

      if (!result.proposed) {
        return { proposed: false, message: 'No matching Quarantined transfers: nothing proposed.' }
      }
      return {
        proposed: true,
        ...(await withStatus(custody, { domainId: result.domainId, intentId: result.intentId })),
        transferIds: result.transferIds,
      }
    },
  }),
})
