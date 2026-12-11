# DailyEnglish – Nền tảng luyện đề và học từ vựng TOEIC/IELTS

> Tên repository: `DailyEnglish`  
> Tên sản phẩm dự kiến: **DailyEnglish**

## 1. Tổng quan dự án

DailyEnglish là website hỗ trợ người học luyện đề và học từ vựng TOEIC/IELTS. Sản phẩm tập trung vào hai hành động chính:

1. **Làm đề**.
2. **Học từ**.

Mọi chức năng còn lại như điểm thưởng, thú cưng và bảng xếp hạng đều nhằm khuyến khích người dùng duy trì hai hoạt động này.

Trong giai đoạn đầu, dự án không xây dựng khóa học, bài giảng hoặc lộ trình học cá nhân hóa.

## 2. Mục tiêu sản phẩm

- Cung cấp kho đề TOEIC và IELTS có thể luyện theo từng phần hoặc làm bài hoàn chỉnh.
- Giúp người dùng biến từ vựng trong đề thành nội dung ôn tập cá nhân.
- Khuyến khích người học đặt mục tiêu trước mỗi bài thi và theo dõi sự tiến bộ.
- Tạo động lực bằng điểm thưởng, thú cưng và bảng xếp hạng.
- Cho phép quản trị viên nhập, kiểm tra và xuất bản dữ liệu từ Study4 và DOL Tự Học.

## 3. Đối tượng sử dụng

- Người đang ôn thi TOEIC.
- Người đang ôn IELTS Listening và Reading.
- Người muốn học từ vựng trong ngữ cảnh đề thi.
- Quản trị viên quản lý ngân hàng đề và dữ liệu từ vựng.

## 4. Chức năng cốt lõi

### 4.1. Tài khoản người dùng

- Đăng ký.
- Đăng nhập và đăng xuất.
- Quản lý hồ sơ cá nhân.
- Lưu lịch sử làm bài.
- Lưu lịch sử học từ.
- Theo dõi điểm thưởng, thú cưng và thứ hạng.

### 4.2. Trang chủ

Sau khi đăng nhập, người dùng luôn nhìn thấy hai lựa chọn lớn:

```text
Luyện đề                        Học từ vựng
TOEIC | IELTS                   TOEIC | IELTS
```

Trang chủ hiển thị thêm:

- Tổng điểm thưởng.
- Thú cưng hiện tại.
- Số đề đã hoàn thành.
- Số từ đã nhớ và thành thạo.
- Kỷ lục TOEIC/IELTS.
- Thứ hạng trong tuần.

## 5. Khu vực luyện đề

### 5.1. TOEIC

- Luyện Part 1–7.
- Luyện riêng Listening hoặc Reading.
- Mini test 10, 25 hoặc 50 câu.
- Full test 200 câu.
- Đồng hồ làm bài.
- Tự động lưu câu trả lời.
- Chấm điểm tự động.
- Quy đổi điểm Listening, Reading và tổng điểm.
- Xem đáp án, giải thích và câu sai.
- Làm lại riêng các câu đã sai.
- Lưu từ trực tiếp từ câu hỏi và transcript.

### 5.2. IELTS

- IELTS Listening.
- IELTS Academic Reading.
- IELTS General Training Reading.
- Luyện theo Section hoặc Passage.
- Luyện theo dạng câu hỏi.
- Mini test.
- Full Listening test.
- Full Reading test.
- Đồng hồ làm bài.
- Tự động lưu câu trả lời.
- Quy đổi band tham khảo.
- Xem đáp án, giải thích và câu sai.
- Lưu từ trong passage và transcript.

IELTS Writing và Speaking sẽ được bổ sung trong giai đoạn sau vì cần hệ thống chấm AI riêng.

## 6. Đặt target trước khi làm bài

Trước khi bắt đầu, người dùng phải đặt mục tiêu phù hợp với loại bài:

```text
TOEIC Full Test: Target 700 điểm
IELTS Reading: Target Band 6.5
TOEIC Part 5: Target đúng 24/30 câu
```

Target được khóa khi bài thi bắt đầu. Sau khi nộp bài, hệ thống so sánh kết quả với target để tính thưởng.

Ví dụ:

```text
Target: 700
Kết quả: 735
Vượt target: 35 điểm
Thưởng đạt target: +50 XP
Thưởng vượt target: +10 XP
Kỷ lục cá nhân mới: +20 XP
```

## 7. Khu vực học từ vựng

### 7.1. Nguồn từ

- Từ xuất hiện trong đề TOEIC.
- Từ trong IELTS Reading.
- Từ trong transcript Listening.
- Từ nằm trong câu người dùng trả lời sai.
- Từ người dùng chủ động lưu.
- Bộ từ do quản trị viên tạo.

### 7.2. Thông tin của một từ

