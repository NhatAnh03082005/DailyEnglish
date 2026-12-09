# DailyEnglish · Nghiệm thu và phục hồi

## Chạy kiểm thử trước phát hành

Từ gốc repo, chạy `node infrastructure/run-b13-local.mjs`. Mỗi nhóm dùng Compose project, database và thư mục nhập riêng. Có thể chạy riêng một nhóm bằng tham số `core`, `rankings`, `sources`, `sets`, `release` hoặc `upgrade`. Chọn dải cổng khác bằng `DAILYENGLISH_CI_FIRST_PORT` khi cần chạy nhiều bản song song.

Để kiểm thử Chromium trên máy local, đặt `DAILYENGLISH_TEST_PLAYWRIGHT` đến đường dẫn tuyệt đối của `index.mjs` từ Playwright đã cài Chromium. GitHub Actions chuẩn bị Chromium cho các nhóm có kiểm thử trình duyệt và lưu bản tổng hợp. Bản sao dữ liệu PostgreSQL và S3 nằm trong `.local/b13-*/recovery-archive` trên máy chạy kiểm thử. [Workflow CI](../.github/workflows/ci.yml)

| Điều kiện ở giai đoạn đầu | Kịch bản nghiệm thu local |
| --- | --- |
| Admin nhập và xuất bản Study4/DOL | `release` nhập đề đơn và collection bằng dữ liệu mẫu do DailyEnglish soạn, kiểm tra quyền, lỗi thiếu file, thử lại, duyệt, từ chối và xuất bản. Xác minh bản làm cũ giữ phiên bản đề và media cũ. |
| Luyện TOEIC Part 1–7 và full test | `core` đi qua hai kỹ năng, mini test, full test 200 câu, phạm vi bài, lưu và mở lại. |
| IELTS Listening, Academic và General Training Reading | `core` đối chiếu các dạng câu hỏi, audio, transcript và band. `release` làm bài IELTS từ collection đã xuất bản. |
| Mục tiêu, điểm, lịch sử và câu sai | `core` kiểm tra khóa mục tiêu, xung đột, hết giờ, nộp lặp và luyện lại. `release` kiểm tra mất mạng, bản nháp sau tải lại và đồng bộ lại trên trình duyệt. |
| Lưu, học và ôn từ | `core`, `sources` và `sets` kiểm tra ngữ cảnh, thư viện, bộ từ xuất bản, flashcard, chấm câu trả lời và lịch ôn. |
| XP và chống cộng lặp | `core` kiểm tra nộp và chấm từ hai phiên, giới hạn thưởng và sổ XP. |
| Lumi, vật phẩm và thứ hạng | `core` và `rankings` đối chiếu mở khóa, trang bị, hòa điểm, phân trang và mốc chuyển tuần. |
| Sao lưu, khôi phục và vận hành | `release` khôi phục PostgreSQL và S3 sang project mới, kiểm tra dữ liệu và đọc media từ API. `upgrade` chạy phiên bản B3 thật trước khi nâng migration, rồi kiểm tra runtime staging local. |

Trước khi nghiệm thu nguồn Study4/DOL thật, cần gói đề và tệp media đã được cấp quyền. Kết quả từ fixture xác nhận nghiệp vụ, hợp đồng nhập và luồng xuất bản. [Hợp đồng gói dữ liệu ETL](../etl/imports/README.md)

## Sao lưu và khôi phục

Với Compose local, dừng **API và worker ETL** để hai nguồn dữ liệu cùng mốc. Giữ PostgreSQL và S3 chạy trong lúc sao lưu. Đặt bản sao trong thư mục hạn chế quyền truy cập.

```powershell
docker compose -p dailyenglish stop api etl
node infrastructure/backup-local.mjs backup dailyenglish .local/dailyenglish-backup-01
docker compose -p dailyenglish up -d --wait api etl
```

Archive hoàn chỉnh có `postgres.dump`, `s3/manifest.json`, các object S3 và manifest cuối `backup.json`. File dump dùng định dạng custom. Các object giữ key, nội dung, MIME type và metadata được DailyEnglish sử dụng. Bản sao S3 chứa phiên bản hiện đang đọc được của từng object. Cấu hình bucket, IAM, KMS, lifecycle và lịch sử version của nhà cung cấp được quản lý riêng. [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) · [ListObjectsV2](https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html)

Tạo Compose project đích với cổng riêng, database mới và bucket rỗng. Giữ API và worker ngừng ở đích tới khi restore xong. Tạo bucket trước qua công cụ của nhà cung cấp S3. Chạy `node infrastructure/backup-local.mjs restore <project-đích> <thư-mục-archive>`. Script xác nhận checksum của PostgreSQL và manifest S3, kiểm tra từng object trước khi ghi và đọc đối chiếu sau khi ghi. PostgreSQL được restore trong một giao dịch vào database rỗng. Nếu restore ngắt giữa chừng, giữ đích cách ly rồi khôi phục lại vào một đích rỗng mới. [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html)

