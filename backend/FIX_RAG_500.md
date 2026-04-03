# 修复 RAG 问答 500 错误（ChromaDB 兼容性问题）

## 错误原因
`TypeError: object of type 'int' has no len()` 发生在 ChromaDB 内部，通常是因为：
- 知识库由旧版 ChromaDB 创建
- 当前 ChromaDB 版本与数据库格式不兼容

## 解决步骤

### 1. 停止后端服务
在运行后端的终端按 `Ctrl+C` 停止 uvicorn。

### 2. 删除旧知识库
在项目根目录执行（PowerShell）：
```powershell
Remove-Item -Recurse -Force "backend\db_chroma"
```

或手动删除 `backend/db_chroma` 整个文件夹。

### 3. 重新构建知识库
```bash
cd backend
conda activate rizhao_qa   # 或你的 conda 环境
python build_knowledge.py
```

等待完成（首次会下载 BGE 模型，约 1–2 分钟）。

### 4. 重启后端
```bash
python -m uvicorn app.main:app --reload
```

### 5. 测试
在前端智能问答页面输入问题，如「万平口门票多少钱？」。
