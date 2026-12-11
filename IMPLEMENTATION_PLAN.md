# DailyEnglish – Kế hoạch triển khai

Tài liệu này mô tả kế hoạch triển khai cấp cao cho DailyEnglish. Phạm vi chức năng chi tiết được mô tả trong [PROJECT_IDEA.md](./PROJECT_IDEA.md).

## 1. Mục tiêu triển khai

Xây dựng một phiên bản DailyEnglish có vòng lặp sử dụng hoàn chỉnh:

```text
Admin nhập và xuất bản đề
            ↓
Người dùng luyện TOEIC/IELTS
            ↓
Hệ thống chấm điểm và lưu lịch sử
            ↓
Người dùng học từ trong đề
            ↓
Nhận XP, phát triển thú cưng
            ↓
Tham gia bảng xếp hạng
```

Phiên bản đầu phải hỗ trợ đầy đủ:

- TOEIC Listening Part 1–4.
- TOEIC Reading Part 5–7.
- TOEIC mini test và full test 200 câu.
- IELTS Listening.
- IELTS Academic Reading.
- IELTS General Training Reading.
- Luyện theo Part, Section, Passage và dạng câu hỏi.
- Đặt target, chấm điểm, xem câu sai và làm lại câu sai.
- Học từ vựng từ câu hỏi, passage và transcript.
- Điểm thưởng, thú cưng, vật phẩm và bảng xếp hạng.
- ETL thủ công từ Study4 cho TOEIC và DOL Tự Học cho IELTS.

IELTS Writing và Speaking chưa thuộc phạm vi triển khai của phiên bản đầu.

## 2. Kiến trúc cấp cao tạm chốt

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

Các thành phần chính:

- **Frontend:** Next.js, TypeScript.
- **Backend:** ASP.NET Core Web API.
- **ETL:** .NET Worker Service.
- **Database:** PostgreSQL.
- **ORM:** Entity Framework Core.
- **Crawler:** Playwright for .NET kết hợp HTTP/HTML parser.
- **Media:** S3-compatible Object Storage.
- **Job nền:** PostgreSQL job table hoặc Hangfire sử dụng PostgreSQL.
- **Kích hoạt ETL:** thủ công từ trang Admin hoặc câu lệnh.

Kiến trúc bên trong từng module sẽ được thiết kế chi tiết khi bắt đầu triển khai module đó.

## 3. Cấu trúc repository dự kiến

```text
DailyEnglish/
├── apps/
│   └── web/                         # Next.js frontend
├── backend/
│   ├── DailyEnglish.Api/            # ASP.NET Core API
│   ├── DailyEnglish.Application/    # Use cases và nghiệp vụ
│   ├── DailyEnglish.Domain/         # Entity và quy tắc domain
│   ├── DailyEnglish.Infrastructure/ # Database, storage, auth
│   ├── DailyEnglish.Etl.Worker/     # Background worker
│   ├── DailyEnglish.Etl.Study4/     # Study4 connector
│   ├── DailyEnglish.Etl.Dol/        # DOL connector
│   └── DailyEnglish.Tests/          # Automated tests
├── docs/                            # Tài liệu dự án
├── infrastructure/                  # Docker và triển khai
├── PROJECT_IDEA.md
└── IMPLEMENTATION_PLAN.md
```

Đây là cấu trúc định hướng, có thể điều chỉnh khi khởi tạo source code thực tế.

## 4. Các nhóm công việc chính

### 4.1. Nền tảng hệ thống

- Khởi tạo frontend, backend và worker.
- Cấu hình PostgreSQL và migration.
- Thiết lập môi trường development, staging và production.
- Thiết lập Docker.
- Cấu hình logging, xử lý lỗi và health check.
- Thiết lập quy tắc code và kiểm tra tự động trên GitHub.

### 4.2. Tài khoản và phân quyền

- Đăng ký, đăng nhập và đăng xuất.
- Quản lý phiên đăng nhập.
- Quên và đổi mật khẩu.
- Hồ sơ người dùng.
- Phân quyền User và Admin.
- Bảo vệ API và trang quản trị.

### 4.3. Ngân hàng đề

- Cấu trúc TOEIC và IELTS.
- Section, Part, Passage, câu hỏi và lựa chọn.
- Audio, hình ảnh và transcript.
- Đáp án và giải thích.
- Trạng thái nháp, chờ duyệt và đã xuất bản.
- Quản lý phiên bản đề.
- Tìm kiếm và lọc đề.

### 4.4. ETL và trang quản trị

- Study4 Connector cho TOEIC Reading và Listening.
- DOL Connector cho IELTS Reading và Listening.
- Lưu raw snapshot.
- Chuẩn hóa dữ liệu hai nguồn.
- Kiểm tra cấu trúc đề.
- Phát hiện trùng lặp và thay đổi.
- Tải audio và hình ảnh.
- Quản lý ETL job và lỗi.
- Chạy lại parser từ raw data.
- Xem trước, kiểm duyệt và xuất bản đề.

### 4.5. Luyện đề

