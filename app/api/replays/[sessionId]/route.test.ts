import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getRunByBrowserSession: vi.fn(),
  retrieve: vi.fn(),
}))

vi.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({ userId: 'user_1', orgId: 'org_mine', has: () => true }),
}))
vi.mock('@sentry/nextjs', () => ({
  getIsolationScope: () => ({ setAttributes: () => {} }),
  logger: { info: () => {}, warn: () => {} },
}))
vi.mock('@/lib/browserbase', () => ({
  browserbase: { sessions: { replays: { retrieve: mocks.retrieve } } },
}))
vi.mock('@/features/workflows/runs-data', () => ({
  getRunByBrowserSession: mocks.getRunByBrowserSession,
}))

import { GET } from './route'

const request = () =>
  GET(new Request('http://localhost/api/replays/session_1'), {
    params: Promise.resolve({ sessionId: 'session_1' }),
  })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.retrieve.mockResolvedValue({ pages: [] })
})

describe('session replay', () => {
  it('is not served for a session of another organization', async () => {
    mocks.getRunByBrowserSession.mockResolvedValue(undefined)

    const response = await request()

    expect(response.status).toBe(404)
    expect(mocks.retrieve).not.toHaveBeenCalled()
  })

  it('is looked up for an own session', async () => {
    mocks.getRunByBrowserSession.mockResolvedValue({ id: 'row_1' })

    const response = await request()

    expect(response.status).toBe(202)
    expect(mocks.getRunByBrowserSession).toHaveBeenCalledWith(
      'org_mine',
      'session_1'
    )
  })
})
