import { Routes, Route, NavLink } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import {
    LayoutDashboard, Upload, MessageSquare,
    Share2, BookOpen, Search, FileText, Tag, Settings, Zap,
} from 'lucide-react'

import Dashboard from './pages/Dashboard'
import Library from './pages/Library'
import Chat from './pages/Chat'
import GraphPage from './pages/GraphPage'
import Flashcards from './pages/Flashcards'
import Notes from './pages/Notes'
import SearchPage from './pages/SearchPage'
import TagsPage from './pages/TagsPage'
import SettingsPage from './pages/Settings'
import ConnectionBanner from './components/ConnectionBanner'

const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', to: '/' },
    { icon: Upload, label: 'Library', to: '/library' },
    { icon: Search, label: 'Search', to: '/search' },
    { icon: MessageSquare, label: 'Ask AI', to: '/chat' },
    { icon: FileText, label: 'Notes', to: '/notes' },
    { icon: Share2, label: 'Graph', to: '/graph' },
    { icon: BookOpen, label: 'Flashcards', to: '/flashcards' },
    { icon: Tag, label: 'Tags', to: '/tags' },
]

export default function App() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
            <Toaster position="top-right" toastOptions={{
                style: {
                    background: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '13px',
                }
            }} />

            {/* Connection Banner — auto-polls backend health */}
            <ConnectionBanner />

            <div className="app-shell" style={{ flex: 1, overflow: 'hidden' }}>

                {/* ── Sidebar ─────────────────────────────────── */}
                <aside className="sidebar">
                    <div className="sidebar-brand">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{
                                width: 28, height: 28, borderRadius: 8,
                                background: 'var(--gradient)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 14, flexShrink: 0,
                            }}>🧠</div>
                            <div>
                                <h1>Knowledge OS</h1>
                                <p>AI-Powered Second Brain</p>
                            </div>
                        </div>
                    </div>

                    <nav className="sidebar-nav">
                        <div className="nav-group-label">Workspace</div>
                        {navItems.map(({ icon: Icon, label, to }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                            >
                                <Icon size={15} />
                                {label}
                            </NavLink>
                        ))}

                        <div className="nav-group-label" style={{ marginTop: 12 }}>System</div>
                        <NavLink
                            to="/settings"
                            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                        >
                            <Settings size={15} /> Settings
                        </NavLink>
                    </nav>

                    <div style={{
                        padding: '14px 18px',
                        borderTop: '1px solid var(--border)',
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Zap size={12} style={{ color: 'var(--accent)' }} />
                            Hybrid RAG · ChromaDB · GPT-4o
                        </div>
                        <div style={{ marginTop: 4 }}>
                            <a href="/settings" style={{ color: 'var(--accent)', fontSize: 11, textDecoration: 'none' }}>
                                Configure connection →
                            </a>
                        </div>
                    </div>
                </aside>

                {/* ── Main Content ────────────────────────────── */}
                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/library" element={<Library />} />
                        <Route path="/search" element={<SearchPage />} />
                        <Route path="/chat" element={<Chat />} />
                        <Route path="/notes" element={<Notes />} />
                        <Route path="/graph" element={<GraphPage />} />
                        <Route path="/flashcards" element={<Flashcards />} />
                        <Route path="/tags" element={<TagsPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                    </Routes>
                </main>
            </div>
        </div>
    )
}