- Thư viện TOEIC và IELTS.
- Luyện theo Part, Section và Passage.
- Mini test và full test.
- Đặt và khóa target.
- Đồng hồ làm bài.
- Trình phát audio.
- Tự động lưu đáp án.
- Tiếp tục bài đang làm.
- Nộp và chấm điểm.
- Quy đổi TOEIC score và IELTS band.
- Xem đáp án, giải thích và câu sai.
- Làm lại câu sai.
- Lưu lịch sử và thành tích cá nhân.

### 4.6. Học từ vựng

- Trích từ từ đề và transcript.
- Chuẩn hóa từ gốc.
- Lưu nghĩa, phiên âm, loại từ và audio.
- Liên kết từ với câu nguồn.
- Thư viện từ TOEIC và IELTS.
- Flashcard.
- Các chế độ kiểm tra từ.
- Bốn trạng thái ghi nhớ.
- Ôn từ sai và từ đến hạn.
- Theo dõi số lần đúng, sai và mức độ thành thạo.

### 4.7. Điểm thưởng và thú cưng

- Reward ledger.
- Thưởng hoàn thành bài.
- Thưởng đạt và vượt target.
- Thưởng kỷ lục cá nhân.
- Thưởng học và nhớ từ.
- Quy tắc chống cày điểm.
- Một thú cưng với năm giai đoạn.
- Khoảng 10 vật phẩm.
- Điều kiện tiến hóa và mở khóa vật phẩm.

### 4.8. Bảng xếp hạng

- XP tuần.
- TOEIC tuần.
- IELTS tuần.
- Số target đã đạt.
- Số từ thành thạo.
- Mức cải thiện điểm số.
- Lưu tổng XP suốt đời.

### 4.9. Kiểm thử và vận hành

- Kiểm thử nghiệp vụ chấm điểm.
- Kiểm thử reward và chống cộng điểm hai lần.
- Kiểm thử ETL hai nguồn.
- Kiểm tra audio, transcript và hình ảnh.
- Kiểm thử phân quyền và bảo mật.
- Kiểm thử giao diện máy tính và điện thoại.
- Sao lưu database.
- Theo dõi lỗi frontend, backend và worker.
- Chuẩn bị hướng dẫn vận hành cho Admin.

## 5. Timeline triển khai bốn tuần

## Tuần 1 – Nền tảng và dữ liệu cơ sở

Các công việc lớn:

- Khởi tạo cấu trúc source code.
- Thiết lập frontend, backend, worker và PostgreSQL.
- Xây dựng đăng ký, đăng nhập và phân quyền.
- Thiết kế cấu trúc dữ liệu người dùng, đề thi, từ vựng và phần thưởng.
- Xây dựng giao diện nền tảng và khung trang Admin.
- Thiết lập môi trường phát triển và quy trình kiểm tra code.

Kết quả cần đạt:

- Các thành phần hệ thống kết nối được với nhau.
- Người dùng có thể đăng ký và đăng nhập.
- Admin có thể truy cập khu vực quản trị.
- Database sẵn sàng cho ETL và luyện đề.

## Tuần 2 – ETL và ngân hàng đề

Các công việc lớn:

- Hoàn thiện Study4 Connector và DOL Connector.
- Nhập TOEIC/IELTS Reading và Listening.
- Tải passage, transcript, câu hỏi, đáp án, audio và hình ảnh.
- Lưu raw snapshot và staging data.
- Chuẩn hóa, kiểm tra và loại dữ liệu trùng.
- Quản lý phiên bản đề.
- Xây dựng luồng Admin kiểm duyệt và xuất bản.
- Nhập bộ dữ liệu thực tế phục vụ phát triển.

Kết quả cần đạt:

- ETL có thể chạy thủ công.
- Dữ liệu từ cả hai nguồn được đưa về cùng một cấu trúc.
- Admin có thể kiểm tra và xuất bản đề.
- Có dữ liệu TOEIC và IELTS thực tế trong hệ thống.

## Tuần 3 – Hệ thống luyện đề

Các công việc lớn:

- Hoàn thiện TOEIC Part 1–7.
- Hoàn thiện TOEIC mini test và full test 200 câu.
- Hoàn thiện IELTS Listening.
- Hoàn thiện IELTS Academic và General Training Reading.
- Xây dựng target, đồng hồ và tự động lưu đáp án.
- Xây dựng trình phát audio.
- Chấm điểm và quy đổi kết quả.
- Xem đáp án, giải thích và câu sai.
- Làm lại câu sai và lưu lịch sử.
- Lưu từ trực tiếp từ bài thi.

Kết quả cần đạt:

- Người dùng hoàn thành được toàn bộ luồng luyện đề.
- Reading và Listening hoạt động trên máy tính và điện thoại.
- Kết quả và lịch sử được lưu chính xác.

## Tuần 4 – Từ vựng, game hóa và phát hành

Các công việc lớn:

