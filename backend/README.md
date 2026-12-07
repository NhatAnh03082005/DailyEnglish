# DailyEnglish Backend – B0 đến B3 local

Mốc B0 cung cấp ASP.NET Core, PostgreSQL và một đề TOEIC Part 5 tự soạn. B1 nối xác thực và phân quyền. B2 nối thư viện, bài làm và chấm điểm. B3 lưu từ trong câu sai, chấm kiểm tra từ và hiển thị lịch sử cùng XP. Xem [kế hoạch backend](../BE_IMPLEMENTATION_PLAN.md).

## Chạy bằng Docker Compose

Mở Docker Desktop. Từ thư mục gốc dự án, chạy:

```powershell
docker compose up --build --watch
```

Compose khởi động PostgreSQL 18, ASP.NET Core và Next.js. API tự áp migration rồi seed đề Part 5 và tài khoản mẫu trước khi mở [trang đăng nhập](http://localhost:3000/login). Kiểm tra API tại [localhost:5000/health/ready](http://localhost:5000/health/ready). Tùy chọn `--watch` đồng bộ mã frontend đã lưu để Next.js cập nhật trang.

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

Migration [InitialCatalog](DailyEnglish.Api/Data/Migrations) tạo các bảng đề, phiên bản, câu hỏi và lựa chọn. Chạy lại lệnh `--seed` giữ một đề và một phiên bản mẫu với 5 câu, mỗi câu có 4 lựa chọn, đáp án, giải thích và một từ liên kết. Seed chạy trong môi trường `Development` và thực hiện theo phiên bản cố định. Khi cần đề mẫu mới, tạo dữ liệu với định danh phiên bản mới.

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

Để dừng PostgreSQL riêng của dự án, chạy từ thư mục `backend`.

```powershell
$dataPath = (Resolve-Path -LiteralPath '../.local/postgres').ProviderPath
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D $dataPath -m fast -w stop
```
