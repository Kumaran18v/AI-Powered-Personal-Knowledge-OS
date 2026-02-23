import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, RotateCcw, Plus, Trash2 } from 'lucide-react'
import { flashcardsApi, Flashcard } from '../lib/api'
import toast from 'react-hot-toast'

export default function Flashcards() {
    const [cards, setCards] = useState<Flashcard[]>([])
    const [index, setIndex] = useState(0)
    const [flipped, setFlipped] = useState(false)
    const [loading, setLoading] = useState(true)
    const [dueOnly, setDueOnly] = useState(false)
    const [rating, setRating] = useState(false)

    const fetchCards = async () => {
        setLoading(true)
        try {
            const data = await flashcardsApi.list(dueOnly)
            setCards(data)
            setIndex(0)
            setFlipped(false)
        } catch {
            toast.error('Could not load flashcards. Is the backend running?')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchCards() }, [dueOnly])

    const rateCard = async (quality: number) => {
        const card = cards[index]
        if (!card) return
        setRating(true)
        try {
            const updated = await flashcardsApi.review(card.id, quality)
            setCards(prev => prev.map(c => c.id === card.id ? { ...c, ...updated } : c))
            setFlipped(false)
            setTimeout(() => setIndex(i => (i + 1) % cards.length), 350)
        } catch {
            toast.error('Failed to save review')
        } finally {
            setRating(false)
        }
    }

    const deleteCard = async (id: string) => {
        await flashcardsApi.delete(id)
        const remaining = cards.filter(c => c.id !== id)
        setCards(remaining)
        setIndex(i => Math.min(i, Math.max(0, remaining.length - 1)))
        toast.success('Card deleted')
    }

    const current = cards[index]

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 className="page-title">Flashcard Review</h2>
                        <p className="page-subtitle">
                            {cards.length > 0
                                ? `${index + 1} of ${cards.length} cards · SM-2 spaced repetition`
                                : 'AI-generated from your documents'}
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={dueOnly}
                                onChange={e => setDueOnly(e.target.checked)}
                                style={{ accentColor: 'var(--accent)', width: 14, height: 14 }}
                            />
                            <span style={{ color: 'var(--text-secondary)' }}>Due only</span>
                        </label>
                        <button className="btn btn-secondary btn-sm" onClick={fetchCards}>Refresh</button>
                    </div>
                </div>
            </div>
            <div className="page-content">

                {loading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text-secondary)', padding: '40px 0' }}>
                        <div className="loading-spinner" /> Loading flashcards…
                    </div>
                )}

                {!loading && cards.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: 48, marginBottom: 16 }}>🎴</div>
                        <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>No flashcards yet</div>
                        <div style={{ fontSize: 13, marginTop: 6, maxWidth: 380, margin: '8px auto 0', lineHeight: 1.7 }}>
                            Flashcards are auto-generated when you ingest documents.
                            They'll appear here once document processing is complete.
                            {dueOnly && <><br />Try disabling <strong>Due only</strong> to see all cards.</>}
                        </div>
                    </div>
                )}

                {!loading && current && (
                    <div style={{ maxWidth: 640, margin: '0 auto' }}>
                        {/* Progress bar */}
                        <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginBottom: 24, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${((index + 1) / cards.length) * 100}%`, background: 'var(--gradient)', transition: 'width 0.4s ease' }} />
                        </div>

                        {/* Card */}
                        <div className="flashcard-container">
                            <div
                                className={`flashcard${flipped ? ' flipped' : ''}`}
                                onClick={() => setFlipped(f => !f)}
                            >
                                <div className="flashcard-face flashcard-front">
                                    <div className="flashcard-label">Question — click to reveal answer</div>
                                    <div className="flashcard-text">{current.question}</div>
                                </div>
                                <div className="flashcard-face flashcard-back">
                                    <div className="flashcard-label">Answer</div>
                                    <div className="flashcard-text">{current.answer}</div>
                                </div>
                            </div>
                        </div>

                        {/* Rating buttons — shown after flip */}
                        {flipped && (
                            <div className="animate-fade-in" style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24 }}>
                                <button className="btn btn-danger" onClick={() => rateCard(1)} disabled={rating} style={{ flex: 1 }}>
                                    <XCircle size={15} /> Didn't know
                                </button>
                                <button className="btn btn-secondary" onClick={() => rateCard(3)} disabled={rating} style={{ flex: 1 }}>
                                    <RotateCcw size={15} /> Kind of
                                </button>
                                <button className="btn btn-primary" onClick={() => rateCard(5)} disabled={rating} style={{ flex: 1 }}>
                                    <CheckCircle size={15} /> Got it!
                                </button>
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                Review again in <strong>{current.interval_days}</strong> day{current.interval_days !== 1 ? 's' : ''} · EF: {current.ease_factor.toFixed(2)}
                            </div>
                            <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => deleteCard(current.id)}
                                style={{ color: 'var(--danger)', fontSize: 11 }}
                            >
                                <Trash2 size={11} /> Delete card
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
