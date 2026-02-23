import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import { graphApi, GraphData } from '../lib/api'
import { RefreshCw, Info } from 'lucide-react'

export default function GraphPage() {
    const svgRef = useRef<SVGSVGElement>(null)
    const [graphData, setGraphData] = useState<GraphData | null>(null)
    const [loading, setLoading] = useState(true)
    const [selected, setSelected] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    const fetchGraph = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await graphApi.get()
            setGraphData(data)
        } catch {
            setError('Could not load knowledge graph. Make sure documents are ingested.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchGraph() }, [])

    useEffect(() => {
        if (!graphData || !svgRef.current) return
        const { nodes, edges } = graphData
        if (nodes.length === 0) return

        const svg = d3.select(svgRef.current)
        svg.selectAll('*').remove()

        const width = svgRef.current.clientWidth
        const height = svgRef.current.clientHeight

        const typeColors: Record<string, string> = {
            person: '#ef4444', org: '#f59e0b', concept: '#7c5cfc',
            tech: '#3b82f6', place: '#10b981', event: '#ec4899',
        }

        const simulation = d3.forceSimulation(nodes as any)
            .force('link', d3.forceLink(edges).id((d: any) => d.id).distance(100))
            .force('charge', d3.forceManyBody().strength(-200))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide(30))

        const g = svg.append('g')

        svg.call(d3.zoom<SVGSVGElement, unknown>()
            .scaleExtent([0.2, 4])
            .on('zoom', e => g.attr('transform', e.transform)) as any
        )

        // Edges
        const link = g.append('g').selectAll('line').data(edges)
            .join('line')
            .attr('stroke', '#2a2a3e')
            .attr('stroke-width', 1.5)
            .attr('stroke-opacity', 0.7)

        // Edge labels
        const edgeLabel = g.append('g').selectAll('text').data(edges)
            .join('text')
            .attr('fill', '#555570')
            .attr('font-size', 9)
            .attr('text-anchor', 'middle')
            .attr('font-family', 'Inter, sans-serif')
            .text((d: any) => d.relation?.slice(0, 15) || '')

        // Nodes
        const node = g.append('g').selectAll('g').data(nodes)
            .join('g')
            .attr('cursor', 'pointer')
            .call(d3.drag<SVGGElement, any>()
                .on('start', (event, d: any) => {
                    if (!event.active) simulation.alphaTarget(0.3).restart()
                    d.fx = d.x; d.fy = d.y
                })
                .on('drag', (event, d: any) => { d.fx = event.x; d.fy = event.y })
                .on('end', (event, d: any) => {
                    if (!event.active) simulation.alphaTarget(0)
                    d.fx = null; d.fy = null
                })
            )
            .on('click', (_: any, d: any) => setSelected(d.id))

        node.append('circle')
            .attr('r', (d: any) => 8 + Math.min(d.connections * 2, 14))
            .attr('fill', (d: any) => typeColors[d.type] || '#7c5cfc')
            .attr('fill-opacity', 0.85)
            .attr('stroke', '#0a0a0f')
            .attr('stroke-width', 2)

        node.append('text')
            .attr('dy', (d: any) => -(12 + Math.min(d.connections * 2, 14)))
            .attr('text-anchor', 'middle')
            .attr('fill', '#e2e2f0')
            .attr('font-size', 11)
            .attr('font-family', 'Inter, sans-serif')
            .attr('font-weight', 500)
            .text((d: any) => d.label?.slice(0, 20) || d.id)

        simulation.on('tick', () => {
            link
                .attr('x1', (d: any) => d.source.x)
                .attr('y1', (d: any) => d.source.y)
                .attr('x2', (d: any) => d.target.x)
                .attr('y2', (d: any) => d.target.y)

            edgeLabel
                .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
                .attr('y', (d: any) => (d.source.y + d.target.y) / 2)

            node.attr('transform', (d: any) => `translate(${d.x},${d.y})`)
        })
    }, [graphData])

    const typeColors: Record<string, string> = {
        person: '#ef4444', org: '#f59e0b', concept: '#7c5cfc',
        tech: '#3b82f6', place: '#10b981', event: '#ec4899',
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2 className="page-title">Knowledge Graph</h2>
                        <p className="page-subtitle">
                            {graphData ? `${graphData.nodes.length} entities · ${graphData.edges.length} relationships` : 'Auto-extracted entity relationships'}
                        </p>
                    </div>
                    <button className="btn btn-secondary" onClick={fetchGraph}>
                        <RefreshCw size={14} /> Rebuild Graph
                    </button>
                </div>
            </div>
            <div className="page-content">

                {/* Legend */}
                <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
                    {Object.entries(typeColors).map(([type, color]) => (
                        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
                            <span style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{type}</span>
                        </div>
                    ))}
                </div>

                <div className="graph-canvas">
                    {loading && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-secondary)' }}>
                            <div className="loading-spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
                            <span>Extracting entities from documents...</span>
                        </div>
                    )}
                    {error && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-secondary)', textAlign: 'center', padding: 32 }}>
                            <span style={{ fontSize: 36 }}>🕸️</span>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No graph data yet</div>
                            <div style={{ fontSize: 13 }}>{error}</div>
                        </div>
                    )}
                    {!loading && !error && graphData?.nodes.length === 0 && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                            No entities extracted yet. Ingest more documents.
                        </div>
                    )}
                    <svg ref={svgRef} width="100%" height="100%" />
                </div>

                <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                    <Info size={12} /> Scroll to zoom · Drag nodes to rearrange · Click to inspect
                </div>
            </div>
        </div>
    )
}
