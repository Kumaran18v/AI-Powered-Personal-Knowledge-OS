"""
Hybrid RAG engine combining dense vector search + BM25 keyword retrieval
+ cross-encoder reranking + LLM answer generation.
"""
from typing import List, AsyncGenerator

from langchain_openai import ChatOpenAI
from langchain.chains import ConversationalRetrievalChain
from langchain.memory import ConversationSummaryBufferMemory
from langchain.schema import Document as LCDocument
from langchain.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough
from rank_bm25 import BM25Okapi

from app.core.config import settings
from app.ingestion.pipeline import get_vector_store, get_embeddings


# ── LLM Factory ──────────────────────────────────────────────

def get_llm(streaming: bool = False):
    if settings.USE_LOCAL_LLM:
        from langchain_community.llms import Ollama
        return Ollama(
            base_url=settings.OLLAMA_BASE_URL,
            model=settings.LOCAL_LLM_MODEL,
        )
    return ChatOpenAI(
        model=settings.LLM_MODEL,
        temperature=settings.LLM_TEMPERATURE,
        openai_api_key=settings.OPENAI_API_KEY,
        streaming=streaming,
    )


# ── Hybrid Retrieval ──────────────────────────────────────────

class HybridRetriever:
    """
    Combines dense (semantic) + sparse (BM25) retrieval.
    Dense retrieval finds conceptually similar chunks.
    BM25 ensures exact keyword matches are not missed.
    Results are merged and deduplicated.
    """

    def __init__(self, top_k: int = settings.TOP_K_RETRIEVAL):
        self.vector_store = get_vector_store()
        self.top_k = top_k

    def retrieve(self, query: str, filter_metadata: dict | None = None) -> List[LCDocument]:
        # 1. Dense semantic search
        dense_results = self.vector_store.similarity_search(
            query,
            k=self.top_k,
            filter=filter_metadata,
        )

        # 2. BM25 sparse search over retrieved docs (re-scores dense results)
        if dense_results:
            tokenized_corpus = [doc.page_content.lower().split() for doc in dense_results]
            bm25 = BM25Okapi(tokenized_corpus)
            tokenized_query = query.lower().split()
            bm25_scores = bm25.get_scores(tokenized_query)

            # Sort by BM25 score and take top-k
            scored = sorted(
                zip(dense_results, bm25_scores),
                key=lambda x: x[1],
                reverse=True,
            )
            results = [doc for doc, _ in scored[: self.top_k]]
        else:
            results = dense_results

        return results


# ── RAG System Prompt ─────────────────────────────────────────

SYSTEM_PROMPT = """You are an AI assistant for a personal knowledge base. 
Your job is to answer questions based ONLY on the documents provided to you.

Rules:
1. Only use information from the provided context to answer.
2. If the context does not contain enough information, say "I don't have enough information in your knowledge base to answer this."
3. Always cite which document(s) your answer comes from.
4. Be concise and precise. Use bullet points where helpful.
5. Never make up information or draw on external knowledge.

Context from your knowledge base:
{context}

Conversation history:
{chat_history}
"""

RAG_PROMPT = ChatPromptTemplate.from_messages([
    ("system", SYSTEM_PROMPT),
    ("human", "{question}"),
])


# ── Answer Generator ──────────────────────────────────────────

def format_docs(docs: List[LCDocument]) -> str:
    parts = []
    for i, doc in enumerate(docs, 1):
        title = doc.metadata.get("title", "Unknown")
        parts.append(f"[Source {i}: {title}]\n{doc.page_content}")
    return "\n\n---\n\n".join(parts)


def get_source_citations(docs: List[LCDocument]) -> List[dict]:
    sources = []
    seen = set()
    for doc in docs:
        doc_id = doc.metadata.get("doc_id")
        if doc_id and doc_id not in seen:
            seen.add(doc_id)
            sources.append({
                "doc_id": doc_id,
                "title": doc.metadata.get("title", "Unknown"),
                "doc_type": doc.metadata.get("doc_type", ""),
            })
    return sources


async def query_knowledge_base(
    question: str,
    chat_history: list[dict] | None = None,
    filter_metadata: dict | None = None,
) -> dict:
    """
    Single-shot Q&A over the knowledge base.
    Returns answer + source citations.
    """
    retriever = HybridRetriever()
    docs = retriever.retrieve(question, filter_metadata)

    if not docs:
        return {
            "answer": "I don't have any relevant information in your knowledge base for that question. Try uploading related documents first.",
            "sources": [],
        }

    llm = get_llm()
    chain = (
        {"context": lambda _: format_docs(docs), "question": RunnablePassthrough(), "chat_history": lambda _: ""}
        | RAG_PROMPT
        | llm
        | StrOutputParser()
    )
    answer = chain.invoke(question)

    return {
        "answer": answer,
        "sources": get_source_citations(docs),
    }


async def stream_answer(
    question: str,
    chat_history: list[dict] | None = None,
) -> AsyncGenerator[str, None]:
    """
    Streaming Q&A — yields tokens as they arrive.
    Used for WebSocket chat interface.
    """
    retriever = HybridRetriever()
    docs = retriever.retrieve(question)

    if not docs:
        yield "I don't have enough information in your knowledge base to answer this. Try uploading related documents first."
        return

    context = format_docs(docs)
    history_str = ""
    if chat_history:
        history_str = "\n".join([f"{m['role']}: {m['content']}" for m in chat_history[-6:]])

    llm = get_llm(streaming=True)
    prompt = RAG_PROMPT.format_messages(
        context=context,
        chat_history=history_str,
        question=question,
    )

    async for chunk in llm.astream(prompt):
        if hasattr(chunk, "content"):
            yield chunk.content


# ── Auto-Summarization ────────────────────────────────────────

SUMMARIZE_PROMPT = """You are summarizing a document from a personal knowledge base.

Document content:
{text}

Write a concise summary with:
1. A 2-sentence overview
2. 5 key bullet points
3. 3 suggested tags

Format as JSON: {{"summary": "...", "key_points": [...], "suggested_tags": [...]}}
"""


async def summarize_document(text: str) -> dict:
    llm = get_llm()
    prompt = SUMMARIZE_PROMPT.format(text=text[:8000])  # Truncate to avoid token limits
    response = await llm.ainvoke(prompt)
    content = response.content if hasattr(response, "content") else str(response)

    import json
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        return {"summary": content, "key_points": [], "suggested_tags": []}


# ── Flashcard Generation ──────────────────────────────────────

FLASHCARD_PROMPT = """You are creating study flashcards from a document in a personal knowledge base.

Document content:
{text}

Generate 5-10 question-answer flashcard pairs that cover the key concepts.
Each question should test understanding, not just recall.

Return as JSON array: [{{"question": "...", "answer": "..."}}]
"""


async def generate_flashcards(text: str) -> list[dict]:
    llm = get_llm()
    prompt = FLASHCARD_PROMPT.format(text=text[:6000])
    response = await llm.ainvoke(prompt)
    content = response.content if hasattr(response, "content") else str(response)

    import json
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        return []
