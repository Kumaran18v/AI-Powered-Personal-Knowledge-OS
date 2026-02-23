import { useState, useEffect, useRef } from 'react'
import { Plus, Save, Trash2, Tag, Search } from 'lucide-react'
import { notesApi, Note } from '../lib/api'
import toast from 'react-hot-toast'

const NOTE_COLORS = ['#7c5cfc', '#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#ec4899']

export default function Notes() {
    const [notes, setNotes] = useState<Note[]>(notesApi.list())
    const [selected, setSelected] = useState<Note | null>(null)
    const [search, setSearch] = useState('')
    const [editTitle, setEditTitle] = useState('')
    const [editContent, setEditContent] = useState('')
    const [editTags, setEditTags] = useState<string[]>([])
    const [tagInput, setTagInput] = useState('')
    const [color, setColor] = useState(NOTE_COLORS[0])
    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

    const refresh = () => setNotes(notesApi.list())

    const createNote = () => {
        const note: Note = {
            id: crypto.randomUUID(),
            title: 'Untitled Note',
            content: '',
            tags: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }
        notesApi.save(note)
        refresh()
        openNote(note)
    }

    const openNote = (note: Note) => {
        setSelected(note)
        setEditTitle(note.title)
        setEditContent(note.content)
        setEditTags(note.tags)
    }

    const autoSave = (title: string, content: string, tags: string[]) => {
        if (!selected) return
        if (saveTimeout.current) clearTimeout(saveTimeout.current)
        saveTimeout.current = setTimeout(() => {
            const updated = notesApi.save({ ...selected, title, content, tags })
            setSelected(updated)
            refresh()
        }, 700)
    }

    const deleteNote = (id: string) => {
        notesApi.delete(id)
        if (selected?.id === id) { setSelected(null) }
        refresh()
        toast.success('Note deleted')
    }

    const addTag = () => {
        if (!tagInput.trim()) return
        const newTags = [...editTags, tagInput.trim().toLowerCase()]
        setEditTags(newTags)
        setTagInput('')
        autoSave(editTitle, editContent, newTags)
    }

    const removeTag = (tag: string) => {
        const newTags = editTags.filter(t => t !== tag)
        setEditTags(newTags)
        autoSave(editTitle, editContent, newTags)
    }

    const filtered = notes.filter(n =>
        n.title.toLowerCase().includes(search.toLowerCase()) ||
        n.content.toLowerCase().includes(search.toLowerCase()) ||
        n.tags.some(t => t.includes(search.toLowerCase()))
    )

    return (
        <div className="animate-fade-in" style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
            {/* Notes sidebar */}
            <div style={{ width: 260, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '20px 16px 12px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Notes</h2>
                        <button className="btn btn-primary btn-sm" onClick={createNote}>
                            <Plus size={13} /> New
                        </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                        <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                        <input
                            className="input"
                            style={{ paddingLeft: 30, fontSize: 12.5 }}
                            placeholder="Search notes..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '8px 8px' }}>
                    {filtered.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)', fontSize: 13 }}>
                            {search ? 'No matching notes' : 'No notes yet.\nClick "+ New" to start'}
                        </div>
                    )}
                    {filtered.map(note => (
                        <div
                            key={note.id}
                            onClick={() => openNote(note)}
                            style={{
                                padding: '10px 12px',
                                borderRadius: 10,
                                cursor: 'pointer',
                                marginBottom: 4,
                                background: selected?.id === note.id ? 'var(--accent-dim)' : 'transparent',
                                border: `1px solid ${selected?.id === note.id ? 'rgba(124,92,252,0.25)' : 'transparent'}`,
                                transition: 'all 0.15s',
                            }}
                            onMouseEnter={e => { if (selected?.id !== note.id) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-hover)' }}
                            onMouseLeave={e => { if (selected?.id !== note.id) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div style={{ fontSize: 13, fontWeight: 500, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {note.title || 'Untitled'}
                                </div>
                                <button
                                    className="btn btn-ghost btn-icon"
                                    style={{ padding: 3, opacity: 0.5 }}
                                    onClick={e => { e.stopPropagation(); deleteNote(note.id) }}
                                >
                                    <Trash2 size={11} />
                                </button>
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {note.content?.slice(0, 60) || 'Empty note'}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 4 }}>
                                {new Date(note.updated_at).toLocaleDateString()}
                            </div>
                            {note.tags.length > 0 && (
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
                                    {note.tags.slice(0, 3).map(t => (
                                        <span key={t} style={{ fontSize: 9.5, padding: '1px 6px', background: 'var(--accent-dim)', color: 'var(--accent)', borderRadius: 999 }}>
                                            {t}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text-muted)' }}>
                    {notes.length} note{notes.length !== 1 ? 's' : ''} · Saved locally
                </div>
            </div>

            {/* Editor area */}
            {selected ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    {/* Title bar */}
                    <div style={{ padding: '16px 28px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12, alignItems: 'center' }}>
                        <input
                            className="input"
                            style={{ fontSize: 18, fontWeight: 700, background: 'transparent', border: 'none', padding: '4px 0', boxShadow: 'none', flex: 1 }}
                            value={editTitle}
                            onChange={e => { setEditTitle(e.target.value); autoSave(e.target.value, editContent, editTags) }}
                            placeholder="Note title..."
                        />
                        <div style={{ fontSize: 11, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Save size={11} /> Auto-saved
                        </div>
                    </div>

                    {/* Tags bar */}
                    <div style={{ padding: '10px 28px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Tag size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                        {editTags.map(t => (
                            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, padding: '2px 8px', background: 'var(--accent-dim)', color: 'var(--accent)', borderRadius: 999, cursor: 'pointer' }}
                                onClick={() => removeTag(t)}>
                                {t} ×
                            </span>
                        ))}
                        <input
                            style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', minWidth: 80 }}
                            placeholder="Add tag..."
                            value={tagInput}
                            onChange={e => setTagInput(e.target.value)}
                            onKeyDown={e => (e.key === 'Enter' || e.key === ',') && addTag()}
                        />
                    </div>

                    {/* Editor */}
                    <textarea
                        style={{
                            flex: 1, border: 'none', background: 'transparent', outline: 'none',
                            padding: '24px 28px', fontSize: 14.5, lineHeight: 1.8, color: 'var(--text-primary)',
                            fontFamily: 'var(--font-sans)', resize: 'none',
                        }}
                        value={editContent}
                        onChange={e => { setEditContent(e.target.value); autoSave(editTitle, e.target.value, editTags) }}
                        placeholder="Start writing your thoughts, ideas, or research notes...

You can use plain text. Your notes are stored locally and searchable.
Tip: Add tags above to organize and filter your notes."
                    />

                    {/* Word count */}
                    <div style={{ padding: '8px 28px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text-muted)', display: 'flex', justifyContent: 'flex-end' }}>
                        {editContent.split(/\s+/).filter(Boolean).length} words · {editContent.length} characters
                    </div>
                </div>
            ) : (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-secondary)' }}>
                    <div style={{ fontSize: 48 }}>📝</div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 15 }}>Select a note or create one</div>
                    <div style={{ fontSize: 13 }}>Notes are saved locally in your browser</div>
                    <button className="btn btn-primary" onClick={createNote} style={{ marginTop: 8 }}>
                        <Plus size={15} /> Create Note
                    </button>
                </div>
            )}
        </div>
    )
}
