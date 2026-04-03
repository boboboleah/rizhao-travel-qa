import os
from typing import Any, Dict, Optional, List

from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceBgeEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from langchain_openai import ChatOpenAI
from langchain_core.prompts import PromptTemplate

from app.core.config import settings

os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")

PROMPT = PromptTemplate.from_template(
    """你是“日照市旅游景点智能问答系统”的客服助手。
请严格依据【参考资料】回答【用户问题】：
- 不要编造；若资料没有提到，回答“知识库中未包含该信息，建议以景区官方渠道为准”。
- 尽量结构化（票价/开放时间/地址/交通/推荐玩法等）。

【参考资料】
{context}

【用户问题】
{question}

请输出最终回答："""
)

class RagService:
    def __init__(self):
        # 从 config 读取（确保 .env 已加载）
        self.deepseek_api_key = settings.DEEPSEEK_API_KEY or os.getenv("DEEPSEEK_API_KEY")
        self.deepseek_endpoint = settings.DEEPSEEK_ENDPOINT or os.getenv("DEEPSEEK_ENDPOINT", "https://api.deepseek.com/v1")

        if not self.deepseek_api_key:
            raise RuntimeError("DEEPSEEK_API_KEY 未配置：请在 backend/.env 中设置")

        # 使用绝对路径，避免工作目录不同导致找不到 db_chroma
        _base = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        persist_dir = os.getenv("RAG_PERSIST_DIR", os.path.join(_base, "db_chroma"))
        embed_model = os.getenv("RAG_EMBED_MODEL", "BAAI/bge-small-zh-v1.5")

        self.embeddings = HuggingFaceBgeEmbeddings(
            model_name=embed_model,
            model_kwargs={"device": "cpu"},
            encode_kwargs={"normalize_embeddings": True},
        )
        self.db = Chroma(persist_directory=persist_dir, embedding_function=self.embeddings)

        self.llm = ChatOpenAI(
            api_key=self.deepseek_api_key,
            base_url=self.deepseek_endpoint,
            model=os.getenv("DEEPSEEK_MODEL", "deepseek-chat"),
            temperature=0.3,
        )

    def ask(self, question: str, k: int = 4) -> Dict[str, Any]:
        docs = self.db.similarity_search(question, k=k)
        context = "\n\n".join([d.page_content for d in docs])

        resp = self.llm.invoke(PROMPT.format(context=context, question=question))

        citations: List[Dict[str, Optional[str]]] = []
        for d in docs:
            citations.append({"content": d.page_content, "source": (d.metadata or {}).get("source")})

        return {"answer": resp.content, "citations": citations}

    def ask_stream(self, question: str, k: int = 4):
        """
        流式问答：先检索上下文，再流式输出LLM回答
        Yields: (chunk: str, done: bool, citations: List | None)
        """
        docs = self.db.similarity_search(question, k=k)
        context = "\n\n".join([d.page_content for d in docs])
        citations: List[Dict[str, Optional[str]]] = []
        for d in docs:
            citations.append({"content": d.page_content, "source": (d.metadata or {}).get("source")})

        prompt = PROMPT.format(context=context, question=question)
        for chunk in self.llm.stream(prompt):
            if hasattr(chunk, "content") and chunk.content:
                yield {"type": "chunk", "content": chunk.content}
        yield {"type": "done", "citations": citations}

    def list_documents(self, limit: int = 500) -> List[Dict[str, Any]]:
        """列出知识库中的文档块（管理员用）"""
        try:
            coll = getattr(self.db, "_collection", None)
            if coll is None:
                return []
            data = coll.get(include=["documents", "metadatas"], limit=limit)
            ids = data.get("ids") or []
            docs = data.get("documents") or []
            metadatas = data.get("metadatas") or []
            result = []
            for i, doc_id in enumerate(ids):
                result.append({
                    "id": doc_id,
                    "content": docs[i] if i < len(docs) else "",
                    "source": (metadatas[i] or {}).get("source", "") if i < len(metadatas) else "",
                })
            return result
        except Exception as e:
            raise RuntimeError(f"列出知识库失败: {e}") from e

    def add_document(self, content: str, source: str = "manual") -> Dict[str, Any]:
        """添加文档到知识库（管理员用）"""
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=200, chunk_overlap=50)
        docs = text_splitter.split_documents([Document(page_content=content, metadata={"source": source})])
        if not docs:
            return {"success": False, "error": "文档内容为空或切割后无有效块"}
        self.db.add_documents(docs)
        return {"success": True, "chunks_added": len(docs), "message": f"已添加 {len(docs)} 个文本块"}

    def delete_documents(self, ids: List[str]) -> Dict[str, Any]:
        """从知识库删除文档块（管理员用）"""
        if not ids:
            return {"success": False, "error": "未指定要删除的 ID"}
        try:
            self.db._collection.delete(ids=ids)
            return {"success": True, "deleted": len(ids), "message": f"已删除 {len(ids)} 个文本块"}
        except Exception as e:
            raise RuntimeError(f"删除失败: {e}") from e

_service: Optional[RagService] = None

def get_rag_service() -> RagService:
    global _service
    if _service is None:
        _service = RagService()
    return _service