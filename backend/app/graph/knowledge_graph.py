"""
Knowledge graph builder: extracts named entities and relations from text,
stores them in a NetworkX graph for visualization.
"""
import json
from typing import Dict, Any
import networkx as nx
from langchain_openai import ChatOpenAI

from app.core.config import settings


GRAPH_EXTRACTION_PROMPT = """Extract a knowledge graph from the following text.
Identify named entities (people, organizations, concepts, technologies, places, events)
and the relationships between them.

Text:
{text}

Return a JSON object with:
- "entities": list of {{"id": "...", "label": "...", "type": "person|org|concept|tech|place|event"}}
- "relations": list of {{"source": "entity_id", "target": "entity_id", "relation": "description"}}

Only include clear, explicit relationships from the text. Maximum 20 entities.
Return only valid JSON, no other text.
"""


async def extract_knowledge_graph(text: str, doc_id: str) -> Dict[str, Any]:
    """Extract entities and relations from text using LLM."""
    llm = ChatOpenAI(
        model=settings.LLM_MODEL,
        temperature=0,
        openai_api_key=settings.OPENAI_API_KEY,
    )

    prompt = GRAPH_EXTRACTION_PROMPT.format(text=text[:4000])
    response = await llm.ainvoke(prompt)
    content = response.content if hasattr(response, "content") else str(response)

    try:
        graph_data = json.loads(content)
    except json.JSONDecodeError:
        return {"entities": [], "relations": [], "doc_id": doc_id}

    # Annotate with doc_id for provenance
    for entity in graph_data.get("entities", []):
        entity["doc_id"] = doc_id

    return {"doc_id": doc_id, **graph_data}


def merge_graphs(graph_data_list: list[Dict]) -> Dict[str, Any]:
    """
    Merge multiple document graphs into one unified graph.
    Deduplicates entities by label (case-insensitive).
    """
    G = nx.DiGraph()
    label_to_id: dict[str, str] = {}

    for gd in graph_data_list:
        for entity in gd.get("entities", []):
            normalized = entity["label"].lower()
            if normalized not in label_to_id:
                label_to_id[normalized] = entity["id"]
                G.add_node(entity["id"], **entity)

        for rel in gd.get("relations", []):
            src_id = rel["source"]
            tgt_id = rel["target"]
            if G.has_node(src_id) and G.has_node(tgt_id):
                G.add_edge(src_id, tgt_id, relation=rel.get("relation", "related"))

    # Serialize for frontend
    return {
        "nodes": [
            {**G.nodes[n], "id": n, "connections": G.degree(n)}
            for n in G.nodes
        ],
        "edges": [
            {"source": u, "target": v, "relation": d.get("relation", "")}
            for u, v, d in G.edges(data=True)
        ],
    }
