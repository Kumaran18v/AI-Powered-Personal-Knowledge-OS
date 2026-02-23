import { useEffect, useState } from 'react'
import { FileText, MessageSquare, Share2, BookOpen, TrendingUp, Clock } from 'lucide-react'
import { documentsApi, Document } from '../lib/api'

export default function Dashboard() {
    const [docs, setDocs] = useState<Document[]>([])

    useEffect(() => {
        documentsApi.list().then(setDocs).catch(() => { })
    }, [])

    const completed = docs.filter(d => d.status === 'completed')
    const totalWords = completed.reduce((a, d) => a + (d.word_count || 0), 0)
    const totalChunks = completed.reduce((a, d) => a + (d.chunk_count || 0), 0)
    const recent = [...docs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5)

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <h2 className="page-title">Dashboard</h2>
                <p className="page-subtitle">Your AI-powered knowledge overview</p>
            </div>
            <div className="page-content">

                {/* Stats */}
                <div className="stats-grid">
                    {[
                        { label: 'Documents', value: completed.length, icon: FileText, color: '#7c5cfc' },
                        { label: 'Words Indexed', value: totalWords.toLocaleString(), icon: TrendingUp, color: '#10b981' },
                        { label: 'Vector Chunks', value: totalChunks.toLocaleString(), icon: Share2, color: '#3b82f6' },
                        { label: 'Total Ingested', value: docs.length, icon: Clock, color: '#f59e0b' },
                    ].map(stat => (
                        <div key={stat.label} className="stat-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <div className="stat-value">{stat.value}</div>
                                    <div className="stat-label">{stat.label}</div>
                                </div>
                                <div style={{
                                    width: 36, height: 36, borderRadius: 8,
                                    background: `${stat.color}20`,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                    <stat.icon size={18} style={{ color: stat.color }} />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Feature Cards Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
                    {[
                        { icon: '🔍', title: 'Semantic Search', desc: 'Natural language queries over your entire knowledge base using hybrid dense + BM25 retrieval.' },
                        { icon: '💬', title: 'Conversational AI', desc: 'Multi-turn chat grounded strictly in your documents. Every answer is cited with sources.' },
                        { icon: '🕸️', title: 'Knowledge Graph', desc: 'Automatically extracted entity-relationship graph. Discover hidden connections.' },
                        { icon: '🎴', title: 'Spaced Repetition', desc: 'AI-generated flashcards with SM-2 scheduling. Learn from your own documents.' },
                    ].map(f => (
                        <div key={f.title} className="card">
                            <div style={{ fontSize: 24, marginBottom: 8 }}>{f.icon}</div>
                            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{f.title}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{f.desc}</div>
                        </div>
                    ))}
                </div>

                {/* Recent Docs */}
                {recent.length > 0 && (
                    <div className="card">
                        <div style={{ fontWeight: 600, marginBottom: 14, fontSize: 14 }}>Recent Documents</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {recent.map(doc => (
                                <div key={doc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span style={{ fontSize: 16 }}>{docTypeEmoji(doc.doc_type)}</span>
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 500 }}>{doc.title}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{doc.word_count?.toLocaleString()} words · {doc.chunk_count} chunks</div>
                                        </div>
                                    </div>
                                    <span className={`badge badge-${doc.status}`}>{doc.status}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {docs.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: 48, marginBottom: 16 }}>🧠</div>
                        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>Your knowledge base is empty</div>
                        <div style={{ fontSize: 13, marginTop: 8 }}>Go to Library to upload your first document</div>
                    </div>
                )}
            </div>
        </div>
    )
}

function docTypeEmoji(type: string) {
    const map: Record<string, string> = { pdf: '📄', docx: '📝', txt: '🗒️', markdown: '📋', image: '🖼️', url: '🌐', youtube: '🎬' }
    return map[type] || '📁'
}
