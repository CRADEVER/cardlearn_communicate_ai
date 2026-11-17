# CradLearn IELTS Campus

Sảnh 3D (Three.js) dẫn vào IELTS Speaking Lab. Đi tới một bảng trạm, bấm để vào Lab, có nút **Back to Campus** để quay lại.

## Chạy

```bash
npm install
cp .env.example .env.local     # điền GEMINI_API_KEY
npm run dev                    # http://localhost:3000
```
Cần Node 18.17 trở lên. Dùng Chrome hoặc Edge để ghi âm (Web Speech API).

## Luồng

`app/page.tsx` là máy trạng thái: `hub → entering → lab → leaving → hub`.
- Hub (`components/hub/*`): một `<Canvas>` luôn được mount, `frameloop="never"` khi Lab mở nên GPU nghỉ hoàn toàn và vị trí của bạn được giữ nguyên.
- Lab (`components/lab/LabShell.tsx`): chỉ mount khi đang dùng, nên micro, nhận giọng và giọng đọc tự dừng khi quay về hub.
- Phiên thi lưu trong `sessionStorage` theo từng module, nên quay lại cùng module thì phiên vẫn còn.

## Thêm trạm hoặc đề

- Trạm: sửa `lib/stations.ts` (`category` phải trùng với `category` trong config.json).
- Đề: thêm thư mục `chats/<tên>/config.json`. Các file trong `chats/` hiện là **module mẫu**; hãy chép thư mục `chats/` của bạn đè lên.
- Vị trí bảng: `lib/hubLayout.js` (tự chia đều theo số trạm).

## Ghi chú

- `types/chat.ts` được dựng lại từ cách các file khác dùng nó. Nếu bạn đã có bản gốc, hãy giữ bản của bạn.
- Giữ React 18, Next 14, Tailwind 3 và R3F 8 để không đụng pipeline AI và ghi âm của Project B.
