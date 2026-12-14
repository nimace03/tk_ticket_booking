import { render, screen } from '@testing-library/react'
import { vi, describe, it, expect } from 'vitest'
import App from './App'

vi.mock('./api', async () => {
  return { getEvent: vi.fn().mockResolvedValue({
    id: 'test-event', name: 'Music Festival', date: 'Saturday', venue: 'Harbor Grounds', location: 'Brooklyn, NY', description: 'Test event',
    tiers: [
      { id: 'vip', name: 'VIP', description: 'Test VIP', price: 100, available: 18, accent: 'coral' },
      { id: 'front-row', name: 'Front Row', description: 'Test front row', price: 50, available: 42, accent: 'yellow' },
      { id: 'ga', name: 'General Admission', description: 'Test GA', price: 10, available: 156, accent: 'mint' },
    ],
  }), createBooking: vi.fn() }
})

describe('ticket booking page', () => {
  it('renders all ticket tiers and server-provided availability', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'VIP' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Front Row' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'General Admission' })).toBeInTheDocument()
    expect(screen.getByText('18 available')).toBeInTheDocument()
    expect(screen.getByText('$100')).toBeInTheDocument()
    expect(screen.getByText('$50')).toBeInTheDocument()
    expect(screen.getByText('$10')).toBeInTheDocument()
  })
})
