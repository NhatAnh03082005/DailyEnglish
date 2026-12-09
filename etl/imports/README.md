# Gói dữ liệu ETL được cấp quyền

Thư mục này được gắn ở chế độ chỉ đọc vào Python worker Docker. Đặt tệp JSON theo một trong bốn tên sau. Đặt MP3 và PNG đã được cấp quyền cạnh manifest trong thư mục con `media/`.

| Nguồn | Đề đơn | Collection |
| --- | --- | --- |
| Study4 | `study4-import-test.json` | `study4-import-collection.json` |
| DOL Tự Học | `dol-import-test.json` | `dol-import-collection.json` |

Thêm URL gốc vào `sourceUrl` ở gốc JSON Study4 hoặc `package.referenceUrl` của DOL. Dùng đường dẫn HTTPS đến đề hoặc bộ đề trên `study4.com` hoặc `tuhoc.dolenglish.vn`, không kèm thông tin đăng nhập, cổng, query hoặc fragment. URL là metadata nguồn. Worker đọc nội dung từ tệp trong thư mục này.

## Định dạng đầu vào

[Fixture DailyEnglish](../fixtures/connectors) minh họa hai định dạng trung gian do dự án định nghĩa. Hợp đồng xuất dữ liệu chính thức của từng nguồn cần được kiểm chứng riêng khi có mẫu được cấp quyền.

- **Study4 `study4-package-v1`**. Gói có `kind`, `slug`, `title`, một trường `test` hoặc danh sách `tests`, và `files`. Mỗi đề có `id`, `exam` (`TOEIC` hoặc `IELTS`), `skill` (`R`, `L`, `LR`), `minutes`, `parts`. Câu trắc nghiệm chọn đáp án theo mã `answer` khớp `choices[].key`. Câu điền dùng `answers` và `wordLimit`.
- **DOL `dol-package-v1`**. Gói có `package` (chứa `id`, `name` và `type` là `exercise` hoặc `series`), danh sách `exercises` và `resources`. Mỗi đề có `code`, `qualification`, `module` (`READING`, `LISTENING`, `LISTENING_READING`), `durationMinutes`, `sections`. Câu trắc nghiệm chọn theo vị trí `solution` bắt đầu từ 1. Câu điền dùng `accepted` và `maxTokens`.
- IELTS Reading dùng `track` của Study4 hoặc `variant` của DOL với giá trị `Academic` hoặc `General Training`. Phần Listening cần transcript, audio MP3 và ảnh PNG khi có. TOEIC Part 1 cần ảnh. Tên media dùng đúng mã tệp cộng phần mở rộng, ví dụ `packing-image.png`. Dùng cùng mã cho tham chiếu trong câu.

Giữ ổn định `slug` của Study4 hoặc `package.id` của DOL khi cập nhật nội dung của cùng một gói. Mỗi đề có `id` hoặc `code` duy nhất trong nguồn. Dùng cùng một mã khi đề xuất hiện ở dạng đề đơn, trong collection hoặc ở phiên bản mới. ID dùng chữ thường ASCII, số và dấu gạch nối. Các gói thử nghiệm và gói được cấp quyền có namespace nguồn riêng.

Khi JSON và media đã sẵn sàng, mở [Admin ETL](http://localhost:3000/admin/etl), chọn mục **Gói đã cấp quyền** tương ứng và bấm **Nhập gói dữ liệu**. Sau khi sửa lỗi được báo, bấm **Thử lại job**. Job đã nhập thành công có thể **Phân tích lại từ snapshot** mà không cần tệp local.

Thư mục mặc định được Git bỏ qua, ngoại trừ tài liệu hướng dẫn này. Để chọn thư mục khác, đặt `DAILYENGLISH_ETL_IMPORT_PATH` trước khi khởi động Docker Compose.