- Hoàn thiện trích xuất và thư viện từ vựng.
- Flashcard và các chế độ kiểm tra từ.
- Trạng thái ghi nhớ và ôn từ đến hạn.
- Điểm thưởng và chống cày điểm.
- Thú cưng năm giai đoạn và vật phẩm.
- Các bảng xếp hạng.
- Hoàn thiện trang chủ và hồ sơ học tập.
- Kiểm thử toàn bộ hệ thống.
- Sửa lỗi, tối ưu và triển khai.
- Thiết lập sao lưu và theo dõi lỗi.

Kết quả cần đạt:

- Vòng lặp làm đề, học từ và nhận thưởng hoạt động đầy đủ.
- Phiên bản DailyEnglish đầu tiên được triển khai để sử dụng.

## 6. Thứ tự phụ thuộc

```text
Nền tảng và database
        ↓
ETL và ngân hàng đề
        ↓
Luyện đề và chấm điểm
        ↓
Từ vựng
        ↓
Reward và thú cưng
        ↓
Bảng xếp hạng
        ↓
Kiểm thử và phát hành
```

Một số công việc giao diện có thể thực hiện song song bằng dữ liệu mẫu, nhưng chức năng thật phải tuân theo thứ tự phụ thuộc trên.

## 7. Quản lý công việc trên GitHub

Mỗi nhóm chức năng nên được theo dõi bằng GitHub Issue:

- `foundation`
- `authentication`
- `exam-bank`
- `etl-study4`
- `etl-dol`
- `exam-player`
- `scoring`
- `vocabulary`
- `rewards`
- `pets`
- `leaderboard`
- `testing`
- `deployment`

Quy trình code đề xuất:

```text
Tạo Issue
→ Tạo feature branch
→ Phát triển và kiểm thử
→ Tạo Pull Request
→ Kiểm tra tự động
→ Merge vào main
```

Không nên phát triển trực tiếp trên nhánh `main`.

## 8. Tiêu chí hoàn thành một chức năng

Một chức năng chỉ được xem là hoàn thành khi:

- Nghiệp vụ chính hoạt động đúng.
- Có xử lý lỗi và trạng thái chờ.
- Có kiểm tra phân quyền nếu cần.
- Dữ liệu được lưu đúng và không tạo bản ghi trùng.
- Giao diện sử dụng được trên máy tính và điện thoại.
- Có kiểm thử phù hợp với mức độ rủi ro.
- Không làm hỏng các chức năng đã hoàn thành.
- Có ghi chú hoặc tài liệu vận hành khi cần.

## 9. Rủi ro chính và phương án xử lý

### Thay đổi cấu trúc website nguồn

- Tách connector theo từng nguồn.
- Lưu raw snapshot.
- Cô lập dữ liệu lỗi ở staging.
- Không tự động xuất bản dữ liệu chưa kiểm tra.

### Audio hoặc hình ảnh không ổn định

- Tải về Object Storage.
- Lưu checksum và trạng thái xử lý.
- Kiểm tra định dạng, thời lượng và khả năng phát.

### Sai điểm hoặc sai đáp án

- Chấm điểm hoàn toàn ở backend.
- Kiểm tra cấu trúc đề trước khi xuất bản.
- Viết test cho từng dạng câu hỏi và thang điểm.

### Cộng thưởng nhiều lần

- Sử dụng reward ledger.
- Mỗi giao dịch có idempotency key.
- Chấm điểm và tạo thưởng trong transaction.

### Phạm vi lớn trong bốn tuần

- Theo dõi tiến độ theo kết quả đầu ra mỗi tuần.
- Ưu tiên xử lý các phần đang chặn công việc tiếp theo.
- Dùng dữ liệu mẫu để frontend không phải chờ ETL hoàn thiện hoàn toàn.
- Không mở rộng thêm chức năng ngoài phạm vi tài liệu trong quá trình triển khai.

## 10. Kết quả bàn giao

- Source code Next.js frontend.
- Source code ASP.NET Core backend.
- Source code ETL Worker và hai connector.
- PostgreSQL migrations.
- Docker và cấu hình môi trường.
- Trang quản trị ETL và ngân hàng đề.
- Website luyện TOEIC/IELTS Reading và Listening.
- Hệ thống học từ vựng.
- Điểm thưởng, thú cưng và bảng xếp hạng.
- Automated tests cho các nghiệp vụ quan trọng.
- Tài liệu chạy dự án và vận hành ETL.
- Phiên bản triển khai có thể sử dụng.

## 11. Điều kiện hoàn thành dự án giai đoạn đầu

DailyEnglish được xem là hoàn thành giai đoạn đầu khi:

1. Admin nhập và xuất bản được đề TOEIC từ Study4 và đề IELTS từ DOL Tự Học.
2. Người dùng luyện được TOEIC Part 1–7 và full test.
3. Người dùng luyện được IELTS Listening, Academic Reading và General Training Reading.
4. Target, chấm điểm, lịch sử và sửa câu sai hoạt động chính xác.
5. Người dùng lưu, học và ôn được từ trong đề.
6. Điểm thưởng và chống cày điểm hoạt động đúng.
7. Thú cưng, vật phẩm và bảng xếp hạng hoạt động.
8. Hệ thống được kiểm thử, sao lưu và triển khai ổn định.
