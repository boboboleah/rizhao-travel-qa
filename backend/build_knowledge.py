import os
import glob

os.environ["HF_ENDPOINT"] = "https://hf-mirror.com"

from langchain_community.document_loaders import TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import HuggingFaceBgeEmbeddings
from langchain_community.vectorstores import Chroma

print("1. 正在读取日照市旅游景点数据...")

# 加载 data 目录下所有 .md 文件
data_dir = "./data"
md_files = glob.glob(os.path.join(data_dir, "*.md"))
documents = []
for md_file in md_files:
    try:
        loader = TextLoader(md_file, encoding="utf-8")
        docs = loader.load()
        for doc in docs:
            doc.metadata["source"] = os.path.basename(md_file)
        documents.extend(docs)
        print(f"   -> 已加载: {os.path.basename(md_file)}")
    except Exception as e:
        print(f"   -> 跳过 {md_file}: {e}")

if not documents:
    raise RuntimeError("未找到任何 .md 数据文件，请确保 data 目录下有日照旅游景点数据")

print(f"   共加载 {len(documents)} 个文档")

print("2. 正在把长文本切成小块...")
# chunk_size=200 表示每段大概200个字，chunk_overlap=50 表示段落间重叠50个字防止句子被生硬切断
text_splitter = RecursiveCharacterTextSplitter(chunk_size=200, chunk_overlap=50)
chunks = text_splitter.split_documents(documents)
print(f"   -> 成功切分为 {len(chunks)} 个文本块！")

print("3. 正在下载并加载中文向量模型（第一次运行可能需要下载几十MB的模型，请稍等1-2分钟）...")
# 使用北京智源人工智能研究院开源的 BGE 优质中文模型
embeddings = HuggingFaceBgeEmbeddings(
    model_name="BAAI/bge-small-zh-v1.5",
    model_kwargs={'device': 'cpu'},
    encode_kwargs={'normalize_embeddings': True}
)

print("4. 正在存入本地 Chroma 向量数据库...")
# 将向量数据库持久化保存在 backend 目录下的 db_chroma 文件夹中
db = Chroma.from_documents(chunks, embeddings, persist_directory="./db_chroma")

print("知识库构建完成！\n")

# ==================================
query = "万平口门票现在多少钱？"
print(f"--- 测试检索问题：【{query}】 ---")
# 去知识库里搜索与问题最相关的 1 个文本块
docs = db.similarity_search(query, k=1)
print(f"AI 从知识库中精准捞出的原话是：\n{docs[0].page_content}")