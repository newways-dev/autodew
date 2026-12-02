import { describe, expect, it, vi } from 'vitest'

const send = vi.hoisted(() => vi.fn())

vi.mock('@/lib/resend', () => ({ resend: { emails: { send } } }))

import { sendEmail } from './send-email'

describe('send email step', () => {
  it('sends text scraped from a page as plain text, never as HTML', async () => {
    send.mockResolvedValue({ data: { id: 'email_1' }, error: null })
    const body = 'Price: <a href="https://evil.example">log in again</a>'

    await sendEmail({ to: 'me@example.com', subject: 'Price', body })

    expect(send.mock.calls[0][0].text).toBe(body)
    expect(send.mock.calls[0][0]).not.toHaveProperty('html')
  })
})