Với staging và production, chạy `pg_dump -Fc --no-owner --no-privileges -f postgres.dump` bằng cấu hình kết nối lưu trong secret store. Chạy `python -m dailyenglish_etl.s3_backup export <thư-mục-s3>` từ image worker với thông tin truy cập bucket nguồn. Restore bằng chế độ `restore` của module Python và `pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname=<database-đích> postgres.dump`. Lưu SHA-256 của gói sao lưu cùng thông tin phiên bản ứng dụng và thời điểm sao lưu. Giữ bản sao mã hóa ở nơi lưu trữ có quyền truy cập độc lập với các tiến trình ứng dụng. [Tài liệu AWS về tính toàn vẹn dữ liệu S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity.html)

Chỉ chuyển lưu lượng sang bản phục hồi sau khi xác nhận người học đăng nhập được, bài đã nộp và từ đã lưu còn đủ, số XP khớp, audio và ảnh đọc đúng, transcript mở được sau nộp và worker phân tích lại được từ snapshot. Xem xét thu hồi phiên đã phục hồi nếu có phiên bị thu hồi sau thời điểm tạo bản sao.

## Chuẩn bị staging và production

Sử dụng [mẫu Compose release](../infrastructure/compose.release.yaml) với PostgreSQL, bucket S3 và SMTP riêng cho từng môi trường. Cấp biến `DAILYENGLISH_RELEASE_*` từ trình quản lý bí mật. Ghi tag đã kiểm thử cho ba image để có thể quay lại đúng phiên bản. Cấu hình reverse proxy HTTPS về cổng loopback của web. API và worker trao đổi qua mạng nội bộ.

- Build web với `--target production --build-arg APP_ENV=staging` khi kiểm tra staging. Khi dùng domain chính thức, build với `APP_ENV=production` và `SITE_URL=https://<domain-chính-thức>` rồi truyền cùng giá trị khi chạy. Môi trường staging dùng `noindex`.
- Build API từ `backend/Dockerfile`. Chạy một lần `docker compose -f infrastructure/compose.release.yaml --env-file <env> run --rm --no-deps api dotnet DailyEnglish.Api.dll --migrate` trước khi mở lưu lượng. Lệnh chỉ áp migration. Tài khoản và đề cục bộ chỉ được seed bởi cấu hình Development.
- Đặt URL web HTTPS vào `DAILYENGLISH_RELEASE_SITE_URL` để khớp nguồn xác thực và liên kết email. Kiểm tra SMTP thật trong staging và kiểm tra cookie phiên có cờ `Secure`.
- ETL trên staging/production cần `DAILYENGLISH_RELEASE_ETL_ENABLED=true`, khóa worker riêng và profile `etl`. Thư mục import chỉ đọc. Quyền Admin và quyền dùng gói nguồn phải được xác nhận trước khi bật nhập liệu.

## Theo dõi và quay lại phiên bản trước

Theo dõi API tại `/health/live` và `/health/ready` từ mạng nội bộ. Kiểm tra HTTP trang chủ và một luồng học cần đăng nhập để xác nhận FE liên lạc được với API. Thu log `web`, `api` và `etl` vào nơi có tìm kiếm và cảnh báo. Đặt cảnh báo khi readiness lỗi liên tục, số lỗi 5xx tăng, job nằm hàng chờ lâu hoặc claim và completion của worker lặp lỗi. Health của API xác nhận khả năng truy cập PostgreSQL và migration. Đọc media và replay kiểm tra kết nối S3.

Khi job ETL lỗi, dùng ID job để tìm log worker và mở chi tiết trong Admin ETL. Sửa manifest, media hoặc thông tin kết nối rồi chọn **Thử lại job**. Chọn **Phân tích lại từ snapshot** để đối chiếu khi snapshot còn hợp lệ. Bản đã xuất bản và bài đã làm giữ nguyên liên kết phiên bản. Khi source chưa được duyệt, giữ job ở staging.

Nếu cần quay lại bản trước, dừng ghi và xác định phiên bản API cũ có tương thích với schema hiện tại hay không. Nếu tương thích, trỏ lại tag image đã nghiệm thu. Nếu schema đã đổi thiếu tương thích, phục hồi cặp PostgreSQL và S3 trước đợt phát hành vào đích riêng, kiểm tra lại rồi chuyển lưu lượng. Các thay đổi sau thời điểm sao lưu cần được đối chiếu trước khi thực hiện. Khi có domain chính thức, xác nhận robots, sitemap, canonical, HTML công khai và `noindex` cho các trang đăng nhập và học tập. [Kế hoạch FE](../FE_SEARCH_READY_PLAN.md)
