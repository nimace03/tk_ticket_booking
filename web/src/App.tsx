import {useEffect, useMemo, useState} from 'react'
import {createBooking, getEvent} from './api'
import type {BookingResponse, EventDetails} from './types'

const money = (value: number) => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
}).format(value)
const newKey = () => crypto.randomUUID()

function App() {
    const [event, setEvent] = useState<EventDetails | null>(null)
    const [quantities, setQuantities] = useState<Record<string, number>>({})
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [confirmation, setConfirmation] = useState<BookingResponse | null>(null)
    const [idempotencyKey, setIdempotencyKey] = useState(newKey)

    const refresh = async () => {
        setLoading(true);
        setError('');
        try {
            const results = await getEvent();
            setEvent(results);
        } catch {
            setError('We couldn’t load the tickets. Please refresh and try again.')
        } finally {
            setLoading(false)
        }
    }
    useEffect(() => {
        refresh();
    }, [])

    const selected = useMemo(() => event?.tiers.flatMap((tier) => quantities[tier.id] ? [{
        tierId: tier.id,
        tierName: tier.name,
        quantity: quantities[tier.id],
        unitPrice: tier.price
    }] : []) ?? [], [event, quantities])
    const total = selected.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    const updateQuantity = (tierId: string, next: string | number) => {
        const value = typeof next === 'number' ? next : Number.parseInt(next, 10);
        setQuantities((current) => ({
            ...current,
            [tierId]: Number.isFinite(value) ? Math.min(10, Math.max(0, value)) : 0
        }));
        setIdempotencyKey(newKey())
    }

    const submit = async () => {
        if (!event || selected.length === 0 || submitting) return
        setSubmitting(true);
        setError('')
        try {
            setConfirmation(await createBooking(event.id, selected.map(({tierId, quantity}) => ({
                tierId,
                quantity
            })), idempotencyKey));
            setQuantities({});
            void refresh()
        } catch (reason) {
            const status = (reason as Error & { status?: number }).status;
            setError(status === 409 ? 'Those tickets were just taken. Availability has been refreshed—please adjust your selection.' : status === 429 ? 'Too many requests. Please wait a moment and try again.' : 'We couldn’t complete your booking. Your tickets were not reserved. Please try again.');
            if (status === 409) {
                await refresh()
            }
        } finally {
            setSubmitting(false)
        }
    }

    return <div className="app-shell">
        <header className="topbar"><a className="brand" href="#top" aria-label="Music Festival home"><span
            className="brand-mark">✳</span> Music Festival</a>
            <nav><a href="#experience">The experience</a><a href="#tickets">Tickets</a></nav>
            <a className="help-link" href="mailto:hello@musicfestival.test">Need help? <span>→</span></a></header>
        <main id="top">
            <section className="hero" id="experience">
                <div className="hero-copy"><p className="eyebrow">One day. Three stages. Infinite memories.</p><h1>Live
                    music,<br/><em>shared together.</em></h1><p className="hero-text">The best moments happen when we’re
                    all in the same place, singing the same song.</p><a href="#tickets"
                                                                        className="primary-button hero-button">Find your
                    tickets <span>↓</span></a></div>
                <div className="hero-art" aria-label="Illustration of people enjoying a live concert">
                    <div className="sun">✦</div>
                    <div className="arch arch-back"/>
                    <div className="arch arch-front"/>
                    <div className="crowd"><i/><i/><i/><i/><i/><i/><i/></div>
                    <div className="spark spark-one">✦</div>
                    <div className="spark spark-two">✦</div>
                    <span className="art-label">Good music<br/>looks good on<br/>everyone.</span></div>
            </section>
            {event && <div className="event-strip">
                <span><b>{event.name}</b> / {event.date}</span><span>{event.venue} / {event.location}</span><span
                className="status-dot">● Tickets on sale now</span></div>}
            <section className="booking-section" id="tickets">
                <div className="section-heading">
                    <div><p className="eyebrow">Choose your view</p><h2>Make it <em>yours.</em></h2></div>
                    <p>Pick a ticket, bring your people,<br/>and let the good times roll.</p></div>
                {loading && <div className="state-card">Loading ticket availability…</div>}
                {!loading && error && !event && <div className="state-card error-card" role="alert">{error}
                    <button onClick={() => void refresh()}>Try again</button>
                </div>}
                {!loading && event && <>
                    <div className="tier-grid">{event.tiers.map((tier) => {
                        const quantity = quantities[tier.id] ?? 0;
                        return <article className={`tier-card ${tier.accent}`} key={tier.id}>
                            <div className="tier-top"><span
                                className="ticket-icon">{tier.id === 'vip' ? '✦' : tier.id === 'front-row' ? '↗' : '◌'}</span><span
                                className="availability">{tier.available} available</span></div>
                            <h3>{tier.name}</h3><p>{tier.description}</p>
                            <div className="tier-bottom"><strong>{money(tier.price)}<small> / person</small></strong>
                                <div className="quantity">
                                    <button aria-label={`Decrease ${tier.name} quantity`}
                                            onClick={() => updateQuantity(tier.id, quantity - 1)}
                                            disabled={quantity === 0}>−
                                    </button>
                                    <output aria-label={`${tier.name} quantity`}>{quantity}</output>
                                    <button aria-label={`Increase ${tier.name} quantity`}
                                            onClick={() => updateQuantity(tier.id, quantity + 1)}
                                            disabled={quantity >= Math.min(10, tier.available)}>+
                                    </button>
                                </div>
                            </div>
                        </article>
                    })}</div>
                    <div className="summary-wrap">
                        <div className="summary-heading">
                            <div><span className="step">02</span><h2>Your <em>lineup.</em></h2></div>
                            <span className="secure">🔒 Secure booking</span></div>
                        {selected.length === 0 ?
                            <div className="empty-summary">Your lineup is waiting. Add a ticket above to get
                                started.</div> :
                            <div className="summary-items">{selected.map((item) => <div className="summary-row"
                                                                                        key={item.tierId}>
                                <span><b>{item.tierName}</b><small>{item.quantity} × {money(item.unitPrice)}</small></span><strong>{money(item.quantity * item.unitPrice)}</strong>
                            </div>)}
                                <div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div>
                            </div>}
                        <button className="primary-button checkout-button"
                                disabled={selected.length === 0 || submitting}
                                onClick={() => void submit()}>{submitting ? 'Confirming your tickets…' : 'Book my tickets'}
                            <span>→</span></button>
                        {error && event && <p className="inline-error" role="alert">{error}</p>}<p
                        className="fine-print">By booking, you agree to our terms of service and ticket policy.</p>
                    </div>
                </>}
            </section>
        </main>
        <footer><span className="brand"><span className="brand-mark">✳</span> Music Festival</span><span>Made for the moments that matter.</span><span>© 2026 Music Festival</span>
        </footer>
        {confirmation && <div className="modal-backdrop">
            <section className="confirmation" role="dialog" aria-modal="true" aria-labelledby="confirmation-title">
                <div className="success-icon">✓</div>
                <p className="eyebrow">You’re on the list</p><h2 id="confirmation-title">See you in the <em>crowd.</em>
            </h2><p>Your tickets are confirmed. We’ve saved your spot for a night to remember.</p>
                <div className="reference"><span>Booking reference</span><b>{confirmation.bookingReference}</b></div>
                <div className="confirmation-details">{confirmation.items.map((item) => <div key={item.tierId}>
                    <span>{item.quantity} × {item.tierName}</span><b>{money(item.quantity * item.unitPrice)}</b></div>)}
                    <div><strong>Total paid</strong><strong>{money(confirmation.total)}</strong></div>
                </div>
                <button className="primary-button" onClick={() => setConfirmation(null)}>Done <span>→</span></button>
            </section>
        </div>}
    </div>
}

export default App
