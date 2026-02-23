import { useEffect, useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import { Upload, Link, Trash2, RefreshCw } from 'lucide-react'
import { documentsApi, Document } from '../lib/api'

export default function Library() {
    const [docs, setDocs] = useState<Document[]>([])
    const [loading, setLoading] = useState(true)
    const [urlInput, setUrlInput] = useState('')
    const [urlType, setUrlType] = useState<'url' | 'youtube'>('url')
    const [uploading, setUploading] = useState(false)

    const fetchDocs = () => {
        documentsApi.list().then(setDocs).finally(() => setLoading(false))
    }

    useEffect(() => {
        fetchDocs()
        const interval = setInterval(fetchDocs, 4000)
        return () => clearInterval(interval)
    }, [])

    const onDrop = useCallback(async (files: File[]) => {
        for (const file of files) {
            setUploading(true)
            try {
                await documentsApi.upload(file)
                toast.success(`"${file.name}" queued for ingestion`)
                fetchDocs()
            } catch {
                toast.error(`Failed to upload "${file.name}"`)
            } finally {
                setUploading(false)
            }
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            'text/plain': ['.txt'],
            'text/markdown': ['.md'],
            'image/*': ['.jpg', '.jpeg', '.png', '.webp'],
        },
    })

    const ingestUrl = async () => {
        if (!urlInput.trim()) return
        try {
            await documentsApi.ingestUrl(urlInput.trim(), urlType)
            toast.success('URL queued for ingestion')
            setUrlInput('')
            fetchDocs()
        } catch {
            toast.error('Failed to ingest URL')
        }
    }

    const deleteDoc = async (id: string, title: string) => {
        if (!confirm(`Delete "${title}"?`)) return
        await documentsApi.delete(id)
        toast.success('Document deleted')
        fetchDocs()
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 className="page-title">Knowledge Library</h2>
                        <p className="page-subtitle">{docs.length} documents · Import via file upload or URL</p>
                    </div>
                    <button className="btn btn-ghost btn-icon" onClick={fetchDocs} title="Refresh">
                        <RefreshCw size={16} />
                    </button>
                </div>
            </div>
            <div className="page-content">

                {/* File Drop Zone */}
                <div {...getRootProps()} className={`dropzone${isDragActive ? ' dragging' : ''}`} style={{ marginBottom: 20 }}>
                    <input {...getInputProps()} />
                    <div style={{ fontSize: 36, marginBottom: 12 }}>{uploading ? '⏳' : '📂'}</div>
                    <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>
                        {isDragActive ? 'Drop files here...' : 'Drop files or click to upload'}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        PDF · DOCX · TXT · Markdown · Images (OCR) — up to 50 MB
                    </div>
                    {uploading && (
                        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', color: 'var(--accent)' }}>
                            <div className="loading-spinner" />
                            <span style={{ fontSize: 13 }}>Uploading...</span>
                        </div>
                    )}
                </div>

                {/* URL Ingestion */}
                <div className="card" style={{ marginBottom: 24 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Link size={15} style={{ color: 'var(--accent)' }} /> Import from URL
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <select
                            value={urlType}
                            onChange={e => setUrlType(e.target.value as 'url' | 'youtube')}
                            className="input"
                            style={{ width: 120, flex: 'none' }}
                        >
                            <option value="url">Web Page</option>
                            <option value="youtube">YouTube</option>
                        </select>
                        <input
                            className="input"
                            placeholder={urlType === 'youtube' ? 'https://youtube.com/watch?v=...' : 'https://example.com/article'}
                            value={urlInput}
                            onChange={e => setUrlInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && ingestUrl()}
                        />
                        <button className="btn btn-primary" onClick={ingestUrl} style={{ flex: 'none' }}>
                            <Upload size={15} /> Import
                        </button>
                    </div>
                </div>

                {/* Document Grid */}
                {loading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text-secondary)', padding: '32px 0' }}>
                        <div className="loading-spinner" /> Loading documents...
                    </div>
                ) : (
                    <div className="doc-grid">
                        {docs.map(doc => (
                            <div key={doc.id} className="card doc-card animate-fade-in">
                                <div className="doc-card-header">
                                    <div className="doc-icon" style={{ background: 'var(--accent-dim)' }}>
                                        {docTypeEmoji(doc.doc_type)}
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div className="doc-title">{doc.title}</div>
                                        <div className="doc-meta" style={{ marginTop: 4 }}>
                                            <span>{doc.doc_type.toUpperCase()}</span>
                                            {doc.word_count > 0 && <span>{doc.word_count.toLocaleString()} words</span>}
                                            {doc.chunk_count > 0 && <span>{doc.chunk_count} chunks</span>}
                                        </div>
                                    </div>
                                    <button
                                        className="btn btn-ghost btn-icon btn-sm"
                                        onClick={() => deleteDoc(doc.id, doc.title)}
                                        title="Delete"
                                    >
                                        <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                                    </button>
                                </div>

                                {doc.summary && <p className="doc-summary">{doc.summary}</p>}

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span className={`badge badge-${doc.status}`}>
                                        {doc.status === 'processing' && '⏳ '}
                                        {doc.status}
                                    </span>
                                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                        {new Date(doc.created_at).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && docs.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: 48, marginBottom: 16 }}>📂</div>
                        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>No documents yet</div>
                        <div style={{ fontSize: 13, marginTop: 6 }}>Upload a file or import a URL to get started</div>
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
