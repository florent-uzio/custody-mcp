import { describe, expect, it, vi } from 'vitest'
import type { AccessLevel } from '../environments'
import { callTool, configFile, DEV, fakeCustody } from '../testing'

// One Environment with a Default domain at the given Access level; its key comes from an env var.
const options = (custody: object, access: AccessLevel = 'propose') => ({
  env: {
    DEV_KEY: 'DEV KEY',
    CUSTODY_MCP_CONFIG: configFile({
      environments: { dev: { ...DEV, keyReference: 'env:DEV_KEY', access, defaultDomainId: 'domain-1' } },
    }),
  },
  connect: () => fakeCustody(custody),
})

const ADDRESS = 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe'
const RLUSD = { type: 'Currency', code: 'RLUSD', issuer: 'rIssuer' }

const proposed = {
  proposed: true,
  intentId: 'intent-1',
  domainId: 'domain-1',
  requestId: 'r',
  transferIds: ['t-1', 't-2'],
}
const get = vi.fn(async () => ({ data: { state: { status: 'Open' } } }))

describe('releaseQuarantinedTransfers', () => {
  it('releases every Quarantined transfer of an asset by XRPL address, and returns the Intent, its transfers and status', async () => {
    const releaseQuarantinedTransfers = vi.fn(async (_params: object, _options: object) => proposed)

    const output = await callTool(
      options({ xrpl: { releaseQuarantinedTransfers }, intents: { get } }),
      'releaseQuarantinedTransfers',
      { environment: 'dev', address: ADDRESS, all: true, asset: RLUSD, description: 'Release RLUSD' },
    )

    expect(releaseQuarantinedTransfers).toHaveBeenCalledWith(
      { address: ADDRESS, all: true, asset: RLUSD },
      { domainId: 'domain-1', description: 'Release RLUSD' },
    )
    expect(output).toEqual({
      environment: 'dev',
      domainId: 'domain-1',
      proposed: true,
      intentId: 'intent-1',
      status: 'Open',
      transferIds: ['t-1', 't-2'],
    })
  })

  it('releases explicit transfers by account id, on any ledger', async () => {
    const releaseQuarantinedTransfers = vi.fn(async (_params: object, _options: object) => proposed)

    await callTool(
      options({ transactions: { releaseQuarantinedTransfers }, intents: { get } }),
      'releaseQuarantinedTransfers',
      { environment: 'dev', accountId: 'account-1', transferIds: ['t-1'] },
    )

    expect(releaseQuarantinedTransfers).toHaveBeenCalledWith(
      { domainId: 'domain-1', accountId: 'account-1', transferIds: ['t-1'] },
      {},
    )
  })

  it('narrows a release by account id to a ticker', async () => {
    const releaseQuarantinedTransfers = vi.fn(async (_params: object, _options: object) => proposed)

    await callTool(
      options({ transactions: { releaseQuarantinedTransfers }, intents: { get } }),
      'releaseQuarantinedTransfers',
      { environment: 'dev', accountId: 'account-1', all: true, asset: { type: 'TickerId', tickerId: 'ticker-1' } },
    )

    expect(releaseQuarantinedTransfers.mock.calls[0][0]).toEqual({
      domainId: 'domain-1',
      accountId: 'account-1',
      all: true,
      tickerId: 'ticker-1',
    })
  })

  it('says nothing was proposed when nothing is quarantined', async () => {
    const releaseQuarantinedTransfers = vi.fn(async () => ({ proposed: false, transferIds: [], domainId: 'domain-1' }))

    const output = await callTool(options({ xrpl: { releaseQuarantinedTransfers } }), 'releaseQuarantinedTransfers', {
      environment: 'dev',
      address: ADDRESS,
      all: true,
    })

    expect(output).toMatchObject({ proposed: false })
  })

  it.each([
    ['no selection', { address: ADDRESS }, /transferIds.*all/],
    ['both selections', { address: ADDRESS, all: true, transferIds: ['t-1'] }, /transferIds.*all/],
    ['no account', { all: true }, /address.*accountId/],
    ['both accounts', { address: ADDRESS, accountId: 'a', all: true }, /address.*accountId/],
    ['an asset with transferIds', { address: ADDRESS, transferIds: ['t-1'], asset: RLUSD }, /asset/],
    ['a non-ticker asset by account id', { accountId: 'a', all: true, asset: RLUSD }, /TickerId/],
  ])('refuses %s without calling Custody', async (_case, input, message) => {
    const xrpl = { releaseQuarantinedTransfers: vi.fn() }
    const transactions = { releaseQuarantinedTransfers: vi.fn() }

    const output = await callTool(options({ xrpl, transactions }), 'releaseQuarantinedTransfers', {
      environment: 'dev',
      ...input,
    })

    expect(output).toEqual({ error: expect.stringMatching(message) })
    expect(xrpl.releaseQuarantinedTransfers).not.toHaveBeenCalled()
    expect(transactions.releaseQuarantinedTransfers).not.toHaveBeenCalled()
  })

  it('refuses on a read-only Environment without calling Custody', async () => {
    const releaseQuarantinedTransfers = vi.fn()

    const output = await callTool(
      options({ xrpl: { releaseQuarantinedTransfers } }, 'read'),
      'releaseQuarantinedTransfers',
      {
        environment: 'dev',
        address: ADDRESS,
        all: true,
      },
    )

    expect(output).toEqual({ error: expect.stringMatching(/propose/) })
    expect(releaseQuarantinedTransfers).not.toHaveBeenCalled()
  })
})
