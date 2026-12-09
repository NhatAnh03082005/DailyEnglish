# DailyEnglish Backend – B0 đến B3 local

Mốc B0 cung cấp ASP.NET Core, PostgreSQL và một đề TOEIC Part 5 tự soạn. B1 nối xác thực và phân quyền. B2 nối thư viện, bài làm và chấm điểm. B3 lưu từ trong câu sai, chấm kiểm tra từ và hiển thị lịch sử cùng XP. Xem [kế hoạch backend](../BE_IMPLEMENTATION_PLAN.md).

## Chạy bằng Docker Compose

Mở Docker Desktop. Từ thư mục gốc dự án, chạy:

```powershell
docker compose up --build --watch
```

Compose khởi động PostgreSQL 18, ASP.NET Core, Next.js và hộp thư thử nghiệm Mailpit. API tự áp migration rồi seed đề TOEIC Part 1–7, IELTS Reading, Listening, Writing Task 1–2 và tài khoản mẫu trước khi mở [trang đăng nhập](http://localhost:3000/login). Kiểm tra API tại [localhost:5000/health/ready](http://localhost:5000/health/ready). Tùy chọn `--watch` đồng bộ mã frontend đã lưu để Next.js cập nhật trang.

Database Docker dùng volume riêng và giữ tài khoản đã tạo giữa các lần khởi động. Database PostgreSQL chạy trực tiếp trên Windows vẫn dùng dữ liệu ở `.local/postgres`. Tài khoản mẫu Docker dùng mật khẩu local `B1-local-demo-A7-only` mặc định.

Nếu đang chạy bản Windows trên cổng 3000 hoặc 5000, dừng tiến trình tương ứng hoặc chọn cổng Docker khác trong terminal trước khi chạy:

```powershell
$env:DAILYENGLISH_WEB_PORT = '3001'
$env:DAILYENGLISH_API_PORT = '5001'
docker compose up --build --watch
```

Nhấn `Ctrl+C` để dừng bản Docker. Khi sửa mã backend, chạy lại lệnh để build API mới.

## Chạy trực tiếp trên Windows

Cần .NET SDK `10.0.404` hoặc bản vá mới hơn cùng feature band và PostgreSQL 18. Từ thư mục `backend`, chạy các lệnh sau trong cùng một cửa sổ PowerShell.

```powershell
& ../infrastructure/start-postgres-local.ps1
dotnet tool restore
dotnet tool run dotnet-ef database update --project DailyEnglish.Api
dotnet run --project DailyEnglish.Api --launch-profile Local -- --seed
& ../infrastructure/seed-auth-local.ps1
dotnet run --project DailyEnglish.Api --launch-profile Local
```

Script tạo cụm PostgreSQL riêng tại `127.0.0.1:55432` và database `dailyenglish_dev`. Cụm dữ liệu, mật khẩu local và log nằm trong `.local/` ở gốc dự án. Script đặt `ConnectionStrings__DailyEnglish` cho terminal đang dùng. Nếu PostgreSQL nằm ở đường dẫn khác, truyền `-PgBin` trỏ tới thư mục chứa `psql.exe`. Nếu dùng một database phát triển đã chuẩn bị, đặt `ConnectionStrings__DailyEnglish` trong terminal trước khi chạy lệnh migration, seed và API.

Migration [InitialCatalog](DailyEnglish.Api/Data/Migrations) tạo các bảng đề, phiên bản, câu hỏi và lựa chọn. Lệnh `--seed` tạo đề mẫu TOEIC Part 1–7, IELTS Reading, Listening và Writing Task 1–2. Seed chạy trong môi trường `Development` và thực hiện theo phiên bản cố định. Khi cần đề mẫu mới, tạo dữ liệu với định danh phiên bản mới.

Migration `AccountsAndSessions` tạo bảng tài khoản, quyền và phiên. Script seed tài khoản dùng hoặc sinh mật khẩu local trong `.local/b1-test-password.txt` ở gốc dự án. File được Git bỏ qua. Chạy lại script dùng lại mật khẩu đã lưu và giữ nguyên các tài khoản mẫu.

## Kiểm tra API local

| URL | Kết quả mong đợi |
| --- | --- |
| [Health live](http://localhost:5000/health/live) | `200` khi ASP.NET Core đang chạy |
| [Health ready](http://localhost:5000/health/ready) | `200` khi PostgreSQL truy cập được và migration đã áp dụng |
| [OpenAPI JSON](http://localhost:5000/openapi/v1.json) | Tài liệu các endpoint của API đang chạy trong Development |
| [Catalog TOEIC Part 5](http://localhost:5000/api/practice-tests?exam=toeic&part=5) | Đăng nhập trước để xem một đề **TOEIC Part 5 · Office Operations**, 5 câu, đề xuất 5 phút |
| [Phiên qua Next.js](http://localhost:3000/api/backend/auth/session) | `200` với thông tin người dùng đã xác thực, `401` nếu thiếu phiên hợp lệ |
| [Quyền Admin qua Next.js](http://localhost:3000/api/backend/admin/access) | `204` cho Admin, `403` cho học viên và `401` cho khách |

Catalog Part 5 yêu cầu phiên hợp lệ và trả thêm trạng thái bài làm của tài khoản. Các thao tác ghi qua API yêu cầu header `Origin` khớp `Auth__FrontendOrigin`, mặc định là `http://localhost:3000` trong Development. Khi đổi cổng FE, cập nhật cả `AUTH_FRONTEND_ORIGIN` của Next.js.

## Kiểm thử B1 trên giao diện

Dùng [hướng dẫn cấu hình frontend](../apps/web/README.md) và đăng nhập tại [localhost:3000/login](http://localhost:3000/login). Cả ba tài khoản seed dùng mật khẩu trong `.local/b1-test-password.txt`.

| Tài khoản | Kịch bản |
| --- | --- |
| `learner-a@dailyenglish.local` | Vào Luyện đề, tải lại để kiểm tra phiên, thử mở `/admin/etl` và thấy được đưa về Luyện đề |
| `learner-b@dailyenglish.local` | Đăng nhập bằng tài khoản thứ hai để kiểm tra định danh và dữ liệu mock tách riêng |
| `admin@dailyenglish.local` | Vào `/admin/etl`, thấy mục Quản trị ETL trong menu tài khoản |

Mở [TOEIC Part 5](http://localhost:3000/app/practice?exam=toeic&part=5) khi chưa đăng nhập, tạo tài khoản mới và kiểm tra trang tự quay lại Part 5. Đăng xuất rồi mở lại trang riêng tư để kiểm tra yêu cầu đăng nhập. Job ETL tiếp tục chạy mock.

## Kiểm thử B2

Chạy Docker và mở [TOEIC Part 5](http://localhost:3000/app/practice?exam=toeic&part=5). Chọn đề **Office Operations**, đặt target, trả lời vài câu rồi trở lại thư viện. Bấm **Tiếp tục**, kiểm tra đáp án, nộp bài và xem kết quả. Migration `PracticeAttempts` được áp khi API Docker khởi động.

Chạy kiểm thử API từ thư mục gốc sau khi Docker sẵn sàng:

```powershell
node infrastructure/test-part-five-local.mjs --docker-expiry
```

Script dùng tài khoản và bài làm kiểm thử mới. Cờ `--docker-expiry` đặt thời hạn của riêng bài kiểm thử về quá khứ để xác minh hành vi hết giờ.

## Kiểm thử B3

Nộp [bài Part 5](http://localhost:3000/app/practice?exam=toeic&part=5), mở Câu sai và lưu một từ. Tại [Thư viện TOEIC](http://localhost:3000/app/vocabulary/toeic), lật thẻ rồi chạy kiểm tra nhanh. Xem điểm và lịch sử trong [Tiến bộ](http://localhost:3000/app/progress).

Docker áp dụng migration `VocabularyAndProgress` lúc khởi động. Từ thư mục gốc, chạy kiểm thử API trên stack local:

```powershell
node infrastructure/test-vocabulary-local.mjs
```

## Kiểm thử B4.1

Docker Compose chạy thêm Python worker `etl`. Đăng nhập Admin rồi mở [Quản trị ETL](http://localhost:3000/admin/etl). Chạy **Office Sentences** và mở **Chi tiết** để xem bản nháp hai câu. Chọn **Fixture có lỗi** để kiểm tra thông báo thất bại. Lần nhập này chỉ lưu staging.

```powershell
node infrastructure/test-etl-local.mjs
docker compose logs --tail=30 etl
```

Worker xử lý fixture đóng gói trong image và gọi API nội bộ bằng khóa local cấu hình qua `DAILYENGLISH_ETL_WORKER_KEY`. Worker không cần chuỗi kết nối PostgreSQL. Các endpoint fixture chỉ mở trong ASP.NET Core Development. Khi sửa mã Python hoặc fixture, chạy `docker compose up -d --build etl` để build image mới.

## Kiểm thử B4.2

Tại [Quản trị ETL](http://localhost:3000/admin/etl), nhập **Office Sentences** hoặc **Office Sentences · Bản sửa**. Mở **Chi tiết** để xem câu hỏi và các lựa chọn. Chọn **Duyệt bản nháp** rồi **Xuất bản đề**, hoặc điền lý do và chọn **Từ chối**. [Thư viện Part 5](http://localhost:3000/app/practice?exam=toeic&part=5) hiển thị phiên bản mới nhất. Nút **Tiếp tục** mở đúng bài đang làm của người học.

Để chạy lại test tự động, dùng một dự án Compose mới để có database sạch. Ví dụ trong PowerShell:

```powershell
$project = 'dailyenglish-b42-' + [guid]::NewGuid().ToString('N').Substring(0, 6)
$env:DAILYENGLISH_WEB_PORT = '3032'
$env:DAILYENGLISH_API_PORT = '5032'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3032'
$env:DAILYENGLISH_TEST_API_ORIGIN = 'http://localhost:5032'
docker compose -p $project up -d --build --wait
node infrastructure/test-etl-local.mjs --publish
docker compose -p $project down
```

Test xuất bản phiên bản đầu, tạo bài làm, sau đó xuất bản bản sửa và đối chiếu bài mới lẫn bài cũ. Mở terminal mới để quay lại cấu hình cổng mặc định.

## Kiểm thử B4.3

Chạy ở thư mục dự án với các cổng mặc định.

```powershell
docker compose up -d --build --wait
node infrastructure/test-etl-local.mjs --wikibooks
```

Trong [Quản trị ETL](http://localhost:3000/admin/etl), chọn **Wikibooks · Giới từ tiếng Anh**, bấm **Nhập từ Wikibooks** rồi mở **Chi tiết** khi job ở trạng thái **Chờ duyệt**. Xem bảy câu, thông tin giấy phép và khóa bản gốc. Chọn **Duyệt bản nháp**, sau đó **Xuất bản đề**. Đăng nhập học viên và tìm **Wikibooks · Prepositions** trong [thư viện Part 5](http://localhost:3000/app/practice?exam=toeic&part=5).

Adapter lấy [phiên bản 4682103 của Unit 1](https://en.wikibooks.org/wiki/Special:PermanentLink/4682103) qua MediaWiki API. Bộ câu chuyển thể dùng [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Worker lưu phản hồi gốc vào bucket S3 `etl-raw` trên SeaweedFS, với dữ liệu nằm trong volume `etl-objects`. Kho S3 chỉ dùng qua mạng nội bộ Docker. Bản nhập này gồm câu hỏi văn bản. [Chính sách truy cập Wikimedia API](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy)

Test tạo một tài khoản học viên kiểm thử và xuất bản đề trên database local. Chạy lại sẽ tái dùng cùng phiên bản khi câu hỏi và đáp án giữ nguyên. Khi cần đổi thông tin liên hệ trong User-Agent, đặt `DAILYENGLISH_ETL_SOURCE_CONTACT` thành địa chỉ email hoặc URL liên hệ.

## Kiểm thử B5 · TOEIC Part 6–7

```powershell
docker compose up -d --build --wait
node infrastructure/test-reading-parts-local.mjs
```

Đăng nhập học viên rồi chọn [Part 6 · Parcel Pickup](http://localhost:3000/app/practice?exam=toeic&part=6) hoặc [Part 7 · Workplace Messages](http://localhost:3000/app/practice?exam=toeic&part=7). Chọn bài, đặt target, trả lời và nộp. Phần **Về thư viện** ở trang kết quả đưa người học về đúng Part. Các câu sai có thể mở lại đoạn đọc tương ứng.

Docker cập nhật database bằng migration `ReadingPassages` và thêm hai đề tự soạn bằng seed local. Script tạo tài khoản kiểm thử mới và xác nhận phân tách catalog, chế độ mô phỏng và luyện tập, quyền sở hữu, lưu bài, tiếp tục, nộp lại, chấm điểm và XP.

## Kiểm thử B5 · TOEIC Listening Part 1–4

```powershell
docker compose up -d --build --wait
node infrastructure/test-listening-parts-local.mjs
```

Đăng nhập rồi mở [Part 1](http://localhost:3000/app/practice?exam=toeic&part=1), [Part 2](http://localhost:3000/app/practice?exam=toeic&part=2), [Part 3](http://localhost:3000/app/practice?exam=toeic&part=3) hoặc [Part 4](http://localhost:3000/app/practice?exam=toeic&part=4). Bấm **Chọn bài**, nghe và chọn đáp án, sau đó nộp bài. Mở **Audio và transcript** ở trang kết quả để nghe lại và đối chiếu.

Kịch bản và MP3 mẫu nằm trong [Catalog/Media/Listening](DailyEnglish.Api/Catalog/Media/Listening). Tệp MP3 được đóng gói sẵn trong image API. Có thể tạo lại audio từ kịch bản bằng `./infrastructure/generate-listening-audio.ps1` trên Windows có giọng Microsoft David và Zira Desktop cùng FFmpeg. Dùng ID clip và phiên bản đề mới nếu thay đổi nội dung đã xuất bản.

Ảnh Part 1 được tạo bằng công cụ sinh ảnh tích hợp và lưu tại [ảnh Packing Supplies](DailyEnglish.Api/Catalog/Media/Listening/5b18b0d0-1537-4975-9ef8-100000000021.png). Yêu cầu ảnh là chụp phong cách đời thường một nhân viên mặc sơ mi xanh nhạt đang đặt hộp bìa cứng lên một hộp khác trong kho văn phòng. Ảnh ngang 4:3, hành động rõ, chỉ một người, ánh sáng tự nhiên và không có chữ hay logo.

## Kiểm thử B5 · IELTS Reading

```powershell
docker compose up -d --build --wait
node infrastructure/test-ielts-reading-local.mjs
```

Đăng nhập rồi mở [Academic](http://localhost:3000/app/practice?exam=ielts&skill=reading&track=academic) hoặc [General Training](http://localhost:3000/app/practice?exam=ielts&skill=reading&track=general). **Toàn kỹ năng** mở bài tự soạn 40 câu. **Theo Section / Passage** mở từng đoạn riêng. Sau khi nộp, **Xem câu sai** hiển thị đáp án, giải thích và đoạn đọc.

Đề và đáp án mẫu nằm trong [dữ liệu IELTS Reading](DailyEnglish.Api/Catalog/Media/IeltsReading/samples.json). Kết quả toàn bài lưu band ước tính theo bảng Academic hoặc General Training của IDP. Bài luyện theo đoạn chỉ chấm số câu đúng. Bảng tham chiếu có thể khác ngưỡng của một đề thi cụ thể. [Cách tính điểm IELTS](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) · [Bảng quy đổi IDP](https://ielts.idp.com/turkey/results/scores/reading/en-gb)

## Kiểm thử B5 · IELTS Listening

```powershell
docker compose up -d --build --wait
node infrastructure/test-ielts-listening-local.mjs
```

Đăng nhập rồi mở [IELTS Listening](http://localhost:3000/app/practice?exam=ielts&skill=listening). **Toàn kỹ năng** mở bài 40 câu, có thể bấm Part 1–4 để chuyển đoạn nghe. **Theo Section / Passage** cho phép luyện riêng một Part với 10 câu. Sau khi nộp, mục **Audio và transcript** cho phép nghe lại và đọc nội dung từng đoạn. Band ước tính hiện ở kết quả toàn bài. [Bảng quy đổi IDP](https://ielts.idp.com/thailand/results/scores/listening)

Kịch bản và đáp án mẫu nằm trong [ielts-samples.json](DailyEnglish.Api/Catalog/Media/Listening/ielts-samples.json). Bốn MP3 được đóng gói sẵn trong image API. Có thể tạo lại từ kịch bản bằng `./infrastructure/generate-listening-audio.ps1 -Exam ielts` trên Windows có giọng Microsoft David và Zira Desktop cùng FFmpeg. Dùng ID clip và phiên bản đề mới khi sửa nội dung đã phát hành.

## Kiểm thử B6.1 · Chế độ luyện và đề mẫu

```powershell
docker compose up -d --build --wait
node infrastructure/test-practice-selections-local.mjs
```

Mở [Luyện đề TOEIC](http://localhost:3000/app/practice?exam=toeic&scope=full). Dùng **Toàn bài**, **Theo kỹ năng** hoặc **Mini test**. Full Test có 200 câu và 120 phút. Theo kỹ năng có Listening 100 câu/45 phút hoặc Reading 100 câu/75 phút. Mini test có 10, 25 hoặc 50 câu nếu chọn đủ từ các nhóm nguyên vẹn.

Mở [Mini test IELTS](http://localhost:3000/app/practice?exam=ielts&skill=reading&track=academic&scope=mini&questionCount=13). Chọn kỹ năng, loại đề Reading và số câu phù hợp với các nhóm đang có. Chọn **Dạng câu** để luyện các câu khớp trong đề và giữ passage hoặc audio của từng câu. Ví dụ Academic Reading có mini test 13 câu và Listening có mini test 10 câu.

Đề TOEIC được tự soạn để kiểm thử, dùng giọng tổng hợp và dùng lại ảnh tác vụ xếp thùng ở sáu câu Part 1. Kịch bản nằm trong [toeic-full-listening.json](DailyEnglish.Api/Catalog/Media/Listening/toeic-full-listening.json) và câu Reading ở [toeic-full-reading.json](DailyEnglish.Api/Catalog/Media/toeic-full-reading.json). Có thể tạo lại MP3 bằng `./infrastructure/generate-listening-audio.ps1 -Exam toeic-full`. [Định dạng TOEIC Listening & Reading](https://www.ets.org/toeic/about/listening-reading.html)

API lưu phạm vi và thứ tự câu trong attempt. **Tiếp tục** mở lại đúng bài của lựa chọn đó.

## Kiểm thử B6.2 · Target và quy đổi điểm

```powershell
docker compose up -d --build --wait
node infrastructure/test-practice-scoring-local.mjs
```

- Mở [TOEIC Full Test](http://localhost:3000/app/practice?exam=toeic&scope=full) để đặt target tổng điểm 10–990, hoặc chọn **Theo kỹ năng** để đặt target 5–495 cho Listening hoặc Reading. Mỗi thang dùng bước 5 điểm.
- Mở [IELTS Reading Academic](http://localhost:3000/app/practice?exam=ielts&skill=reading&track=academic) hoặc chọn General Training hay Listening. Bài 40 câu cho đặt band theo bước 0.5 trong khoảng bảng hỗ trợ. Bài ngắn giữ target theo số câu đúng. [Bảng tham khảo IELTS Reading](https://ielts.idp.com/turkey/results/scores/reading/en-gb) · [Bảng tham khảo IELTS Listening](https://ielts.idp.com/thailand/results/scores/listening)
- Kết quả TOEIC là ước tính dựa trên trung điểm của từng khoảng trong bảng luyện Asahi Press, làm tròn theo bước 5. Mỗi kỹ năng dùng 5 điểm cho 0/100 và 495 điểm cho 100/100. Tổng Full Test là tổng hai điểm kỹ năng. Bài bỏ trống toàn bộ vẫn hiện mức sàn của bảng và không ghi nhận đạt target hoặc XP. ETS hiệu chỉnh theo từng mã đề thi. [Bảng luyện Asahi Press](https://www.asahipress.com/eng/tybm500/pdf/2023RC_4C.pdf#page=12) · [Sổ tay ETS](https://www.ets.org/pdfs/toeic/toeic-listening-reading-test-examinee-handbook.pdf#page=11)

API lưu phiên bản bảng và target lúc tạo bài, rồi ghi kết quả trong giao dịch nộp. Gửi lại yêu cầu nộp hoặc tải lại trang trả về kết quả đã lưu. Các lượt làm trước migration giữ target theo số câu đúng và kết quả hiện có.

## Kiểm thử B6.3 · Thư viện và luyện lại câu sai

```powershell
docker compose up -d --build --wait
node infrastructure/test-practice-catalog-local.mjs
```

Mở [thư viện TOEIC Part 5](http://localhost:3000/app/practice?exam=toeic&part=5). Tìm theo tên trong phạm vi đang chọn, lọc theo bộ đề và trạng thái, rồi bấm **Lưu đề** và thử **Chỉ đề đã lưu**. Bộ lọc giữ trên URL khi tải lại. Nếu chạy trên một database kiểm thử sạch, có thể xuất bản bộ fixture và kiểm tra sắp xếp/lọc với nhiều bộ đề bằng `node infrastructure/test-etl-local.mjs --publish` rồi `node infrastructure/test-practice-catalog-local.mjs --with-etl`.

Nộp bài rồi chọn **Xem đáp án** để xem cả câu đúng, hoặc **Xem câu sai** để chỉ xem câu sai và bỏ trống. **Luyện lại câu sai** tạo một lượt luyện theo số câu đúng và thời gian đã chọn. Lượt này giữ passage/audio của câu gốc, tiếp tục được sau khi rời trang và xuất hiện riêng trong lịch sử. Điểm và trạng thái của bài gốc được giữ. Lượt luyện lại hiện ghi 0 XP.

## Kiểm thử B7.1 · Hợp đồng staging v2

```powershell
docker compose up -d --build --wait
node infrastructure/test-etl-v2-local.mjs
```

Đăng nhập Admin và mở [Điều phối dữ liệu đề thi](http://localhost:3000/admin/etl). Chọn **Đề đơn mẫu · TOEIC Part 6** hoặc **Collection mẫu · TOEIC và IELTS**, bấm **Chạy import mẫu** rồi mở **Chi tiết**. Chọn **Phân tích lại từ snapshot** để tạo một job mới đọc bản gốc đã lưu. Chi tiết job mới có **Xem job gốc**. Đề v2 chỉ xuất hiện trong thư viện học viên sau khi Admin xuất bản.

[Schema v2](../contracts/etl/draft.v2.schema.json) mô tả dữ liệu đã chuẩn hóa. [Fixture](../etl/fixtures) gồm manifest gốc và media. Worker lưu ZIP gồm manifest và tệp gốc ở `v2/snapshots/<sha256>.zip`. Các đối tượng audio và ảnh nằm ở `v2/assets/<sha256>.<mp3|png>` trong bucket S3-compatible `etl-raw`. PostgreSQL giữ metadata của từng lần nhập và tham chiếu đến nội dung chuẩn hóa. Nhập lại cùng fixture hoặc phân tích lại cùng snapshot dùng chung nội dung và khóa đối tượng.

Script kiểm thử đối chiếu dữ liệu đọc từ S3 với từng tệp fixture, xác nhận job chạy lại đọc được ZIP khi không có thư mục fixture, kiểm tra phân quyền và xác nhận đề mới chỉ xuất hiện ở staging.

## Kiểm thử B7.2 · Connector Study4 và DOL Tự Học

```powershell
docker compose up -d --build --wait
node infrastructure/test-etl-connectors-local.mjs
```

Mở [Admin ETL](http://localhost:3000/admin/etl), chọn nhóm **Study4** hoặc **DOL Tự Học**, rồi chọn đề đơn hoặc collection **Fixture DailyEnglish**. Các fixture dùng câu hỏi và media do DailyEnglish tự soạn. Bộ chuyển đổi đọc hai định dạng trung gian trong [fixture connector](../etl/fixtures/connectors) và đưa về [hợp đồng staging v2](../contracts/etl/draft.v2.schema.json).

Để nhập nội dung đã được cấp quyền, chọn **Gói đã cấp quyền** sau khi chuẩn bị JSON và media theo [hướng dẫn đặt gói](../etl/imports/README.md). Worker đọc thư mục gắn ở chế độ chỉ đọc, giữ URL gốc làm metadata và lưu ZIP cùng media trên S3. **Thử lại job** tạo một job mới sau khi bổ sung tệp còn thiếu. **Phân tích lại từ snapshot** đọc ZIP trên S3. Các connector hiện được xác minh với fixture tự soạn và gói local tổng hợp. Bản xuất thật và điều kiện truy cập của từng nguồn cần xác minh riêng.

## Kiểm thử B7.3 · Duyệt và xuất bản đề

Chạy trên Compose có PostgreSQL mới để kiểm tra lần xuất bản đầu tiên.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3086'
$env:DAILYENGLISH_API_PORT = '5086'
docker compose -p dailyenglish-b73-test up -d --build --wait
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3086'
node infrastructure/test-etl-publication-local.mjs
```

Trên [Admin ETL](http://localhost:3000/admin/etl), chọn fixture Study4 hoặc DOL, mở từng đề và chọn **Media và transcript** ở nhóm Listening. Duyệt bản nháp rồi bấm **Xuất bản đề**. Có thể chọn **Từ chối** sau khi nhập lý do. Mục **Mở thư viện** dẫn tới phạm vi luyện của đề đã xuất bản. Trong bộ lọc thư viện, các đề tự soạn từ fixture nằm trong **Bộ nhập thử ETL**.

Fixture **Study4 · Collection · Bản sửa Listening** giữ cùng mã đề và thay nội dung câu Listening, đáp án, audio và ảnh. API dùng phiên bản đã lưu của lượt luyện khi trả câu hỏi, media, transcript và kết quả. Nếu chỉ một đề trong collection thay đổi, các đề còn lại dùng lại phiên bản hiện có. API đọc media từ S3 bằng AWS SDK for .NET và phục vụ audio có HTTP Range qua đường dẫn yêu cầu đăng nhập. [AWS SDK for .NET](https://docs.aws.amazon.com/sdkfornet/v4/apidocs/items/S3/MS3GetObjectAsyncGetObjectRequestCancellationToken.html)

## Kiểm thử B8.1 · Từ vựng theo ngữ cảnh

Chạy với PostgreSQL mới để script xác nhận fixture chưa xuất hiện trước khi xuất bản.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3086'
$env:DAILYENGLISH_API_PORT = '5086'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b81-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3086'
node infrastructure/test-vocabulary-sources-local.mjs
```

Với tài khoản học viên, nộp một đề TOEIC hoặc IELTS, mở **Xem đáp án** hoặc **Xem câu sai**, rồi mở mục **Từ vựng trong bài**. Lọc theo **Câu hỏi**, **Đoạn đọc** hoặc **Transcript** và bấm **Lưu từ**. Thư viện cá nhân hiển thị ngữ cảnh đã lưu và liên kết về câu tương ứng trong bài.

[Danh mục từ](DailyEnglish.Api/Vocabulary/VocabularyLexicon.cs) định nghĩa các mục từ và biến thể được nhận diện. Tần suất tính trong từng ngữ cảnh gốc. Khi Docker khởi động, API lập chỉ mục các phiên bản đã xuất bản chưa được xử lý. Đề ETL mới được lập chỉ mục trong giao dịch xuất bản. Có thể chạy lại thủ công bằng `docker compose exec -T api dotnet DailyEnglish.Api.dll --index-vocabulary` sau khi migration đã áp dụng.

## Kiểm thử B8.1 · Bộ từ do Admin xuất bản

Chạy trên cơ sở dữ liệu Docker riêng để script kiểm tra cả ranh giới từ staging tới xuất bản.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3086'
$env:DAILYENGLISH_API_PORT = '5086'
docker compose -p dailyenglish-b81-sets-test up -d --build --wait
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3086'
node infrastructure/test-vocabulary-sets-local.mjs
```

Trong [Quản lý bộ từ ETL](http://localhost:3000/admin/etl/word-sets), chọn TOEIC hoặc IELTS, nhập tên và thêm từ theo ngữ cảnh. Ô tìm kiếm nhận tên từ hoặc tên đề. Mỗi bộ có tối đa 50 mục từ khác nhau. Bấm **Lưu bản nháp** trước khi **Xuất bản bộ từ**.

Học viên mở **Bộ từ đã xuất bản** từ thư viện [TOEIC](http://localhost:3000/app/vocabulary/toeic) hoặc [IELTS](http://localhost:3000/app/vocabulary/ielts). Mỗi từ hiển thị nghĩa, phiên âm, câu nguồn và phiên bản đề. Các mục trong bộ dùng ngữ cảnh mà Admin đã chọn. Thư viện từ đã lưu và lịch ôn vẫn theo từng tài khoản.

## Kiểm thử B8.2 · Thư viện và luyện từ

```powershell
$env:DAILYENGLISH_WEB_PORT = '3088'
$env:DAILYENGLISH_API_PORT = '5088'
docker compose -p dailyenglish-b82-test up -d --build --wait
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3088'
node infrastructure/test-vocabulary-b82-local.mjs
node infrastructure/test-vocabulary-local.mjs
```

Ở [Học từ vựng](http://localhost:3000/app/vocabulary), mở thư viện TOEIC hoặc IELTS. Lưu từ từ bài đã nộp để có dữ liệu luyện. **Từ câu sai** lọc các từ lưu từ câu sai hoặc bỏ trống trong đề thi. **Từ từng kiểm tra sai** dựa trên lịch sử trả lời ở bài kiểm tra từ vựng. Có thể kết hợp tab với trạng thái ghi nhớ và mang bộ lọc vào flashcard hoặc bài kiểm tra.

Sau khi chấm, thư viện cập nhật số lượt đúng/sai, trạng thái và lịch ôn. Trả lời sai chuyển về **Đang học** và hẹn ôn sau 10 phút. Một hoặc hai lần đúng liên tiếp chuyển sang **Đã nhớ** và hẹn sau 1 hoặc 3 ngày. Từ lần đúng liên tiếp thứ ba, từ ở trạng thái **Thành thạo** và hẹn ôn sau 7 ngày. Lật flashcard không ghi nhận lượt trả lời. Các tệp phát âm mẫu dùng giọng tổng hợp tiếng Anh và có thể tạo lại bằng `infrastructure/generate-vocabulary-audio.ps1`.

## Kiểm thử B9 · XP và chống cộng trùng

```powershell
$env:DAILYENGLISH_WEB_PORT = '3089'
$env:DAILYENGLISH_API_PORT = '5089'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b9-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3089'
node infrastructure/test-xp-local.mjs
```

Script dùng hai phiên đăng nhập của cùng một học viên. Nó điều chỉnh thời điểm bắt đầu và hạn ôn của dữ liệu kiểm thử trong PostgreSQL riêng để có thể kiểm tra ngay những trường hợp cần chờ nhiều ngày.

| Loại bài | Số câu cần trả lời | Thưởng lần đầu | Thưởng làm lại cùng đề và phạm vi |
| --- | ---: | ---: | ---: |
| Bài ngắn, Part, Section, Passage, mini test và lọc dạng câu | Từ 60% | 10 XP | 3 XP mỗi ngày UTC |
| TOEIC theo kỹ năng và IELTS trọn kỹ năng 40 câu | Từ 70% | 15 XP | 4 XP mỗi ngày UTC |
| TOEIC full test | Từ 80% | 20 XP | 5 XP mỗi ngày UTC |
| Luyện lại câu sai | Từ 60% | 2 XP mỗi câu sửa đúng, tối đa 10 XP một lượt | Mỗi câu nguồn được thưởng một lần |

Thời gian làm bài tối thiểu là 5 giây và ít nhất 2 giây cho mỗi câu đã trả lời, đo bằng thời gian của API. Thưởng target thêm 10 XP nếu đạt và 5 XP nếu vượt. Target theo số câu đúng phải đạt ít nhất 60% và không thấp hơn kết quả tốt nhất của đề cùng phạm vi, cùng số câu. Target TOEIC hoặc IELTS theo thang điểm dùng mốc gợi ý trong API và điểm hoặc band tốt nhất đã đạt trên cùng thang quy đổi. Thưởng target áp dụng cho kết quả đủ điều kiện đầu tiên hoặc kết quả cải thiện. Cải thiện kỷ lục cá nhân cộng 10 XP khi làm đúng ít nhất 60%. Bài có điểm quy đổi so sánh theo điểm hoặc band trên cùng thang. Bài ngắn so sánh theo số câu đúng của đề cùng phạm vi và số câu.

| Sự kiện học từ | Thưởng `b9-v1` |
| --- | --- |
| Lần đầu trả lời đúng một từ đã lưu | 10 XP |
| Ôn đúng từ ở trạng thái Đã nhớ hoặc Thành thạo khi đã đến hạn và cách lần đúng trước ít nhất 1 ngày | 4 XP mỗi từ mỗi ngày UTC |
| Nhớ đúng sau khoảng ôn đã đặt là 3 hoặc 7 ngày | Thêm lần lượt 3 hoặc 6 XP |
| Hoàn thành phiên có từ 3 câu, đúng ít nhất 70%, có ít nhất 2 từ mới hoặc đến hạn được thưởng, thời gian ít nhất 2 giây mỗi câu | 5 XP mỗi kỳ thi mỗi ngày UTC |
| Đạt lần đầu các mốc 5, 10, 25, 50 và 100 từ thành thạo | 15 XP mỗi mốc |

Giao dịch trước B9 mang phiên bản `legacy-v0`. [Tiến bộ](http://localhost:3000/app/progress) cộng XP từ `xp_ledger`. Chi tiết bài luyện hoặc kiểm tra từ hiển thị các khoản thuộc đúng lượt đó, kể cả khi xem lại sau khi tải trang.

## Kiểm thử B10.1 · Quên, đặt lại và đổi mật khẩu

Chọn **Quên mật khẩu?** tại [trang đăng nhập](http://localhost:3000/login), nhập email của tài khoản local, rồi mở thư mới trong [Mailpit](http://localhost:8025). Liên kết dẫn đến form đặt lại trên DailyEnglish. Khi đã đăng nhập, chọn **Đổi mật khẩu** tại [Tiến bộ](http://localhost:3000/app/progress) và nhập mật khẩu hiện tại. Đăng nhập lại bằng mật khẩu mới sau khi lưu. Mailpit chỉ mở giao diện và API trên loopback của máy, còn SMTP chạy trong mạng Docker. [Tài liệu Mailpit](https://mailpit.axllent.org/docs/install/docker/?query=docker)

```powershell
$env:DAILYENGLISH_WEB_PORT = '3091'
$env:DAILYENGLISH_API_PORT = '5091'
$env:DAILYENGLISH_MAIL_PORT = '8091'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3091'
$env:DAILYENGLISH_TEST_MAIL_ORIGIN = 'http://localhost:8091'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b101-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait
node infrastructure/test-passwords-local.mjs
```

Script dùng hộp thư và PostgreSQL riêng để kiểm thử hết hạn và cùng lúc gửi hai yêu cầu với một mã. Liên kết giữ mã ở phần fragment để trình duyệt không gửi mã trong URL lên server. Khi gửi lại, hệ thống giới hạn một email mỗi phút cho một tài khoản. Mỗi liên kết mới được cấp thay thế liên kết trước. Đổi hoặc đặt lại mật khẩu xóa liên kết đang chờ và thu hồi mọi phiên của tài khoản đó.

Cấu hình thử nghiệm dùng Mailpit và giữ thư trong hộp local. Môi trường gửi thư ra ngoài dùng SMTP có STARTTLS qua `Email__SmtpHost`, `Email__SmtpPort`, `Email__From`, `Email__UseTls`, và thông tin xác thực SMTP nếu nhà cung cấp yêu cầu. Đặt origin HTTPS của website tại `Auth__FrontendOrigin` để API tạo liên kết đặt lại đúng địa chỉ.

## Kiểm thử B10.2 · Hồ sơ, mục tiêu và Tiến bộ

Đăng nhập và mở [Tiến bộ](http://localhost:3000/app/progress). Chọn **Chỉnh sửa hồ sơ** để đổi tên hiển thị và **Điều chỉnh** để đặt điểm TOEIC hoặc band IELTS cùng hạn tương ứng. Sau khi lưu, tải lại trang rồi đăng xuất và đăng nhập lại để kiểm tra dữ liệu.

`GET/PUT /api/account/profile` và `GET/PUT /api/account/goals` dùng phiên đăng nhập để xác định tài khoản. Trang lấy thống kê từ `/api/progress/summary` và lịch sử từ `/api/progress/activities`. Mục tiêu TOEIC dùng điểm toàn bài tốt nhất. Mục tiêu IELTS dùng band cao nhất của Reading hoặc Listening. Hệ thống xác định kết quả đạt mục tiêu dựa trên điểm ghi nhận đến hết ngày hạn theo giờ Việt Nam.

Tuần bắt đầu vào thứ Hai theo giờ Việt Nam. Một ngày học được ghi nhận khi nộp bài có đáp án hoặc có câu trả lời từ vựng đã được chấm. Mỗi ngày đóng góp tối đa một ngày vào chuỗi. XP trong tuần lấy từ sổ XP.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3092'
$env:DAILYENGLISH_API_PORT = '5092'
$env:DAILYENGLISH_MAIL_PORT = '8092'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3092'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b102-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait
node infrastructure/test-profile-local.mjs
```

Script chạy trên PostgreSQL riêng để kiểm thử quyền truy cập giữa hai tài khoản, cập nhật đồng thời, trường dữ liệu sai, hạn mục tiêu và ranh giới ngày, tuần. Migration `20261209122337_LearnerGoals` được áp dụng khi API khởi động.

## Kiểm thử B10.3 · Trang chủ và bài đang làm

Mở [trang chủ](http://localhost:3000/) khi chưa đăng nhập để xem phần giới thiệu. Đăng nhập từ trang chủ để quay về đó. Tài khoản mới có trạng thái chưa đặt mục tiêu và chưa có bài đang làm. Với tài khoản đã học, thử đặt mục tiêu ở [Tiến bộ](http://localhost:3000/app/progress), lưu một đáp án trong bài mới, rồi về trang chủ và chọn **Tiếp tục**.

`GET /api/progress/home` yêu cầu phiên hợp lệ và dùng chung cách tính với Tiến bộ. API trả số từ đến hạn và tối đa năm bài đang làm mới nhất, gồm số câu có đáp án đã lưu, thời điểm hết giờ nếu có và thông tin phạm vi bài. Mỗi bài mở theo phiên bản đề đã gắn khi bắt đầu. API loại bài đã nộp và hết giờ khỏi danh sách. Nội dung cá nhân được lấy và hiển thị theo từng lượt truy cập với `no-store`.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3093'
$env:DAILYENGLISH_API_PORT = '5093'
$env:DAILYENGLISH_MAIL_PORT = '8093'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3093'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b103-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait api web
curl.exe -fsS --retry 10 --retry-all-errors --retry-delay 1 --output NUL $env:DAILYENGLISH_TEST_ORIGIN
node infrastructure/test-home-local.mjs
```

Script tự tạo hai tài khoản thử, kiểm tra HTML của trang chủ, quyền truy cập, trạng thái hết giờ và dữ liệu qua phiên đăng nhập mới. Để chạy thêm kiểm thử trình duyệt, đặt `DAILYENGLISH_TEST_PLAYWRIGHT` thành đường dẫn tuyệt đối tới `index.mjs` của bản Playwright đã cài Chromium.

## Kiểm thử B11 · Lumi và vật phẩm

Đăng nhập và mở [Lumi của bạn](http://localhost:3000/app/pet). **Tủ đồ** có 10 vật phẩm, ghi điều kiện của từng vật phẩm đang khóa. Tài khoản mới có Sổ tay. Chọn **Trang bị** hoặc **Tháo** trên vật phẩm, sau đó đối chiếu trạng thái trên [trang chủ](http://localhost:3000/) và [Tiến bộ](http://localhost:3000/app/progress).

| Giai đoạn | Mốc tối thiểu |
| --- | --- |
| Trứng | Ngay khi tài khoản bắt đầu |
| Sơ sinh | 20 XP |
| Trưởng thành | 250 XP và 3 từ thành thạo |
| Học giả | 1.000 XP, 10 từ thành thạo và 5 bài đạt mục tiêu có thưởng XP |
| Huyền thoại | 3.160 XP, 25 từ thành thạo, 10 bài đạt mục tiêu có thưởng XP và 3 kỷ lục cá nhân |

`GET /api/lumi` trả giai đoạn, chỉ số và tủ đồ. `PUT /api/lumi/equipment` nhận `itemKey` của vật phẩm đã mở hoặc `null` để tháo. Các mốc dùng tổng XP, số sự kiện thưởng `target-met`, số sự kiện `personal-record` và số từ đang thành thạo. Khi tài khoản cũ lần đầu dùng Lumi, hệ thống lấy thành tích hiện có để xác định giai đoạn và quyền sở hữu. Hệ thống giữ giai đoạn và vật phẩm đã mở nếu người học cần ôn lại từ. Mỗi Lumi trang bị tối đa một vật phẩm.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3094'
$env:DAILYENGLISH_API_PORT = '5094'
$env:DAILYENGLISH_MAIL_PORT = '8094'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3094'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b11-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait api web
curl.exe -fsS --retry 10 --retry-all-errors --retry-delay 1 --output NUL $env:DAILYENGLISH_TEST_ORIGIN
node infrastructure/test-lumi-local.mjs
```

Script dùng dữ liệu lịch sử giả lập trên database riêng để thử các ngưỡng cao. Các lượt chấm bài và kiểm tra từ gọi API thật để kích hoạt tiến hóa. Có thể kiểm thử thêm trên Chromium bằng cách đặt `DAILYENGLISH_TEST_PLAYWRIGHT` tới đường dẫn tuyệt đối của `index.mjs` trong bản Playwright đã cài Chromium.

## Kiểm thử B12 · Bảng xếp hạng

Đăng nhập và mở [Bảng xếp hạng](http://localhost:3000/app/leaderboard). Chọn **Tuần này** hoặc **Tuần trước**. Bảng XP có thêm **Mọi thời điểm**. Khối **Thứ hạng của bạn** hiển thị cả khi kết quả nằm ngoài trang đang xem.

Tuần bắt đầu lúc **00:00 thứ Hai theo giờ Việt Nam**, gồm thời điểm bắt đầu và kết thúc ngay trước 00:00 thứ Hai kế tiếp. Hai người đồng điểm nhận cùng hạng và hạng kế tiếp tính theo số người đứng trước, ví dụ **1, 1, 3**. Thứ tự hiển thị trong nhóm đồng hạng ổn định theo định danh nội bộ. API chỉ trả tên hiển thị, hạng, điểm và dấu nhận biết dòng của người xem.

| Bảng | Cách tính |
| --- | --- |
| XP | Tổng giao dịch XP của kỳ. Kỳ mọi thời điểm cộng toàn bộ giao dịch tới hiện tại. |
| TOEIC và IELTS | Điểm tốt nhất từ bài đã có điểm quy đổi, đủ điều kiện ghi nhận theo B9. TOEIC tách toàn bài, Listening và Reading. IELTS tách Listening, Academic Reading và General Training Reading. |
| Mục tiêu đạt | Số giao dịch thưởng XP có loại `target-met`. |
| Từ thành thạo | Số từ lần đầu lên mức thành thạo trong kỳ. Ôn lại một từ từng thành thạo không tạo thêm lượt xếp hạng. |
| Mức cải thiện | Điểm tốt nhất của tuần đã chọn trừ điểm tốt nhất của tuần liền trước. Hai kết quả phải cùng thang điểm. Chỉ mức tăng dương được xếp hạng. |

`GET /api/leaderboard` nhận `metric`, `period`, `category` cho các bảng điểm, cùng `page` và `pageSize`. Migration `20261209140748_LeaderboardIndexes` được áp dụng khi API khởi động.

```powershell
$env:DAILYENGLISH_WEB_PORT = '3095'
$env:DAILYENGLISH_API_PORT = '5095'
$env:DAILYENGLISH_MAIL_PORT = '8095'
$env:DAILYENGLISH_TEST_ORIGIN = 'http://localhost:3095'
$env:DAILYENGLISH_TEST_COMPOSE_PROJECT = 'dailyenglish-b12-test'
docker compose -p $env:DAILYENGLISH_TEST_COMPOSE_PROJECT up -d --build --wait api web
curl.exe -fsS --retry 10 --retry-all-errors --retry-delay 1 --output NUL $env:DAILYENGLISH_TEST_ORIGIN
node infrastructure/test-leaderboard-local.mjs
```

Script tạo tài khoản thử, gọi API thật để ghi XP và luyện từ, rồi dùng dữ liệu lịch sử mẫu ở hai phía của 00:00 thứ Hai để đối chiếu các kỳ. Có thể chạy thêm kiểm thử trên Chromium bằng cách đặt `DAILYENGLISH_TEST_PLAYWRIGHT` tới đường dẫn tuyệt đối của `index.mjs` trong bản Playwright đã cài Chromium.

## Nghiệm thu, sao lưu và phục hồi B13

Từ thư mục gốc, chạy `node infrastructure/run-b13-local.mjs` để kiểm tra sáu nhóm trên các Docker Compose project riêng. Báo cáo nằm dưới `.local/b13-*`. GitHub Actions dùng cùng bộ kiểm thử.

[Hướng dẫn vận hành B13](./B13_RELEASE_RUNBOOK.md) có cách chuẩn bị Chromium, chạy từng nhóm, sao lưu PostgreSQL và S3, khôi phục sang môi trường riêng và kiểm tra trước khi phát hành.

## Bản thử nghiệm giai đoạn sau · IELTS Writing

Bản thử nghiệm mặc định ẩn khỏi giao diện học viên. Để kiểm tra riêng trên Docker local, bật tùy chọn trong terminal trước khi khởi động Compose.

```powershell
$env:DAILYENGLISH_WRITING_PREVIEW = 'true'
docker compose up -d --build --wait
node infrastructure/test-ielts-writing-local.mjs
```

Đăng nhập và mở [IELTS Writing](http://localhost:3000/app/practice?exam=ielts&skill=writing). Chọn **Academic** hoặc **General Training**, sau đó chọn **Task 1** hoặc **Task 2**. Bản nháp tự lưu và có thể lưu tay bằng **Lưu bản nháp**. Sau khi nộp, có thể mở lại bài, nhận xét và band ước tính từ thư viện.

API Writing yêu cầu đăng nhập và kiểm tra quyền sở hữu. PostgreSQL lưu đề, bài viết, phiên bản bản nháp và kết quả đã chấm. Module [Writing](DailyEnglish.Api/Modules/Writing) chứa đề mẫu cùng quy tắc đánh giá. Band dựa trên quy tắc local và chỉ dùng để tham khảo khi luyện từng task. [IELTS Academic Writing](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing) · [IELTS General Training Writing](https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-writing)

Để quay về cấu hình mặc định, chạy `$env:DAILYENGLISH_WRITING_PREVIEW = 'false'` rồi chạy lại `docker compose up -d --wait`.

Để dừng PostgreSQL riêng của dự án, chạy từ thư mục `backend`.

```powershell
$dataPath = (Resolve-Path -LiteralPath '../.local/postgres').ProviderPath
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D $dataPath -m fast -w stop
```
