import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
    children: ReactNode
    fallback?: ReactNode
}

interface State {
    hasError: boolean
    error: Error | null
}

export default class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props)
        this.state = { hasError: false, error: null }
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('[ErrorBoundary]', error, info)
    }

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback

            return (
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', height: '100%', gap: 16, padding: 32,
                    color: 'var(--text-secondary)', textAlign: 'center',
                }}>
                    <div style={{ fontSize: 48 }}>⚠️</div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
                        Something went wrong
                    </div>
                    <div style={{ fontSize: 13, maxWidth: 480, lineHeight: 1.7 }}>
                        {this.state.error?.message || 'An unexpected error occurred.'}
                    </div>
                    <button
                        className="btn btn-secondary"
                        onClick={() => this.setState({ hasError: false, error: null })}
                    >
                        Try again
                    </button>
                </div>
            )
        }

        return this.props.children
    }
}
