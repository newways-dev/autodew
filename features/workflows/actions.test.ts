import { beforeEach, describe, expect, it, vi } from 'vitest'

// The server actions are called with ids that come from the browser, so each
// one has to check that the id belongs to the caller's organization.
const mocks = vi.hoisted(() => ({
  getWorkflow: vi.fn(),
  saveWorkflowGraph: vi.fn(),
  setWorkflowSchedule: vi.fn(),
  getRunByTriggerId: vi.fn(),
  triggerWorkflowRun: vi.fn(),
  createSchedule: vi.fn(),
  cancelRun: vi.fn(),
}))

vi.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({ orgId: 'org_mine', has: () => true }),
}))
vi.mock('@sentry/nextjs', () => ({
  getIsolationScope: () => ({ setAttributes: () => {} }),
  logger: { info: () => {}, warn: () => {} },
}))
vi.mock('@trigger.dev/sdk', () => ({
  runs: { cancel: mocks.cancelRun },
  schedules: { create: mocks.createSchedule, del: vi.fn() },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('next/navigation', () => ({ redirect: () => {} }))
vi.mock('@/lib/liveblocks', () => ({ liveblocks: {} }))
vi.mock('@/features/workflows/data', () => ({
  createWorkflow: vi.fn(),
  deleteWorkflow: vi.fn(),
  getWorkflow: mocks.getWorkflow,
  saveWorkflowGraph: mocks.saveWorkflowGraph,
  setWorkflowSchedule: mocks.setWorkflowSchedule,
}))
vi.mock('@/features/workflows/runs-data', () => ({
  getRunByTriggerId: mocks.getRunByTriggerId,
  listRuns: vi.fn(),
  triggerWorkflowRun: mocks.triggerWorkflowRun,
}))
vi.mock('@/features/workflows/tasks/scheduled-workflow-run', () => ({
  scheduledWorkflowRunTask: { id: 'scheduled-workflow-run' },
}))

import {
  cancelWorkflowRunAction,
  runWorkflowAction,
  setWorkflowScheduleAction,
} from './actions'

const mine = { id: 'wf_1', orgId: 'org_mine', graph: { nodes: [], edges: [] } }
const schedule = { id: 'wf_1', cron: '0 9 * * *', timezone: 'Europe/Berlin' }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createSchedule.mockResolvedValue({ id: 'sched_1' })
  mocks.triggerWorkflowRun.mockResolvedValue({ id: 'run_1' })
})

describe('workflow of another organization', () => {
  it('cannot be scheduled', async () => {
    mocks.getWorkflow.mockResolvedValue(undefined)

    await expect(setWorkflowScheduleAction(schedule)).rejects.toThrow(
      'Workflow not found'
    )
    expect(mocks.createSchedule).not.toHaveBeenCalled()
  })

  it('cannot be run', async () => {
    mocks.getWorkflow.mockResolvedValue(undefined)

    await expect(
      runWorkflowAction({ id: 'wf_1', graph: { nodes: [], edges: [] } })
    ).rejects.toThrow('Workflow not found')
    expect(mocks.triggerWorkflowRun).not.toHaveBeenCalled()
  })

  it('cannot have its run cancelled', async () => {
    mocks.getRunByTriggerId.mockResolvedValue(undefined)

    await expect(cancelWorkflowRunAction('run_other')).rejects.toThrow(
      'Run not found'
    )
    expect(mocks.cancelRun).not.toHaveBeenCalled()
  })
})

describe('own workflow', () => {
  it('can be scheduled', async () => {
    mocks.getWorkflow.mockResolvedValue(mine)

    await setWorkflowScheduleAction(schedule)

    expect(mocks.getWorkflow).toHaveBeenCalledWith('org_mine', 'wf_1')
    expect(mocks.createSchedule).toHaveBeenCalledOnce()
  })

  it('can have its run cancelled', async () => {
    mocks.getRunByTriggerId.mockResolvedValue({ id: 'row_1' })

    await cancelWorkflowRunAction('run_1')

    expect(mocks.getRunByTriggerId).toHaveBeenCalledWith('org_mine', 'run_1')
    expect(mocks.cancelRun).toHaveBeenCalledWith('run_1')
  })
})
