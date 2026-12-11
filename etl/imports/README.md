# Gói dữ liệu ETL được cấp quyền

## Crawl bộ đề TOEIC Study4

Khởi động DailyEnglish bằng Docker từ thư mục gốc. Cài bộ thu thập một lần với `npm ci --prefix etl/collector`. Cờ `--login` mở cửa sổ Chrome thường với hồ sơ riêng. Đăng nhập Study4 bằng Google trong cửa sổ đó rồi đóng cửa sổ khi Study4 đã hiện phiên đăng nhập. Bộ thu thập sẽ khởi động và sử dụng hồ sơ đó.

```powershell
docker compose up -d --build --wait
npm --prefix etl/collector start -- --login
```

Giữ bộ thu thập chạy rồi mở [Admin ETL](http://localhost:3000/admin/etl). Chọn **Study4 · Crawl bộ đề TOEIC**, chọn **TOEIC LR Collection 1–4**, **Sample TOEIC** hoặc **Sample TOEIC · Cấu trúc cũ** rồi bấm **Crawl đề mới**. Hệ thống tìm link theo bộ và tạo một job cho mỗi link mới. Dùng **Thử lại job** để lấy lại một đề lỗi.

Khu **Duyệt và xuất bản** luôn hiển thị trên trang Admin ETL. **Duyệt tất cả** chuyển các bản nháp **Chờ duyệt** của mọi nguồn sang **Đã duyệt**. **Xuất bản tất cả** đưa các bản nháp đã duyệt vào thư viện. Đề gặp lỗi media sẽ hiện lý do và giữ trạng thái **Đã duyệt** để thử lại. **Lọc nguồn dữ liệu** chỉ áp dụng cho **Lịch sử job**. Mở **Chi tiết** trong lịch sử để kiểm tra hoặc xử lý từng đề.

Bộ thu thập đọc câu hỏi, đoạn đọc, clip nghe và ảnh từ màn luyện tập Study4, đọc đáp án và transcript có sẵn từ trang giải đáp, rồi lấy MP3 dùng chung cho 100 câu Listening từ màn thi toàn bài. Python worker kiểm tra đủ bảy Part, 200 câu và audio toàn phần trước khi lưu gói cùng media lên S3 và đưa đề vào **Chờ duyệt**. Full Test dùng MP3 toàn phần, còn bài theo Part, bài theo kỹ năng, Mini test và xem lại từng câu dùng clip gốc. Phiên Study4 nằm trong hồ sơ Chrome riêng dưới `.local/study4-profile` trên laptop.

Collector mặc định xử lý một job. Đặt `DAILYENGLISH_STUDY4_WORKERS=2` để dùng hai tab trong cùng phiên Study4. Audio Listening toàn phần hỗ trợ tối đa 128 MiB, và snapshot của một đề hỗ trợ tối đa 192 MiB. Collector dùng FFmpeg để đưa audio toàn phần dạng WAV, M4A, Ogg hoặc FLAC về MP3 khi gặp các định dạng này.

Để lấy lại các đề Study4 đã nhập còn thiếu MP3 toàn phần, gọi `POST /api/admin/etl/jobs/study4-backfill-full-audio` bằng phiên Admin khi collector đang chạy. Đi qua proxy Next.js thì gửi JSON `{}`. Mỗi đề được đưa vào job mới rồi đi qua quy trình duyệt và xuất bản hiện có. Khi nội dung thay đổi, hệ thống tạo phiên bản mới cho cùng đề. Bài đang làm tiếp tục dùng phiên bản đã chốt.

Khi dùng cổng API hoặc thư mục nhập khác mặc định, đặt cùng `DAILYENGLISH_API_PORT`, `DAILYENGLISH_ETL_IMPORT_PATH` và `DAILYENGLISH_ETL_WORKER_KEY` cho Docker Compose và bộ thu thập. Có thể bỏ cờ `--login` những lần sau nếu phiên Study4 còn hiệu lực.

## Nhập IELTS Reading của DOL bằng URL

Trong **Admin → ETL**, chọn **DOL Tự Học · URL đề Reading**, dán URL chi tiết một passage hoặc đề Reading toàn bài rồi bấm **Lấy đề từ URL**. Worker lưu JSON gốc nhúng trong trang để có thể phân tích lại từ snapshot. Sau khi đề vào staging, mở chi tiết để xem từng passage, duyệt và xuất bản.

Connector yêu cầu đề toàn bài có đúng ba passage và 40 câu tính điểm. Dạng chọn nhiều đáp án được đưa vào giao diện hiện tại bằng các ô chấm riêng theo thứ tự chữ cái, với hướng dẫn thứ tự trong câu hỏi.

- [IELTS CAM Inspired 16 · Reading Test 1 toàn bài](https://tuhoc.dolenglish.vn/luyen-thi-ielts/ielts-online-test-mt-ielts-16-test-1-reading-questions-answer-key-de-bai-dap-an-giai-thich-chi-tiet-free-pdf-download)
- [The future of work · Một passage](https://tuhoc.dolenglish.vn/luyen-thi-ielts/ielts-reading-practice-the-future-of-work-mock-test-ielts-16-test-1-passage-3-questions-answer-key-de-bai-dap-an-giai-thich-chi-tiet-free-pdf-download)

## Nhập cả bộ IELTS của DOL bằng URL

Trong [Admin ETL](http://localhost:3000/admin/etl), chọn **DOL Tự Học · URL bộ đề IELTS**, dán URL trang bộ rồi bấm **Nhập bộ đề từ URL**. Worker tìm các đề Reading và Listening toàn bài được liên kết trên trang. Mỗi đề có job, snapshot và kết quả nhập riêng. Trong **Lịch sử job**, mở **Chi tiết** của lần nhập để theo dõi từng đề và xử lý lỗi.

Mở từng đề trong staging để xem nội dung trước khi duyệt. Hai nút **Duyệt tất cả** và **Xuất bản tất cả** trên trang áp dụng cho các đề đủ điều kiện ở mọi nguồn.

Ví dụ dùng [IELTS CAM Inspired 18](https://tuhoc.dolenglish.vn/luyen-thi-ielts/mock-test-ielts-18-reading-listening-test-1-2-3-4-questions-answer-key-de-bai-dap-an-giai-thich-chi-tiet-free-pdf-download), gồm bốn đề Reading và bốn đề Listening. Câu gắn nhãn bản đồ được hiển thị cùng ảnh và chấm theo chữ cái người học nhập.

## Nhập IELTS Listening toàn bài của DOL bằng URL

Chọn **DOL Tự Học · URL đề Listening toàn bài** trong **Admin → ETL**. Dán URL chi tiết đề rồi bấm **Lấy đề từ URL**. Worker kiểm tra bốn section theo thứ tự, mỗi section có 10 câu, transcript và một tệp MP3. Snapshot S3 chứa dữ liệu gốc nhúng trong trang và bốn tệp MP3 tải từ CDN mà trình phát của DOL sử dụng. Admin có thể nghe thử trước khi duyệt và xuất bản.

Học viên làm bài với thời lượng mô phỏng 30 phút và mở transcript sau khi nộp. Dạng chọn nhiều đáp án dùng các ô riêng theo thứ tự chữ cái. [IELTS CAM Inspired 18 · Listening Test 3](https://tuhoc.dolenglish.vn/luyen-thi-ielts/ielts-online-test-mt-ielts-18-test-3-listening-questions-answer-key-audio-transcript-dap-an-giai-thich-chi-tiet-free-pdf-download)

## Nhập gói tệp

Thư mục này được gắn ở chế độ chỉ đọc vào Python worker Docker. Đặt tệp JSON theo một trong bốn tên sau. Đặt MP3, PNG, JPEG hoặc WebP đã được cấp quyền cạnh manifest trong thư mục con `media/`.

| Nguồn | Đề đơn | Collection |
| --- | --- | --- |
| Study4 · TOEIC | `study4-import-test.json` | `study4-import-collection.json` |
| DOL Tự Học · IELTS | `dol-import-test.json` | `dol-import-collection.json` |

Thêm URL gốc vào `sourceUrl` ở gốc JSON Study4 hoặc `package.referenceUrl` của DOL. Dùng đường dẫn HTTPS đến đề hoặc bộ đề trên `study4.com` hoặc `tuhoc.dolenglish.vn`, không kèm thông tin đăng nhập, cổng, query hoặc fragment. URL là metadata nguồn. Worker đọc nội dung từ tệp trong thư mục này.

## Định dạng đầu vào

[Fixture DailyEnglish](../fixtures/connectors) minh họa hai định dạng trung gian do dự án định nghĩa. Hợp đồng xuất dữ liệu chính thức của từng nguồn cần được kiểm chứng riêng khi có mẫu được cấp quyền.

- **Study4 `study4-package-v1`**. Gói có `kind`, `slug`, `title`, một trường `test` hoặc danh sách `tests`, và `files`. Mỗi đề có `id`, `exam: "TOEIC"`, `skill` (`R`, `L`, `LR`), `minutes`, `parts`. `fullListeningAudioId` tham chiếu MP3 toàn phần trong `files` khi đề có audio này. Câu trắc nghiệm chọn đáp án theo mã `answer` khớp `choices[].key`.
- **DOL `dol-package-v1`**. Gói có `package` (chứa `id`, `name` và `type` là `exercise` hoặc `series`), danh sách `exercises` và `resources`. Mỗi đề có `code`, `qualification: "IELTS"`, `module` (`READING`, `LISTENING`), `durationMinutes`, `sections`. Câu trắc nghiệm chọn theo vị trí `solution` bắt đầu từ 1. Câu điền dùng `accepted` và `maxTokens`.
- IELTS Reading dùng `variant` của DOL với giá trị `Academic` hoặc `General Training`. Gói Listening nhập từ tệp cần transcript, audio MP3 và ảnh PNG, JPG hoặc WebP khi có. TOEIC Part 1 cần ảnh. Tên media dùng đúng mã tệp cộng phần mở rộng, ví dụ `packing-image.png`. Dùng cùng mã cho tham chiếu trong câu.

Giữ ổn định `slug` của Study4 hoặc `package.id` của DOL khi cập nhật nội dung của cùng một gói. Mỗi đề có `id` hoặc `code` duy nhất trong nguồn. Dùng cùng một mã khi đề xuất hiện ở dạng đề đơn, trong collection hoặc ở phiên bản mới. ID dùng chữ thường ASCII, số và dấu gạch nối. Các gói thử nghiệm và gói được cấp quyền có namespace nguồn riêng.

Khi JSON và media đã sẵn sàng, mở [Admin ETL](http://localhost:3000/admin/etl), chọn mục **Gói đã cấp quyền** tương ứng và bấm **Nhập gói dữ liệu**. Sau khi sửa lỗi được báo, bấm **Thử lại job**. Job đã nhập thành công có thể **Phân tích lại từ snapshot** mà không cần tệp local.

Thư mục mặc định được Git bỏ qua, ngoại trừ tài liệu hướng dẫn này. Để chọn thư mục khác, đặt `DAILYENGLISH_ETL_IMPORT_PATH` trước khi khởi động Docker Compose.
