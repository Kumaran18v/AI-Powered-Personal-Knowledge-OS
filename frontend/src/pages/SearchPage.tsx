import { useState } from 'react'
import { Search as SearchIcon, Clock, X, FileText, Loader } from 'lucide-react'
import { searchApi, SearchResult } from '../lib/api'
import toast from 'react-hot-toast'

export default function Search() {
    const [query, setQuery] = useState('')
    const [result, setResult] = useState<SearchResult | null>(null)
    const [loading, setLoading] = useState(false)
    const [history, setHistory] = useState<string[]>(searchApi.getHistory())

    const search = async (q: string) => {
        if (!q.trim()) return
        setLoading(true)
        setResult(null)
        try {
            const data = await searchApi.query(q.trim())
            setResult(data)
            searchApi.addHistory(q.trim())
            setHistory(searchApi.getHistory())
        } catch {
            toast.error('Search failed. Is the backend running?')
        } finally {
            setLoading(false)
        }
    }

    const clearHistory = () => {
        localStorage.removeItem('pkm_search_history')
        setHistory([])
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <h2 className="page-title">Semantic Search</h2>
                <p className="page-subtitle">Natural language search over your entire knowledge base</p>
            </div>
            <div className="page-content" style={{ maxWidth: 720 }}>

                {/* Search input */}
                <div style={{ position: 'relative', marginBottom: 24 }}>
                    <SearchIcon size={16} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                        className="input"
                        style={{ paddingLeft: 44, paddingRight: 44, fontSize: 15, height: 52, borderRadius: 14 }}
                        placeholder="Ask anything... e.g. 'What are the main ideas about machine learning?'"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && search(query)}
                        autoFocus
                    />
                    {query && (
                        <button
                            onClick={() => setQuery('')}
                            style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                <button
                    className="btn btn-primary"
                    onClick={() => search(query)}
                    disabled={loading || !query.trim()}
                    style={{ width: '100%', height: 44, marginBottom: 28, borderRadius: 12 }}
                >
                    {loading ? <><Loader size={15} className="animate-spin" /> Searching...</> : <><SearchIcon size={15} /> Search Knowledge Base</>}
                </button>

                {/* Result */}
                {result && (
                    <div className="card animate-fade-in" style={{ marginBottom: 24 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>🧠</div>
                            <span style={{ fontWeight: 600, fontSize: 14 }}>AI Answer</span>
                        </div>
                        <p style={{ fontSize: 14.5, lineHeight: 1.8, color: 'var(--text-primary)', marginBottom: 16, whiteSpace: 'pre-wrap' }}>
                            {result.answer}
                        </p>

                        {result.sources.length > 0 && (
                            <>
                                <div style={{ height: 1, background: 'var(--border)', marginBottom: 14 }} />
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>Sources used:</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                    {result.sources.map(s => (
                                        <div key={s.doc_id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 999, fontSize: 12 }}>
                                            <FileText size={11} style={{ color: 'var(--accent)' }} /> {s.title}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* Search History */}
                {!result && !loading && history.length > 0 && (
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                                <Clock size={13} /> Recent searches
                            </div>
                            <button className="btn btn-ghost btn-sm" onClick={clearHistory} style={{ fontSize: 11 }}>Clear</button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {history.map(q => (
                                <button
                                    key={q}
                                    onClick={() => { setQuery(q); search(q) }}
                                    className="btn btn-secondary"
                                    style={{ justifyContent: 'flex-start', textAlign: 'left', gap: 10, fontSize: 13 }}
                                >
                                    <Clock size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                                    {q}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Empty state */}
                {!result && !loading && history.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '40px 0' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.8 }}>
                            Search uses hybrid <strong style={{ color: 'var(--text-primary)' }}>dense + BM25</strong> retrieval across all your documents.<br />
                            Try: <em>"What did I learn about neural networks?"</em>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