- Từ gốc và dạng hiển thị.
- Phiên âm.
- Loại từ.
- Nghĩa tiếng Việt.
- Định nghĩa tiếng Anh.
- Audio phát âm.
- Câu gốc trong đề.
- Ví dụ bổ sung.
- Nhãn TOEIC hoặc IELTS.
- Đề, Part, Section hoặc Passage chứa từ.
- Số lần xuất hiện.
- Trạng thái học của người dùng.

### 7.3. Chế độ học

- Flashcard.
- Chọn nghĩa đúng.
- Chọn từ đúng theo nghĩa.
- Điền từ vào câu.
- Nghe và chọn từ.
- Viết lại từ.
- Ôn các từ từng trả lời sai.
- Ôn các từ đến hạn.

### 7.4. Trạng thái ghi nhớ

```text
Chưa học → Đang học → Đã nhớ → Đã thành thạo
```

Một từ chỉ được tính là đã học khi người dùng thực hiện câu kiểm tra, không tính khi chỉ mở hoặc lướt qua flashcard.

## 8. Điểm thưởng

### 8.1. Điểm từ luyện đề

- Hoàn thành bài ngắn, bài theo kỹ năng hoặc full test.
- Đạt target.
- Vượt target.
- Lập kỷ lục cá nhân.
- Làm đúng lại các câu từng sai.

Điểm hoàn thành bài chỉ ở mức thấp. Phần thưởng lớn tập trung vào kết quả và sự tiến bộ thực tế.

### 8.2. Điểm từ học từ vựng

- Hoàn thành phiên học.
- Trả lời đúng từ mới.
- Ôn đúng từ đến hạn.
- Nhớ lại từ sau ba ngày hoặc bảy ngày.
- Đạt các mốc số lượng từ thành thạo.

### 8.3. Chống cày điểm không thực chất

- Không cộng điểm khi chỉ mở đề rồi thoát.
- Phải hoàn thành tối thiểu tỷ lệ câu hỏi quy định.
- Làm lại cùng một đề chỉ nhận điểm cơ bản thấp.
- Chỉ nhận lại thưởng target khi kết quả tốt hơn lần trước.
- Target quá thấp so với lịch sử không nhận thưởng lớn.
- Phát hiện thời gian trả lời nhanh bất thường.
- Không cộng điểm khi chỉ lướt flashcard.
- Mọi giao dịch điểm có mã chống cộng lặp.

## 9. Thú cưng

Điểm thưởng và thành tích giúp thú cưng phát triển:

```text
Trứng → Sơ sinh → Trưởng thành → Học giả → Huyền thoại
```

Điều kiện tiến hóa có thể kết hợp:

- Tổng XP.
- Số từ đã thành thạo.
- Số bài đạt target.
- Số lần lập kỷ lục cá nhân.

Phiên bản đầu gồm:

- Một thú cưng.
- Năm giai đoạn phát triển.
- Khoảng 10 vật phẩm như quần áo, kính, mũ, bàn học và huy hiệu.

## 10. Bảng xếp hạng

Các bảng xếp hạng riêng:

- TOEIC tuần.
- IELTS tuần.
- XP tuần.
- Số target đã đạt.
- Số từ thành thạo.
- Mức cải thiện điểm số.

Không xếp chung điểm thi TOEIC và IELTS vì hai kỳ thi sử dụng thang điểm khác nhau. Bảng tổng sử dụng XP.

Thứ hạng tuần được đặt lại theo chu kỳ, nhưng tổng XP suốt đời vẫn được giữ để phát triển thú cưng.

## 11. Quản trị và ETL dữ liệu

### 11.1. Nguồn dữ liệu

- Study4 cho TOEIC Reading và Listening.
- DOL Tự Học cho IELTS Reading và Listening.

Dự án đã có quyền sử dụng dữ liệu từ hai nguồn. Mỗi nội dung vẫn cần lưu nguồn gốc, URL và thời điểm nhập để phục vụ kiểm tra và cập nhật.

### 11.2. Pipeline nhập dữ liệu

ETL được chạy thủ công từ trang quản trị hoặc bằng câu lệnh, không cần Scheduler trong giai đoạn đầu.

```text
Admin khởi chạy ETL
        ↓
Study4 Connector / DOL Connector
        ↓
Lưu HTML, JSON, audio và hình ảnh gốc
        ↓
Chuẩn hóa về cấu trúc dữ liệu chung
        ↓
Kiểm tra, loại trùng và tạo phiên bản
        ↓
Admin kiểm duyệt
        ↓
Xuất bản vào ngân hàng đề
        ↓
Trích xuất từ vựng
```

### 11.3. Yêu cầu ETL

- Nhập một đề hoặc một collection.
- Hỗ trợ TOEIC Reading và Listening.
- Hỗ trợ IELTS Reading và Listening.
- Tải audio, transcript và hình ảnh.
- Lưu raw snapshot để có thể chạy lại parser.
- Phát hiện đề mới, đề trùng và đề đã thay đổi.
- Không ghi trực tiếp dữ liệu crawler vào production.
- Dữ liệu phải qua staging và kiểm duyệt.
- Giữ phiên bản cũ để kết quả bài làm trước đây không thay đổi.

