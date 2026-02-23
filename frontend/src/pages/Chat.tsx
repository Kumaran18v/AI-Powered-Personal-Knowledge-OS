import { useEffect, useRef, useState } from 'react'
import { Send, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { chatApi, settingsApi } from '../lib/api'

interface Session { id: string; title: string; created_at: string }

interface Message {
    role: 'user' | 'assistant'
    content: string
    sources?: { doc_id: string; title: string }[]
    streaming?: boolean
}

export default function Chat() {
    const [sessions, setSessions] = useState<Session[]>([])
    const [sessionId, setSessionId] = useState<string | null>(null)
    const [messages, setMessages] = useState<Message[]>([])
    const [input, setInput] = useState('')
    const [connected, setConnected] = useState(false)
    const wsRef = useRef<WebSocket | null>(null)
    const bottomRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        chatApi.listSessions().then(setSessions as any).catch(() => { })
    }, [])

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    const startSession = async () => {
        const s = await chatApi.createSession()
        setSessions(prev => [s as Session, ...prev])
        openSession(s.id)
    }

    const deleteSession = async (id: string) => {
        try {
            await chatApi.deleteSession(id)
            setSessions(prev => prev.filter(s => s.id !== id))
            if (sessionId === id) { setSessionId(null); setMessages([]) }
        } catch { toast.error('Could not delete session') }
    }

    const openSession = async (id: string) => {
        setSessionId(id)
        setMessages([])
        wsRef.current?.close()

        // Convert API URL http→ws, https→wss (from Settings)
        const apiUrl = settingsApi.get().apiUrl
        const wsBase = apiUrl.replace(/^https?/, (m) => m === 'https' ? 'wss' : 'ws')
        const wsUrl = `${wsBase}/api/v1/chat/ws/${id}`
        const ws = new WebSocket(wsUrl)
        wsRef.current = ws

        ws.onopen = () => setConnected(true)
        ws.onclose = () => setConnected(false)
        ws.onerror = () => toast.error('WebSocket connection failed. Is the backend running?')

        ws.onmessage = (e) => {
            const data = JSON.parse(e.data)
            if (data.type === 'token') {
                setMessages(prev => {
                    const msgs = [...prev]
                    const last = msgs[msgs.length - 1]
                    if (last?.role === 'assistant' && last.streaming) {
                        return [...msgs.slice(0, -1), { ...last, content: last.content + data.content }]
                    }
                    return [...msgs, { role: 'assistant', content: data.content, streaming: true }]
                })
            } else if (data.type === 'done') {
                setMessages(prev => {
                    const msgs = [...prev]
                    const last = msgs[msgs.length - 1]
                    if (last?.role === 'assistant') {
                        return [...msgs.slice(0, -1), { ...last, streaming: false }]
                    }
                    return msgs
                })
            } else if (data.type === 'error') {
                toast.error('AI error: ' + data.content)
            }
        }

        // Load existing message history
        const history = await chatApi.getMessages(id)
        setMessages(history as Message[])
    }

    const sendMessage = () => {
        if (!input.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
        const userMsg: Message = { role: 'user', content: input }
        setMessages(prev => [...prev, userMsg])
        wsRef.current.send(JSON.stringify({ message: input }))
        setInput('')
    }

    return (
        <div className="animate-fade-in" style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
            {/* Session sidebar */}
            <div style={{ width: 224, borderRight: '1px solid var(--border)', padding: '16px 10px', display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto' }}>
                <button className="btn btn-primary" style={{ borderRadius: 8 }} onClick={startSession}>
                    <Plus size={14} /> New Chat
                </button>
                {sessions.map(s => (
                    <div key={s.id} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <button
                            onClick={() => openSession(s.id)}
                            className={`nav-item${s.id === sessionId ? ' active' : ''}`}
                            style={{ borderRadius: 8, textAlign: 'left', fontSize: 12.5, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                            💬 {s.title}
                        </button>
                        <button
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-muted)', display: 'flex', flexShrink: 0 }}
                            title="Delete session"
                            onClick={() => deleteSession(s.id)}
                        >
                            <Trash2 size={11} />
                        </button>
                    </div>
                ))}
            </div>

            {/* Chat area */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '20px 28px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Ask Your Knowledge Base</h2>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            Grounded answers — every response cites its source documents
                        </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: connected ? 'var(--success)' : 'var(--text-muted)' }}>
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: connected ? 'var(--success)' : 'var(--border)' }} />
                        {connected ? 'Connected' : sessionId ? 'Connecting…' : 'Select a session'}
                    </div>
                </div>

                <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
                    {messages.length === 0 && (
                        <div style={{ textAlign: 'center', marginTop: 80, color: 'var(--text-secondary)' }}>
                            <div style={{ fontSize: 40, marginBottom: 12 }}>🧠</div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 15 }}>Ask anything about your knowledge base</div>
                            <div style={{ fontSize: 13, marginTop: 8 }}>Your AI will only answer from your uploaded documents</div>
                            <div style={{ marginTop: 20, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                                {['Summarize my recent notes', 'What are the key concepts of...', 'Compare these two topics'].map(q => (
                                    <button key={q} className="btn btn-secondary btn-sm" onClick={() => setInput(q)}>{q}</button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((msg, i) => (
                        <div key={i} className={`chat-message ${msg.role}`}>
                            <div className={`chat-avatar ${msg.role}`}>
                                {msg.role === 'user' ? 'U' : '🧠'}
                            </div>
                            <div>
                                <div className={`chat-bubble ${msg.role}`}>
                                    {msg.content}
                                    {msg.streaming && (
                                        <div className="typing-indicator" style={{ marginTop: 6 }}>
                                            <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
                                        </div>
                                    )}
                                </div>
                                {msg.sources && msg.sources.length > 0 && (
                                    <div className="chat-sources">
                                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sources:</span>
                                        {msg.sources.map(s => (
                                            <span key={s.doc_id} className="source-chip">📄 {s.title}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    <div ref={bottomRef} />
                </div>

                <div className="chat-input-bar" style={{ padding: '16px 28px 20px' }}>
                    <div className="chat-input-wrapper">
                        <textarea
                            className="input chat-input"
                            placeholder="Ask about your documents… (Enter to send, Shift+Enter for new line)"
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                            rows={1}
                        />
                    </div>
                    <button
                        className="btn btn-primary"
                        onClick={sendMessage}
                        disabled={!connected || !input.trim()}
                        style={{ height: 50, minWidth: 50, padding: '0 16px' }}
                    >
                        <Send size={16} />
                    </button>
                </div>
            </div>
        </div>
    )
}
