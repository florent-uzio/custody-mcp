import { Tool } from '@mastra/core/tools'
import { describe, expect, it } from 'vitest'
import { ENV_VARS, fakeCustody } from '../testing'
import { CUSTODY_WRITE } from './annotations'
import { createTools, mergeTools } from './index'
import { CUSTODY_INSTRUCTIONS } from './instructions'

const tools = createTools(ENV_VARS, () => fakeCustody({}))
// Every tool here comes from createTool; the registry's type also allows provider tools.
const allTools = Object.values(tools).filter(tool => tool instanceof Tool)

describe('the tool registry', () => {
  it('registers every tool under its own id', () => {
    for (const [name, tool] of Object.entries(tools)) {
      expect(tool).toMatchObject({ id: name })
    }
  })

  it('refuses two tools with the same id', () => {
    const { getMe, listUsers } = tools
    expect(() => mergeTools([{ getMe }, { listUsers, getMe }])).toThrow('Duplicate tool id: getMe')
  })

  // Outside `code spans`, the only camelCase words in the instructions are tool names.
  it('knows every tool the instructions name', () => {
    const named = CUSTODY_INSTRUCTIONS.replace(/`[^`]*`/g, '').match(/\b[a-z]+[A-Z]\w*/g)
    expect(named).not.toBeNull()
    for (const name of new Set(named)) {
      expect(Object.keys(tools), `instructions name ${name}`).toContain(name)
    }
  })

  // Clients auto-allow reads and confirm writes from these hints.
  it('annotates every tool', () => {
    expect(allTools).toHaveLength(Object.keys(tools).length)
    for (const tool of allTools) {
      expect(tool.mcp?.annotations, tool.id).toBeDefined()
    }
  })

  it('marks the tools that act in Custody as writes, and nothing else', () => {
    const writes = allTools.filter(tool => tool.mcp?.annotations === CUSTODY_WRITE).map(tool => tool.id)
    expect(writes.sort()).toEqual([
      'approveIntent',
      'proposeBatchIntent',
      'proposeIntent',
      'proposeXrplIntent',
      'rejectIntent',
      'releaseQuarantinedTransfers',
      'signBatchSigner',
    ])
  })

  it('marks every get, list, find and Dry run tool as read-only', () => {
    for (const tool of allTools.filter(tool => /^(get|list|find|dryRun)/.test(tool.id))) {
      expect(tool.mcp?.annotations?.readOnlyHint, tool.id).toBe(true)
    }
  })
})
