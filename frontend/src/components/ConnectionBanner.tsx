import { useEffect, useState } from 'react'
import { X, AlertTriangle, ExternalLink } from 'lucide-react'

export default function ConnectionBanner() {
    const [visible, setVisible] = useState(false)
    const [dismissed, setDismissed] = useState(false)

    useEffect(() => {
        if (dismissed) return
        const apiUrl = localStorage.getItem('pkm_api_url') || 'http://localhost:8000'
        const check = async () => {
            try {
                await fetch(`${apiUrl}/api/v1/health`, { signal: AbortSignal.timeout(3000) })
                setVisible(false)
            } catch {
                setVisible(true)
            }
        }
        check()
        const interval = setInterval(check, 15000)
        return () => clearInterval(interval)
    }, [dismissed])

    if (!visible || dismissed) return null

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 20px',
            background: 'rgba(245,158,11,0.1)',
            borderBottom: '1px solid rgba(245,158,11,0.25)',
            fontSize: 12.5,
            color: 'var(--warning)',
            zIndex: 100,
            flexShrink: 0,
        }}>
            <AlertTriangle size={14} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
                <strong>Backend not reachable.</strong> The AI features (search, chat, graph) require the backend running.&nbsp;
                Run <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(245,158,11,0.15)', padding: '1px 5px', borderRadius: 4 }}>.\start.ps1</code> in the project root, or go to{' '}
                <a href="/settings" style={{ color: 'var(--warning)', textDecoration: 'underline' }}>Settings</a> to configure.
            </span>
            <button
                onClick={() => setDismissed(true)}
                style={{ background: 'none', border: 'none', color: 'var(--warning)', cursor: 'pointer', padding: 2 }}
            >
                <X size={14} />
            </button>
        </div>
    )
}