## 12. Kiến trúc dự kiến

Kiến trúc chi tiết sẽ được thiết kế trong giai đoạn triển khai. Cấu trúc cấp cao hiện tại:

```text
Next.js Frontend
        │
        ▼
ASP.NET Core Web API
        │
        ├── PostgreSQL
        ├── Object Storage
        └── ETL Job
                │
                ▼
        .NET Worker Service
                │
        ┌───────┴────────┐
        ▼                ▼
Study4 Connector    DOL Connector
```

Các lựa chọn tạm chốt:

- Frontend: Next.js và TypeScript.
- Backend: ASP.NET Core Web API.
- ETL: .NET Worker Service.
- Database: PostgreSQL.
- ORM: Entity Framework Core.
- Crawler: Playwright for .NET và HTTP/HTML parser.
- File, hình ảnh và audio: S3-compatible Object Storage.
- ETL được kích hoạt thủ công.
- Chưa cần Redis hoặc Scheduler trong giai đoạn đầu.

## 13. Các trang cần xây dựng

- Đăng ký.
- Đăng nhập.
- Trang chủ.
- Thư viện đề TOEIC.
- Thư viện đề IELTS.
- Trang chọn chế độ luyện tập.
- Trang làm bài Reading.
- Trang làm bài Listening.
- Trang kết quả.
- Trang xem và làm lại câu sai.
- Thư viện từ vựng TOEIC.
- Thư viện từ vựng IELTS.
- Trang flashcard.
- Trang kiểm tra từ.
- Trang thú cưng và vật phẩm.
- Bảng xếp hạng.
- Hồ sơ và lịch sử học.
- Trang quản trị đề và ETL.

## 14. Timeline cấp cao trong bốn tuần

### Tuần 1 – Nền tảng

- Khởi tạo frontend, backend, worker và database.
- Đăng ký, đăng nhập và phân quyền.
- Thiết kế cấu trúc dữ liệu đề, từ vựng và người dùng.
- Xây dựng giao diện nền tảng và khung quản trị.

### Tuần 2 – ETL và ngân hàng đề

- Hoàn thiện Study4 Connector và DOL Connector.
- Nhập Reading, Listening, audio, transcript và hình ảnh.
- Chuẩn hóa, kiểm tra, loại trùng và quản lý phiên bản.
- Xây dựng quy trình kiểm duyệt và xuất bản.

### Tuần 3 – Luyện đề

- Hoàn thiện TOEIC Part 1–7, mini test và full test.
- Hoàn thiện IELTS Listening, Academic Reading và General Training Reading.
- Target, tự động lưu, chấm điểm, lịch sử và làm lại câu sai.
- Lưu từ trực tiếp từ đề.

### Tuần 4 – Từ vựng và game hóa

- Thư viện từ, flashcard và các chế độ kiểm tra.
- Trạng thái ghi nhớ và lịch ôn tập.
- Điểm thưởng và chống cày điểm.
- Thú cưng, vật phẩm và bảng xếp hạng.
- Kiểm thử, sửa lỗi và triển khai.

## 15. Luồng sử dụng chính

```text
Admin nhập và xuất bản đề
            ↓
Người dùng chọn TOEIC hoặc IELTS
            ↓
Chọn Reading hoặc Listening
            ↓
Đặt target và làm bài
            ↓
Nhận kết quả, xem câu sai
            ↓
Lưu và học từ trong đề
            ↓
Nhận XP và phát triển thú cưng
            ↓
Tham gia bảng xếp hạng
```

## 16. Nguyên tắc sản phẩm

- Luôn ưu tiên trải nghiệm **làm đề** và **học từ**.
- Không để game hóa làm người dùng phân tâm khỏi việc học.
- Phần thưởng lớn phải gắn với tiến bộ thực tế.
- Dữ liệu đề phải có nguồn, phiên bản và trạng thái kiểm duyệt.
- Đáp án và chấm điểm được xử lý ở backend.
- Thiết kế ưu tiên sử dụng tốt trên cả máy tính và điện thoại.

## 17. Hướng phát triển sau phiên bản đầu

- IELTS Writing và Speaking.
- AI hỗ trợ chấm Writing và Speaking.
- Nhiều thú cưng và vật phẩm hơn.
- Nhiệm vụ và sự kiện học tập.
- Phân tích điểm yếu theo dạng câu hỏi.
- Tối ưu lịch ôn từ cá nhân.
- Ứng dụng di động hoặc PWA.

## 18. Tiêu chí hoàn thành phiên bản đầu

Phiên bản đầu được xem là hoàn thành khi vòng lặp sau hoạt động ổn định:

```text
Nhập đề
→ Xuất bản
→ Làm đề
→ Chấm điểm
→ Học từ
→ Nhận thưởng
→ Phát triển thú cưng
→ Quay lại học tiếp
```
