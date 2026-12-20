# Phiếu Ôn

Ứng dụng ôn tập tiếng Anh theo lớp và học kỳ, xây bằng Next.js App Router, React và TypeScript. Nội dung là các file JSON có thể kiểm tra bằng schema dùng chung; tiến độ của học sinh được lưu trong trình duyệt.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`. Kiểm tra các bộ đề đã lưu trong dự án bằng `npm run check:content`; chạy `npm run build` trước khi deploy.

## Thêm bộ đề không cần SQL

Có hai cách lưu nội dung:

- **Trong dự án:** đặt file JSON hợp lệ vào `content/packs/`, chạy `npm run check:content`, rồi commit và deploy lại. Đây là cách đơn giản nhất nếu giáo viên có thể cập nhật qua Git.
- **Trực tuyến:** dùng Supabase Storage để người quản lý xuất bản file từ trang `/noi-dung`. Không cần tạo bảng, database schema hay viết SQL.

### Cấu hình Supabase Storage và Vercel

1. Tạo một bucket **private** tên `revision-packs` trong Supabase Storage. Không bật public access.
2. Thêm các biến trong `.env.local` khi chạy máy, và trong Project Settings → Environment Variables trên Vercel:
   - `SUPABASE_URL`: URL project Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY`: service role key. Chỉ lưu ở server, tuyệt đối không đặt tiền tố `NEXT_PUBLIC_`.
   - `SUPABASE_STORAGE_BUCKET`: tên bucket, tuỳ chọn; mặc định `revision-packs`.
   - `CONTENT_ADMIN_TOKEN`: một mã quản trị ngẫu nhiên, dài; không dùng lại mật khẩu cá nhân.
3. Deploy lại để áp dụng biến môi trường. Mở `/noi-dung`, nhập mã quản lý và chọn file JSON.
4. Trang sẽ kiểm tra file theo cùng schema với bộ đề trong dự án. Bấm **Xuất bản bộ đề** để học sinh truy cập bộ đề mới.

### Tạo nháp từ Word, Excel hoặc PDF

Trang `/noi-dung` có thể trích xuất văn bản ngay trong trình duyệt từ `.docx`, `.xlsx` và PDF có lớp văn bản. Tệp gốc không được tải lên máy chủ. PDF scan ảnh cần OCR trước; `.doc` và `.xls` cũ cần lưu lại sang `.docx`/`.xlsx`.

Để tạo câu hỏi từ nội dung trích xuất, cấu hình `OPENAI_API_KEY` trên Vercel (và `OPENAI_MODEL` nếu muốn đổi model). Giáo viên phải chủ động đánh dấu đồng ý gửi phần văn bản trích xuất cho OpenAI. AI chỉ tạo bản nháp; giáo viên cần rà soát câu hỏi, đáp án và giải thích trước khi xuất bản. Tính năng này không dùng SQL; chi phí AI phụ thuộc tài khoản OpenAI của bạn.

Trang quản lý giữ mã trong `sessionStorage` của tab hiện tại. API kiểm tra mã ở server trước khi ghi hoặc xóa file. File bộ đề trong `content/packs/` không thể bị xóa từ giao diện. Mỗi file online tối đa 1 MB.

## Cấu trúc nội dung

File mẫu đầy đủ nằm tại `public/goi-mau.json`; có thể mở hoặc tải từ trang quản lý. Các loại phần hỗ trợ: `ghi-chu`, `trac-nghiem`, `viet-cau`, `noi` và `viet-doan`. Trường `dung` là chỉ số đáp án đúng, bắt đầu từ `0`. Mỗi bộ đề cần mã riêng, chỉ gồm chữ thường, số và dấu gạch ngang.

## Giới hạn hiện tại

Tiến độ và bản nháp của học sinh lưu trên trình duyệt đang dùng, chưa đồng bộ giữa thiết bị. Bộ đề trên Supabase Storage dùng chung cho tất cả học sinh. Nếu chưa cấu hình Supabase, các bộ đề trong repo vẫn chạy; trang quản lý có thể kiểm tra và tải file JSON để đưa vào Git.