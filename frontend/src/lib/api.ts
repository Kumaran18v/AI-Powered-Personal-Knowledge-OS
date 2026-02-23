import axios from 'axios'
import toast from 'react-hot-toast'

// ── Config ────────────────────────────────────────────────────
const getBaseURL = () => {
    // Allow runtime override via localStorage (Settings page)
    const stored = localStorage.getItem('pkm_api_url')
    if (stored) return stored
    return import.meta.env.VITE_API_URL || 'http://localhost:8000'
}

export const api = axios.create({
    baseURL: `${getBaseURL()}/api/v1`,
    timeout: 30000,
})

// ── Interceptors ───────────────────────────────────────────────
api.interceptors.response.use(
    res => res,
    err => {
        if (err.code === 'ERR_NETWORK' || err.code === 'ECONNREFUSED') {
            toast.error('Cannot reach backend. Is the server running on port 8000?', { id: 'network-err', duration: 5000 })
        } else if (err.response?.status === 500) {
            toast.error('Server error. Check backend logs.')
        }
        return Promise.reject(err)
    }
)

// ── Types ─────────────────────────────────────────────────────
export interface Document {
    id: string
    title: string
    doc_type: string
    status: 'pending' | 'processing' | 'completed' | 'failed'
    chunk_count: number
    word_count: number
    summary?: string
    created_at: string
}

export interface Note {
    id: string
    title: string
    content: string
    tags: string[]
    created_at: string
    updated_at: string
}

export interface SearchResult {
    answer: string
    sources: { doc_id: string; title: string; doc_type: string }[]
}

export interface GraphData {
    nodes: { id: string; label: string; type: string; connections: number; doc_id: string }[]
    edges: { source: string; target: string; relation: string }[]
}

export interface Tag { id: string; name: string; color: string }

// ── Documents ──────────────────────────────────────────────────
export const documentsApi = {
    list: () => api.get<Document[]>('/documents/').then(r => r.data),
    upload: (file: File, title?: string) => {
        const form = new FormData()
        form.append('file', file)
        if (title) form.append('title', title)
        return api.post<{ id: string; status: string }>('/documents/upload', form)
    },
    ingestUrl: (url: string, doc_type: 'url' | 'youtube' = 'url') =>
        api.post<{ id: string; status: string }>('/documents/url', { url, doc_type }),
    delete: (id: string) => api.delete(`/documents/${id}`),
}

// ── Notes (local-only, stored in localStorage) ─────────────────
export const notesApi = {
    list: (): Note[] => {
        try { return JSON.parse(localStorage.getItem('pkm_notes') || '[]') }
        catch { return [] }
    },
    save: (note: Note) => {
        const notes = notesApi.list()
        const idx = notes.findIndex(n => n.id === note.id)
        const now = new Date().toISOString()
        const updated = { ...note, updated_at: now }
        if (idx >= 0) notes[idx] = updated
        else notes.unshift({ ...updated, created_at: now })
        localStorage.setItem('pkm_notes', JSON.stringify(notes))
        return updated
    },
    delete: (id: string) => {
        const notes = notesApi.list().filter(n => n.id !== id)
        localStorage.setItem('pkm_notes', JSON.stringify(notes))
    },
}

// ── Search ─────────────────────────────────────────────────────
export const searchApi = {
    query: (query: string, filter_doc_type?: string) =>
        api.post<SearchResult>('/search/', { query, top_k: 8, filter_doc_type }).then(r => r.data),
    // Local search history
    getHistory: (): string[] => JSON.parse(localStorage.getItem('pkm_search_history') || '[]'),
    addHistory: (q: string) => {
        const h = searchApi.getHistory().filter(x => x !== q).slice(0, 19)
        localStorage.setItem('pkm_search_history', JSON.stringify([q, ...h]))
    },
}

// ── Chat ──────────────────────────────────────────────────────
export interface ChatSession { id: string; title: string; created_at: string }

export const chatApi = {
    createSession: () => api.post<ChatSession>('/chat/sessions').then(r => r.data),
    listSessions: () => api.get<ChatSession[]>('/chat/sessions').then(r => r.data),
    getMessages: (sessionId: string) =>
        api.get<{ role: string; content: string; sources?: string[] }[]>(`/chat/sessions/${sessionId}/messages`).then(r => r.data),
    deleteSession: (sessionId: string) => api.delete(`/chat/sessions/${sessionId}`),
}

// ── Graph ─────────────────────────────────────────────────────
export const graphApi = {
    get: () => api.get<GraphData>('/graph/').then(r => r.data),
}

// ── Flashcards ────────────────────────────────────────────────
export interface Flashcard {
    id: string
    document_id: string
    question: string
    answer: string
    ease_factor: number
    interval_days: number
    repetitions: number
    next_review: string
}

export const flashcardsApi = {
    list: (dueOnly = false) =>
        api.get<Flashcard[]>('/flashcards/', { params: { due_only: dueOnly } }).then(r => r.data),
    review: (id: string, quality: number) =>
        api.patch(`/flashcards/${id}/review`, { quality }).then(r => r.data),
    create: (document_id: string, question: string, answer: string) =>
        api.post('/flashcards/', { document_id, question, answer }).then(r => r.data),
    delete: (id: string) => api.delete(`/flashcards/${id}`),
}

// ── Tags ──────────────────────────────────────────────────────
export const tagsApi = {
    list: () => api.get<Tag[]>('/tags/').then(r => r.data),
    create: (name: string, color?: string) => api.post('/tags/', { name, color }).then(r => r.data),
    delete: (id: string) => api.delete(`/tags/${id}`),
}

// ── Settings (localStorage) ───────────────────────────────────
export const settingsApi = {
    get: () => ({
        apiUrl: localStorage.getItem('pkm_api_url') || 'http://localhost:8000',
        openaiKey: localStorage.getItem('pkm_openai_key') || '',
        useLocalLLM: localStorage.getItem('pkm_use_local') === 'true',
        theme: (localStorage.getItem('pkm_theme') || 'dark') as 'dark' | 'light',
    }),
    save: (s: { apiUrl?: string; openaiKey?: string; useLocalLLM?: boolean; theme?: string }) => {
        if (s.apiUrl !== undefined) localStorage.setItem('pkm_api_url', s.apiUrl)
        if (s.openaiKey !== undefined) localStorage.setItem('pkm_openai_key', s.openaiKey)
        if (s.useLocalLLM !== undefined) localStorage.setItem('pkm_use_local', String(s.useLocalLLM))
        if (s.theme !== undefined) localStorage.setItem('pkm_theme', s.theme)
    },
}
