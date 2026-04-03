import os
from dotenv import load_dotenv
from langchain_community.embeddings import HuggingFaceBgeEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_openai import ChatOpenAI
from langchain_core.prompts import PromptTemplate

# 1. 加载 .env 文件里的 DEEPSEEK_API_KEY
load_dotenv()
deepseek_api_key = os.getenv("DEEPSEEK_API_KEY")

print("1. 正在唤醒本地日照知识库...")
embeddings = HuggingFaceBgeEmbeddings(
    model_name="BAAI/bge-small-zh-v1.5",
    model_kwargs={'device': 'cpu'},
    encode_kwargs={'normalize_embeddings': True}
)
# 连接我们刚才建好的本地数据库
db = Chroma(persist_directory="./db_chroma", embedding_function=embeddings)

print("2. 正在连接 DeepSeek 大脑...")
# DeepSeek 的接口完全兼容 OpenAI，所以我们用 ChatOpenAI 类
llm = ChatOpenAI(
    api_key=deepseek_api_key,
    base_url="https://api.deepseek.com/v1",
    model="deepseek-chat",
    temperature=0.3 # 温度调低，让回答更严谨
)

print("3. RAG 引擎组装完毕！\n")
print("="*40)

# ================= 核心问答流程 =================
question = "万平口现在要门票吗？具体在哪个门拍照好看？"
print(f"👨‍💻 游客提问：{question}\n")

# 第一步：检索（Retrieval）- 从知识库找参考资料
docs = db.similarity_search(question, k=2)
context = "\n".join([doc.page_content for doc in docs])

# 第二步：组装提示词（Prompt Engineering）
prompt_template = """你是一个专业的日照旅游智能客服。请严格根据以下【参考资料】来回答用户的【问题】。
如果参考资料中没有提及，请诚实地回答“我不清楚”，绝对不要自己编造（即避免幻觉）。

【参考资料】：
{context}

【游客问题】：{question}

请给出友好、专业的回答："""

prompt = PromptTemplate.from_template(prompt_template)
final_prompt = prompt.format(context=context, question=question)

# 第三步：生成（Generation）- 让大模型回答
print("🤖 AI 思考中 (正在结合日照知识库生成回答)...\n")
response = llm.invoke(final_prompt)

print(f"✨ 智能客服回答：\n{response.content}")
print("="*40)