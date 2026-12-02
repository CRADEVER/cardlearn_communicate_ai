# Agent A2 Neural Inference Engine (Gramformer + AI-Grammar-Analysis-Platform)

Hệ thống A2 kết hợp mã nguồn của 2 dự án GEC mã nguồn mở tốt nhất:
1. **`PrithivirajDamodaran/Gramformer`** (`a2_server/gramformer/`) — mô hình `prithivida/grammar_error_correcter_v1` kèm ERRANT edit alignment & tagging (`highlight()`, `get_edits()`).
2. **`haari-10/AI-Grammar-Analysis-Platform`** (`a2_server/ai_grammar_platform.py`) — pipeline 4 module với `vennify/t5-base-grammar-correction`, tính điểm Grammar/Readability và phân tích lỗi.

## Chạy ngay trong Next.js (Không cần Python server)
Route `/api/agent-a2` tích hợp sẵn **`onnx-community/t5-base-grammar-correction-ONNX` (INT8)** chạy trực tiếp trong Node.js qua `@huggingface/transformers`, kết hợp bộ tách edit theo chuẩn Gramformer (`src/services/gramformerDiff.ts`).

## Chạy thêm Python FastAPI Server (Tùy chọn GPU/CPU với full Gramformer + ERRANT)
```bash
cd a2_server
pip install -r requirements.txt
python -m spacy download en_core_web_sm
uvicorn server:app --host 127.0.0.1 --port 8001
```
Sau đó thêm vào `.env.local`:
```env
AGENT_A2_SERVER_URL=http://127.0.0.1:8001
```
