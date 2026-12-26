<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/55be6c09-a079-4ad6-91d6-7ab78125b958

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Sao lưu dữ liệu

Chạy trên máy có file `.env` thật:

- `npm run backup`: chép toàn bộ Firestore về thư mục `ggmv-backup` trong thư mục người dùng, chỉ đọc, không sửa gì.
- `node scripts/backup.ts <file>`: xem trước việc khôi phục sẽ ghi những mục nào.
- `node scripts/backup.ts <file> --apply`: sao lưu lần nữa rồi ghi các mục đó trở lại. Mục tạo sau bản sao lưu được giữ nguyên.

Không chép file sao lưu vào thư mục dự án: trong đó có dữ liệu của cả hội.
