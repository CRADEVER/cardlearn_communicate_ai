# Agent A2 Neural Inference Server (BART/T5 GEC + Multi-Label 56-Error DistilBERT)

## 1. Giải nén model vào thư mục `src/data/a2_model/`
Giải nén file **`a2_mega_bundle.zip`** (tải từ `train_a2_mega_colab.ipynb`) vào `src/data/a2_model/` sao cho có đủ:
- `gec_model/` (model Stage 1 tự sửa cấu trúc & viết lại câu)
- `distilbert_a2.pt`, `tokenizer/`, `labels.json` (model Stage 2 đa nhãn 56 loại lỗi)

## 2. Chạy server Python local
```bash
cd a2_server
pip install -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8001
```

## 3. Bật kết nối trong Next.js (`.env.local`)
Thêm dòng sau vào `.env.local` rồi khởi động lại `npm run dev`:
```env
AGENT_A2_SERVER_URL=http://127.0.0.1:8001
```
*(Nếu không bật server Python, Next.js vẫn tự động fallback sang bộ phân tích ngữ pháp TypeScript local trong `src/services/agentA2.ts`.)*
