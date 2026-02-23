import { useEffect, useState } from 'react'
import { Plus, Trash2, Tag as TagIcon } from 'lucide-react'
import { tagsApi, Tag, documentsApi, Document } from '../lib/api'
import toast from 'react-hot-toast'

const PRESET_COLORS = ['#7c5cfc', '#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#06b6d4']

export default function Tags() {
    const [tags, setTags] = useState<Tag[]>([])
    const [docs, setDocs] = useState<Document[]>([])
    const [newTag, setNewTag] = useState('')
    const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0])
    const [loading, setLoading] = useState(true)

    const fetchAll = async () => {
        try {
            const [t, d] = await Promise.all([tagsApi.list(), documentsApi.list()])
            setTags(t)
            setDocs(d)
        } catch {
            toast.error('Failed to load tags. Is the backend running?')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchAll() }, [])

    const createTag = async () => {
        if (!newTag.trim()) return
        try {
            await tagsApi.create(newTag.trim(), selectedColor)
            setNewTag('')
            toast.success(`Tag "${newTag}" created`)
            fetchAll()
        } catch (e: any) {
            toast.error(e.response?.data?.detail || 'Tag already exists')
        }
    }

    const deleteTag = async (id: string, name: string) => {
        if (!confirm(`Delete tag "${name}"? It will be removed from all documents.`)) return
        await tagsApi.delete(id)
        toast.success('Tag deleted')
        fetchAll()
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <h2 className="page-title">Tags</h2>
                <p className="page-subtitle">{tags.length} tags · auto-generated and manually created</p>
            </div>
            <div className="page-content">

                {/* Create Tag */}
                <div className="card" style={{ marginBottom: 24, maxWidth: 520 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <TagIcon size={15} style={{ color: 'var(--accent)' }} /> Create Tag
                    </div>

                    {/* Color picker */}
                    <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                        {PRESET_COLORS.map(c => (
                            <div
                                key={c}
                                onClick={() => setSelectedColor(c)}
                                style={{
                                    width: 22, height: 22, borderRadius: '50%', background: c, cursor: 'pointer',
                                    outline: selectedColor === c ? `3px solid ${c}` : 'none',
                                    outlineOffset: 2,
                                    transform: selectedColor === c ? 'scale(1.15)' : 'scale(1)',
                                    transition: 'all 0.15s',
                                }}
                            />
                        ))}
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                        <input
                            className="input"
                            placeholder="Tag name..."
                            value={newTag}
                            onChange={e => setNewTag(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && createTag()}
                        />
                        <button className="btn btn-primary" onClick={createTag} style={{ flex: 'none' }}>
                            <Plus size={14} /> Add
                        </button>
                    </div>
                </div>

                {/* Tag Grid */}
                {loading ? (
                    <div style={{ display: 'flex', gap: 12, color: 'var(--text-secondary)' }}>
                        <div className="loading-spinner" /> Loading tags...
                    </div>
                ) : tags.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>🏷️</div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No tags yet</div>
                        <div style={{ fontSize: 13, marginTop: 6 }}>Tags are auto-created when documents are ingested</div>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                        {tags.map(tag => {
                            const tagDocCount = docs.filter((d: any) => d.tags?.some((t: any) => t.name === tag.name || t === tag.name)).length
                            return (
                                <div key={tag.id} className="card" style={{ padding: '14px 16px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <div style={{ width: 10, height: 10, borderRadius: '50%', background: tag.color }} />
                                            <span style={{ fontWeight: 600, fontSize: 13 }}>{tag.name}</span>
                                        </div>
                                        <button
                                            className="btn btn-ghost btn-icon btn-sm"
                                            onClick={() => deleteTag(tag.id, tag.name)}
                                        >
                                            <Trash2 size={12} style={{ color: 'var(--danger)' }} />
                                        </button>
                                    </div>
                                    <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--text-muted)' }}>
                                        {tagDocCount} document{tagDocCount !== 1 ? 's' : ''}
                                    </div>
                                    <div style={{
                                        marginTop: 8, height: 3, borderRadius: 2,
                                        background: `linear-gradient(90deg, ${tag.color}, transparent)`,
                                        opacity: 0.5,
                                    }} />
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}
