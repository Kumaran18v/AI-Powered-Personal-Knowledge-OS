import { useState, useEffect } from 'react'
import { settingsApi } from '../lib/api'
import { Save, Server, Key, Brain, Palette, CheckCircle, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function Settings() {
    const [settings, setSettings] = useState(settingsApi.get())
    const [testing, setTesting] = useState(false)
    const [testResult, setTestResult] = useState<'ok' | 'fail' | null>(null)

    const save = () => {
        settingsApi.save(settings)
        toast.success('Settings saved! Reload the page to apply API URL changes.')
    }

    const testConnection = async () => {
        setTesting(true)
        setTestResult(null)
        try {
            const res = await fetch(`${settings.apiUrl}/api/v1/health`)
            setTestResult(res.ok ? 'ok' : 'fail')
        } catch {
            setTestResult('fail')
        } finally {
            setTesting(false)
        }
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <h2 className="page-title">Settings</h2>
                <p className="page-subtitle">Configure your Knowledge OS connection and AI provider</p>
            </div>
            <div className="page-content" style={{ maxWidth: 680 }}>

                {/* Connection */}
                <div className="card" style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontWeight: 600, fontSize: 14 }}>
                        <Server size={16} style={{ color: 'var(--accent)' }} /> Backend Connection
                    </div>

                    <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                        API Server URL
                    </label>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <input
                            className="input"
                            value={settings.apiUrl}
                            onChange={e => setSettings({ ...settings, apiUrl: e.target.value })}
                            placeholder="http://localhost:8000"
                        />
                        <button className="btn btn-secondary" onClick={testConnection} disabled={testing} style={{ flex: 'none' }}>
                            {testing ? <div className="loading-spinner" style={{ width: 14, height: 14 }} /> : 'Test'}
                        </button>
                    </div>

                    {testResult === 'ok' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 12, color: 'var(--success)' }}>
                            <CheckCircle size={13} /> Backend is reachable ✓
                        </div>
                    )}
                    {testResult === 'fail' && (
                        <div style={{ marginTop: 10, padding: '12px 14px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, fontSize: 13 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--danger)', fontWeight: 600, marginBottom: 6 }}>
                                <AlertCircle size={14} /> Cannot reach backend
                            </div>
                            <div style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                                Make sure the backend server is running. Start it with:
                                <pre style={{ marginTop: 8, padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>
                                    {`cd backend\npip install -r requirements.txt\nuvicorn app.main:app --reload`}
                                </pre>
                                Or run the quick-start script from the project root:
                                <pre style={{ marginTop: 6, padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent)' }}>
                                    {`.\\start.ps1`}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>

                {/* AI Provider */}
                <div className="card" style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontWeight: 600, fontSize: 14 }}>
                        <Key size={16} style={{ color: 'var(--accent)' }} /> AI Provider
                    </div>

                    <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                        {(['openai', 'local'] as const).map(p => (
                            <button
                                key={p}
                                onClick={() => setSettings({ ...settings, useLocalLLM: p === 'local' })}
                                className="btn"
                                style={{
                                    flex: 1,
                                    border: `1px solid ${(p === 'local') === settings.useLocalLLM ? 'var(--accent)' : 'var(--border)'}`,
                                    background: (p === 'local') === settings.useLocalLLM ? 'var(--accent-dim)' : 'var(--bg-secondary)',
                                    color: (p === 'local') === settings.useLocalLLM ? 'var(--accent)' : 'var(--text-secondary)',
                                    flexDirection: 'column', gap: 4, padding: '12px 16px',
                                }}
                            >
                                <span style={{ fontSize: 18 }}>{p === 'openai' ? '☁️' : '🖥️'}</span>
                                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p === 'openai' ? 'OpenAI (Cloud)' : 'Ollama (Local)'}</span>
                                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p === 'openai' ? 'GPT-4o · Fast · Needs API key' : 'Llama3 · Free · Private'}</span>
                            </button>
                        ))}
                    </div>

                    {!settings.useLocalLLM && (
                        <>
                            <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                                OpenAI API Key
                            </label>
                            <input
                                className="input"
                                type="password"
                                value={settings.openaiKey}
                                onChange={e => setSettings({ ...settings, openaiKey: e.target.value })}
                                placeholder="sk-..."
                            />
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                                Get your key at <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>platform.openai.com</a> · stored locally, never sent anywhere
                            </div>
                        </>
                    )}

                    {settings.useLocalLLM && (
                        <div style={{ padding: '12px 14px', background: 'var(--accent-dim)', border: '1px solid rgba(124,92,252,0.2)', borderRadius: 10, fontSize: 13 }}>
                            <div style={{ fontWeight: 600, marginBottom: 6 }}>Ollama Setup</div>
                            <div style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                                Download Ollama from <a href="https://ollama.ai" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>ollama.ai</a>, then run:
                                <pre style={{ marginTop: 6, padding: '6px 10px', background: 'var(--bg-secondary)', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                                    ollama pull llama3{'\n'}ollama pull nomic-embed-text
                                </pre>
                            </div>
                        </div>
                    )}
                </div>

                {/* About */}
                <div className="card" style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontWeight: 600, fontSize: 14 }}>
                        <Brain size={16} style={{ color: 'var(--accent)' }} /> About this System
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        {[
                            { label: 'RAG Strategy', value: 'Hybrid Dense + BM25' },
                            { label: 'Vector DB', value: 'ChromaDB (local)' },
                            { label: 'Default LLM', value: 'GPT-4o' },
                            { label: 'Embedding', value: 'text-embedding-3-small' },
                            { label: 'Chunk Size', value: '512 tokens / 64 overlap' },
                            { label: 'Frameworks', value: 'LangChain + FastAPI' },
                        ].map(item => (
                            <div key={item.label} style={{ padding: '10px 14px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{item.label}</div>
                                <div style={{ fontSize: 13, fontWeight: 500 }}>{item.value}</div>
                            </div>
                        ))}
                    </div>
                </div>

                <button className="btn btn-primary" onClick={save} style={{ width: '100%' }}>
                    <Save size={15} /> Save Settings
                </button>
            </div>
        </div>
    )
}
