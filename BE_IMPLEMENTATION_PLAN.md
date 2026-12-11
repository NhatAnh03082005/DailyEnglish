# DailyEnglish – Kế hoạch Backend và tích hợp Frontend

> **Ngày lập:** 07/12/2026  
> **Cập nhật:** 09/12/2026
>
> **Trạng thái:** B13 đã nghiệm thu trên Docker local, gồm luồng học viên và Admin, nâng cấp từ bản B3, sao lưu và khôi phục PostgreSQL cùng S3. B7.2 đã kiểm thử dữ liệu thật với bộ TOEIC Study4 và cả bộ IELTS Reading/Listening của DOL. Phạm vi còn lại được theo dõi tại [mốc B6–B13](#9-lộ-trình-hoàn-thiện-phiên-bản-đầu).
> **Mốc đầu tiên:** TOEIC Part 5 từ đăng nhập đến kết quả, lưu từ và xem tiến bộ với API thật.  
> **Tài liệu:** [Plan FE](./FE_SEARCH_READY_PLAN.md) · [Yêu cầu sản phẩm](./PROJECT_IDEA.md) · [Kế hoạch tổng thể](./IMPLEMENTATION_PLAN.md) · [OpenAPI khởi điểm](./apps/web/openapi/dailyenglish.v1.yaml)

## 1. Phạm vi và thứ tự bàn giao

FE Next.js đã nối ASP.NET Core cho phiên và phân quyền, luyện TOEIC và IELTS Reading/Listening, học từ TOEIC/IELTS, Tiến bộ, Lumi và bảng xếp hạng. Full Test TOEIC, bài theo kỹ năng và mini test TOEIC/IELTS dùng đề mẫu lưu trong PostgreSQL qua API thật. Admin đã nhập, duyệt và xuất bản đề từ fixture hoặc nguồn được phép qua Python worker. Chi tiết theo [yêu cầu sản phẩm](./PROJECT_IDEA.md) và [điều kiện hoàn thành phiên bản đầu](./IMPLEMENTATION_PLAN.md#11-điều-kiện-hoàn-thành-dự-án-giai-đoạn-đầu).

| Mốc | Kết quả bàn giao | Điều kiện bắt đầu mốc tiếp theo |
| --- | --- | --- |
| B0 · Khởi tạo API local | **Đạt**. ASP.NET Core, PostgreSQL, migration ngân hàng đề, health, OpenAPI và seed Part 5 có thể chạy lại | API trên database đã migrate trả một đề Part 5 đã xuất bản |
| B1 · Tài khoản và quyền | **Đạt**. Đăng ký, đăng nhập, đăng xuất, phiên có thể thu hồi và quyền học viên/Admin trên PostgreSQL | Next.js giữ `returnTo`. Hai tài khoản học viên có định danh riêng và chỉ Admin mở được khu ETL. |
| B2 · Làm bài Part 5 | **Đạt local**. Thư viện, bắt đầu, tiếp tục, target khóa, đồng hồ, autosave, nộp và chấm điểm | Đã kiểm thử khôi phục khi API gián đoạn, lưu đồng thời và nộp lại |
| B3 · Từ vựng và Tiến bộ | **Đạt local**. Lưu từ từ câu sai, thư viện TOEIC, flashcard, kiểm tra từ, trạng thái ghi nhớ và lịch sử XP | Đã xác nhận kết quả bài thi và bài kiểm tra từ cùng xuất hiện trong Tiến bộ sau khi tải lại |
| B4 · ETL và ngân hàng đề | Worker và job Admin, staging, chuẩn hóa, duyệt và xuất bản đề | Một job nhập bộ mẫu được tái chạy an toàn và đề đã duyệt xuất hiện trong catalog |
| B4.1 · Nhập fixture đến staging | **Đạt local**. Admin tạo job, Python chuẩn hóa, API lưu bản nháp | Đã thử fixture lỗi, nhập lại và nhận lại job hết hạn |
| B4.2 · Duyệt và xuất bản | **Đạt local**. Admin duyệt, từ chối có lý do và xuất bản phiên bản đề | Thư viện hiện phiên bản mới, bài đang làm và kết quả chấm giữ phiên bản cũ |
| B4.3 · Nguồn đề mở | **Đạt local**. Worker tải bản Wikibooks đã duyệt, lưu phản hồi vào S3 và đưa 7 câu vào staging | Admin duyệt và xuất bản. Học viên thấy đề và làm được. Nhập lại cùng nội dung giữ nguyên phiên bản. |
| B5 · Mở rộng | **Đạt local cho TOEIC Part 1–7, IELTS Reading và IELTS Listening.** Reading và Listening có bài 40 câu và bài luyện từng phần. | Kiểm thử riêng từng nghiệp vụ và hợp đồng mở rộng |

Mốc tích hợp đầu đã được nghiệm thu ở B3. B6–B13 tiếp tục theo các nhóm còn thiếu của phiên bản đầu. Trang chủ `/` là trang nội dung công khai duy nhất trong MVP hiện tại. Giữ các route Next.js đã có và thay nguồn dữ liệu tại từng màn hình khi tích hợp. Google OAuth là hạng mục tùy chọn. IELTS Writing và Speaking thuộc giai đoạn sau.

## 2. Kiến trúc và môi trường local

- Giữ ASP.NET Core Web API, EF Core và PostgreSQL cho nghiệp vụ. Từ B4, chạy ETL bằng Python worker với image và tiến trình riêng. Worker nhận job và gửi bản nháp qua API nội bộ. ASP.NET Core sở hữu bảng job, schema staging, quyền duyệt và phiên bản xuất bản. Khi nhập nguồn thật, lưu bản gốc và media vào object storage tương thích S3.
- Tổ chức nghiệp vụ theo `Auth`, `Practice`, `Vocabulary`, `Progress` và `Etl`. API xử lý HTTP và ánh xạ DTO. Nghiệp vụ chịu trách nhiệm kiểm quyền, chấm, trạng thái và thưởng. Hạ tầng chịu trách nhiệm truy cập PostgreSQL, phiên và lưu tệp.
- Cấu trúc đích dưới đây dùng `Infrastructure` ở cấp API cho hạ tầng dùng xuyên module. Cấu hình riêng nằm trong module. B4.1 thêm module ETL theo cấu trúc mới. Việc chuyển thư mục và namespace của các module B0–B3 thực hiện dần để giữ ổn định migrations và các lệnh Docker.

```text
DailyEnglish/
├── apps/web/                       # Giao diện học viên và Admin ETL
├── backend/
│   ├── DailyEnglish.Api/
│   │   ├── Modules/                # Auth, Catalog, Practice, Vocabulary, Progress, Etl
│   │   ├── Infrastructure/
│   │   │   └── Persistence/       # DbContext và migrations dùng chung
│   │   └── Program.cs
│   └── tests/
├── etl/                            # Python worker, fixture và Dockerfile riêng
├── contracts/etl/                  # Schema bản nháp có phiên bản
├── infrastructure/                 # Script local và kiểm thử tích hợp
└── compose.yaml
```

### Đường kết nối FE ↔ BE đề xuất

```text
Trình duyệt → Next.js /api/backend/* → ASP.NET Core /api/* → PostgreSQL
Server Next.js → ASP.NET Core /api/auth/session và các API server cần gọi
```

- Chạy Next.js tại `http://localhost:3000` và API tại `http://localhost:5000`. PostgreSQL chạy trên cụm riêng tại `127.0.0.1:55432`, với cấu hình qua `ConnectionStrings__DailyEnglish`. Next.js dùng `DAILYENGLISH_AUTH_MODE=backend`, `BACKEND_API_ORIGIN=http://localhost:5000` và `AUTH_FRONTEND_ORIGIN=http://localhost:3000`. Origin này phải khớp `Auth__FrontendOrigin` của ASP.NET Core, mặc định là `http://localhost:3000` trong Development. Đường `/api/backend/*` dùng cho lớp chuyển tiếp cùng origin. Giữ `/api/auth/*` của Next.js dành cho Auth.js.
- Khi tích hợp, cấu hình client Orval chạy qua đường `/api/backend` ở trình duyệt. Server Next.js gọi backend với phiên hiện tại qua helper server, kể cả khi kiểm tra trang riêng tư. Lớp chuyển tiếp chỉ hỗ trợ các route và phương thức đã định nghĩa, giữ HTTP status, body lỗi và `Set-Cookie` cần thiết. Kiểm thử cả cookie đăng nhập lẫn cookie bị thu hồi khi đăng xuất.
- Môi trường local có thể chạy toàn bộ stack bằng `docker compose up --build --watch` từ thư mục gốc. API áp migration, nạp dữ liệu mẫu Development và kiểm tra sẵn sàng trước khi Next.js khởi động. Database Docker lưu trên volume riêng. [README backend](./backend/README.md#chạy-bằng-docker-compose) có lệnh Docker, lệnh Windows và các URL health. Log lỗi dùng `traceId` và mã trạng thái, loại bỏ cookie, mật khẩu và nội dung đáp án cá nhân.
- FE có chế độ mock rõ ràng cho demo local và chế độ API cho tích hợp. Bật chế độ API phải đi qua lớp chọn nguồn dữ liệu thực sự. Khi dịch vụ gặp lỗi, hiển thị trạng thái lỗi hoặc đang xác minh và giữ bản nháp theo quy tắc. Các luồng thật lấy dữ liệu từ backend. Bản lưu mock `localStorage` tiếp tục phục vụ chế độ mock.

## 3. B0 và B1 · Nền tảng, tài khoản và phân quyền

### Việc cần triển khai

1. **B0:** Tạo solution, cấu hình database và migration ngân hàng đề. Cung cấp `GET /health/live` và `GET /health/ready` để kiểm tra tiến trình, kết nối và migration. Môi trường Development có OpenAPI và endpoint catalog đọc đề Part 5 đã được seed. Seed đề được chạy bằng lệnh riêng và có thể chạy lại.
2. **B1:** ASP.NET Core Identity quản lý tài khoản và băm mật khẩu. Có hai học viên và một Admin được seed để kiểm thử. Cookie `dailyenglish_session` dùng `HttpOnly`, `SameSite=Lax`, `Path=/` và `Secure` khi chạy HTTPS hoặc ngoài Development. PostgreSQL lưu bản băm của mã phiên, tài khoản và hạn phiên. Phiên thường hết hạn sau 12 giờ và dùng cookie theo phiên trình duyệt. Phiên bật **Duy trì đăng nhập** có hạn 7 ngày. Đăng xuất thu hồi phiên trên server và xóa cookie.
3. `Session` gồm `userId`, `displayName` và `role` theo OpenAPI. Tài khoản tự đăng ký được cấp quyền học viên. Backend kiểm quyền cho API quản trị, còn API Part 5 mẫu yêu cầu phiên hợp lệ. FE chuyển khách về `/login` và khôi phục `returnTo` nội bộ đã xác thực. Khi API phiên tạm lỗi, FE báo lỗi dịch vụ. Kiểm quyền sở hữu bài làm, từ vựng và tiến bộ được bàn giao cùng các API nghiệp vụ ở B2 và B3.
4. Áp dụng kiểm tra nguồn yêu cầu hoặc cơ chế chống CSRF phù hợp cho các thao tác thay đổi dữ liệu qua cookie. Chuẩn hóa mã lỗi `400`, `401`, `403`, `404` và `409` theo endpoint. Response lỗi dùng `code`, `message`, `traceId`, `fieldErrors` khi có lỗi trường dữ liệu. API cá nhân trả dữ liệu theo phiên và cấu hình `no-store` ở điểm phục vụ sang FE.

| API backend | Tình trạng hợp đồng | FE sử dụng |
| --- | --- | --- |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session` | Đã triển khai và cập nhật OpenAPI, bao gồm `remember` khi đăng nhập | Form đăng nhập, nút đăng xuất, header và bảo vệ route |
| `POST /api/auth/register` | Đã triển khai, trả `409` khi email trùng | Form đăng ký hiện tại |
| `GET /api/admin/access` | Đã triển khai, trả `401` cho khách, `403` cho học viên và `204` cho Admin | Kiểm tra quyền trên backend qua đường `/api/backend/admin/access` |

**Nghiệm thu B1:** đăng ký và đăng nhập qua UI thật, tải lại giữ phiên, đăng xuất thu hồi phiên, hai học viên có định danh riêng và Admin được xác minh bằng quyền trong PostgreSQL.

### Kết quả B0 tại local

| Kiểm tra | Kết quả |
| --- | --- |
| Backend và PostgreSQL | ASP.NET Core chạy tại `http://localhost:5000`. PostgreSQL 18 chạy ở `127.0.0.1:55432` với database `dailyenglish_dev`. |
| Migration | `InitialCatalog` đã áp dụng, không còn thay đổi mô hình chờ tạo migration. |
| Seed Part 5 | Chạy lại giữ đúng 1 đề, 1 phiên bản đã xuất bản, 5 câu, 20 lựa chọn và 5 đáp án liên kết hợp lệ. |
| HTTP | Health, OpenAPI và catalog mẫu trả `200`. Bộ lọc không phù hợp trả danh sách rỗng, giá trị không hợp lệ trả `400`. OpenAPI và catalog đọc thử chỉ bật ở Development. |

[README backend](./backend/README.md) có lệnh khởi động PostgreSQL, migration, seed và API. Từ B1, endpoint catalog đọc thử yêu cầu phiên hợp lệ.

### Kết quả B1 tại local

| Kiểm tra | Kết quả |
| --- | --- |
| PostgreSQL | Migration `AccountsAndSessions` đã áp dụng và mô hình dữ liệu khớp migration. Hai học viên và một Admin có định danh và quyền riêng. |
| Trình duyệt | Đăng ký quay lại đúng TOEIC Part 5, tải lại giữ phiên, mật khẩu sai có báo lỗi, học viên bị chuyển khỏi ETL và Admin vào được ETL. |
| API tích hợp | Đã kiểm tra email trùng, nguồn yêu cầu, tùy chọn duy trì đăng nhập và quyền Admin. API trả `401` với phiên hết hạn, phiên đã thu hồi hoặc cookie mock cũ. |
| Build local | ASP.NET Core Release build, lint, TypeScript, 7 bài kiểm thử FE và Next.js production build đều đạt. |

Khi bàn giao B1, các luồng luyện đề, từ vựng, Tiến bộ và job ETL vẫn chạy mock. B2–B5 đã nối API cho các luồng liệt kê ở mục 1. Phần quản lý mật khẩu và hồ sơ tiếp tục ở B10.

## 4. B2 · Catalog, bài làm, autosave và nộp bài Part 5

### Dữ liệu và API

- Tạo module ngân hàng đề gồm đề, phiên bản đã xuất bản, thứ tự câu, lựa chọn, đáp án đúng và giải thích. `Attempt` lưu `userId`, `testVersionId`, target số câu đúng, chế độ, thời gian server, hạn nộp nếu có, trạng thái và `revision`. Thay phiên bản đang niêm yết chỉ tác động lần tạo bài sau. Attempt đã bắt đầu luôn đọc phiên bản đã chốt.
- Đáp án đã lưu có khóa duy nhất theo `(attemptId, questionId)`. Biên nhận mutation có khóa duy nhất theo `(attemptId, clientMutationId)`. Bảng kết quả có khóa duy nhất theo `attemptId`. Bảng reward ledger có khóa chống lặp theo người dùng và sự kiện thưởng. Chỉ dữ liệu dùng để làm bài được trả trong snapshot trước khi nộp. Đáp án đúng và giải thích trả qua kết quả hoặc câu sai sau khi trạng thái đã nộp được xác nhận.
- Dùng UUID ổn định cho đề, câu và attempt. FE gửi ID lựa chọn dạng chuỗi cho Part 5. Backend kiểm tra câu thuộc đúng phiên bản và lựa chọn thuộc đúng câu. Target có giá trị từ 1 đến số câu của đề và khóa sau tạo bài. Server quyết định thời hạn mô phỏng. Quy tắc hết giờ của bản đầu là chấm các đáp án đã được server xác nhận trước hạn. Khi mở lại bài đã hết giờ, API trả trạng thái hoặc kết quả theo cùng quy tắc hoàn tất bài.

| API backend | Nội dung triển khai | FE sử dụng |
| --- | --- | --- |
| `GET /api/practice-tests?exam=toeic&part=5` | Đề đã xuất bản và trạng thái theo phiên. Bổ sung `activeAttemptId` nếu cần cho nút **Tiếp tục**. | Thư viện Part 5 và chọn đề |
| `POST /api/attempts`, `GET /api/attempts/{attemptId}` | Tạo bài và trả snapshot. Chốt `expiresAt` và thời gian server để FE đồng bộ đồng hồ. | Modal target, khởi tạo và mở lại bài |
| `POST /api/attempts/{attemptId}/answers` | Nhận `questionId`, `answer`, `clientMutationId`, `baseRevision`. Trả biên nhận hoặc xung đột theo phiên bản. | Autosave và khôi phục bản nháp |
| `POST /api/attempts/{attemptId}/submit` | Kiểm tra chủ bài, khóa bài, chấm và tạo kết quả cùng ledger trong giao dịch. Yêu cầu `Idempotency-Key`. | Hộp nộp bài và xác minh khi mất phản hồi |
| `GET /api/attempts/{attemptId}/result`, `GET /api/attempts/{attemptId}/mistakes` | Trả kết quả theo lần nộp và danh sách câu sai hoặc bỏ trống theo quy tắc đã chốt. | Màn Kết quả và Câu sai |

Các thao tác như bookmark và luyện lại chỉ một tập câu sai cần hợp đồng riêng hoặc trường trạng thái bổ sung khi bật chúng ở chế độ API. B2 ưu tiên trải nghiệm Part 5 gồm chọn đề, tiếp tục, thiết lập, autosave và nộp bài. UI đang dùng mock cho các luồng ngoài phạm vi này được theo dõi theo từng nhóm trước khi chuyển sang API.

OpenAPI B2 biểu diễn câu bỏ trống bằng `Mistake.selectedAnswer = null`, thời hạn bằng `expiresAt` và thời điểm máy chủ bằng `serverNow`. Autosave dùng các mã `answer_conflict`, `attempt_locked`, `attempt_expired` và `mutation_key_reused`. Nộp bài chỉ nhận `Idempotency-Key` và định danh bài trên URL. Kết quả được lưu một lần theo bài làm.

### Autosave và xử lý xung đột

1. Backend kiểm quyền và xử lý thay đổi trong giao dịch theo attempt. `clientMutationId` đã xử lý với cùng payload trả biên nhận đã ghi. Payload khác dùng lại cùng ID trả lỗi xung đột. Mỗi thay đổi thực sự được chấp nhận tăng `serverRevision` và ghi phiên bản của câu vừa sửa để phân biệt sửa cùng câu với sửa câu khác.
2. Với một revision cũ, thay đổi ở câu chưa bị sửa kể từ `baseRevision` có thể gộp. Cùng câu và cùng đáp án được xác nhận đồng bộ. Cùng câu và khác đáp án trả `409` với revision hiện tại và đáp án server để FE hiển thị cả hai giá trị. Trạng thái đã khóa hoặc quá hạn có mã lỗi phân biệt. FE giữ đáp án local đang tranh chấp, và tạo mutation mới sau khi người dùng chọn.
3. FE lưu hàng đợi ở IndexedDB theo tài khoản, `attemptId` và `clientMutationId`. Sau reload, tải snapshot rồi áp lại thay đổi đang chờ. Khi nhận biên nhận cũ từ một lần gửi lại, phiên bản đã biết ở FE chỉ tiến về phía trước. UI hiện **Đã lưu** khi các thay đổi đã được server xác nhận và hàng đợi rỗng. Khi còn thay đổi chưa xác nhận hoặc xung đột, FE giữ trạng thái và chặn bước nộp từ trình duyệt.

### Nộp bài và cộng thưởng

- FE lưu một `Idempotency-Key` ổn định cho lần nộp đang chờ xác nhận. Nếu mất phản hồi, FE hiện **Đang xác minh kết quả nộp bài**, đọc snapshot hoặc kết quả rồi gửi lại bằng cùng key khi cần. Khi offline, bản nháp vẫn được giữ để đối chiếu sau khi có mạng.
- Backend tuần tự hóa ghi đáp án và nộp trên cùng attempt. Việc đổi trạng thái, chấm theo phiên bản đề đã khóa, ghi kết quả, hoạt động và reward ledger được commit một lần. Lần gửi lại cùng key trả cùng kết quả. Hai tab hoặc hai key cùng nộp một attempt vẫn chỉ thấy một kết quả và một bộ giao dịch thưởng. Một request lưu đến sau khi đã nộp nhận trạng thái bài bị khóa.
- Part 5 báo số câu đúng, số câu tổng và kết quả đạt target. Bản local ghi 20 XP cho lần hoàn thành có đáp án đầu tiên trên mỗi phiên bản đề và thêm 30 XP nếu lần đó đạt target. Bài bỏ trống toàn bộ và các lượt làm lại sau khi đã nhận thưởng ghi 0 XP. B3 sẽ dùng kết quả và ledger này cho Tiến bộ.

### Kết quả B2 tại Docker local

- UI đã chạy từ đăng nhập quay lại đúng thư viện đến đặt target, mở tiếp bài, nộp, xem điểm và giải thích. Bài kiểm thử đạt 2/5 với target 2/5.
- Đã tạm ngắt API ngay khi làm bài, xác nhận nút nộp bị khóa và đóng tab. Sau khi dịch vụ hoạt động lại, mở bài thấy đáp án được khôi phục từ IndexedDB và API xác nhận đã lưu. Hai tab sửa cùng câu hiển thị cả hai đáp án và cho chọn bản máy chủ.
- Kiểm thử API kiểm tra quyền sở hữu, target ngoài phạm vi, câu của đề khác, hai lần lưu đồng thời, xung đột cùng câu, gửi lại mutation, mất phản hồi khi nộp, hết giờ và chống cộng XP trùng. Chạy lại bằng `node infrastructure/test-part-five-local.mjs --docker-expiry`.
- Migration `PracticeAttempts` đã áp trên database đang dùng và database kiểm thử trống. Khởi tạo hai lần giữ nguyên một đề, năm câu và ba tài khoản seed. Lint, TypeScript, 7 unit test và production build của Next.js đều đạt. Màn làm bài và kết quả đã thử ở viewport 390 px.

## 5. B3 · Câu sai, thư viện từ và tiến bộ

- `POST /api/vocabulary/words` nhận từ gốc, kỳ thi và câu nguồn. Backend xác minh người học có quyền với nguồn và ghi liên kết để truy lại ngữ cảnh. Một từ đã lưu được nhận lại khi gửi lại yêu cầu, với khóa duy nhất theo người dùng, kỳ thi và từ gốc đã chuẩn hóa. Có thể ghi thêm các lần xuất hiện của từ theo nguồn.
- Bổ sung `GET /api/vocabulary/words` để FE lấy nghĩa, phiên âm, ngữ cảnh, trạng thái, hạn ôn và lọc theo kỳ thi hoặc nguồn câu sai. Bổ sung API tạo phiên hoặc lấy câu kiểm tra để FE có `wordId`, `exerciseId` và lựa chọn. Chốt schema và đường dẫn cụ thể trước khi sinh lại client.
- `POST /api/vocabulary/quiz/answers` kiểm tra bài tập thuộc người dùng, chấm câu trả lời và ghi trạng thái `new`, `learning`, `remembered` hoặc `mastered` cùng thời điểm đến hạn tiếp theo. Gửi lại cùng lượt trả lời giữ kết quả và không tạo thêm điểm. Flashcard chỉ dùng dữ liệu đọc. FE cập nhật thư viện theo trạng thái trả về.
- `GET /api/progress/summary` lấy số bài, số từ, số từ thành thạo và XP. Bổ sung API lịch sử hoạt động theo trang để màn Tiến bộ hiển thị kết quả mới từ bài làm và bài kiểm tra từ. Chỉnh hồ sơ, mục tiêu, trang bị Lumi và xếp hạng tuần thuộc mốc mở rộng nếu chưa được đưa vào bàn giao B3.

**Nghiệm thu B3:** đăng nhập bằng tài khoản seed, làm và nộp Part 5, mở câu sai, lưu từ, tìm lại từ trong thư viện, lật thẻ và làm bài kiểm tra. Sau refresh, lịch sử, trạng thái ghi nhớ và XP khớp với database. Trường hợp chỉ lật thẻ giữ nguyên trạng thái ghi nhớ và XP.

### Kết quả B3 tại Docker local

- Migration `VocabularyAndProgress` tạo từ vựng cá nhân, phiên kiểm tra và lượt trả lời. Đã áp migration cho database đang chạy và database trống. Seed chạy lại giữ nguyên một đề, năm câu và ba tài khoản mẫu.
- Dữ liệu ngữ cảnh và nghĩa dùng năm từ tự soạn gắn với đề Office Operations. Từ được chuẩn hóa và lưu một lần cho mỗi tài khoản, kỳ thi và từ gốc. Câu lưu nguồn phải thuộc bài đã nộp của người học và là câu sai hoặc bỏ trống.
- Flashcard chỉ đọc dữ liệu. Trả lời sai chuyển sang **Đang học** và hẹn ôn sau 10 phút. Các lượt đúng liên tiếp hẹn ôn sau 1, 3 và 7 ngày. Sau ba lượt đúng liên tiếp, từ chuyển sang **Thành thạo**. Lần đầu trả lời đúng mỗi từ được 10 XP, kể cả khi hai phiên chấm đồng thời chỉ ghi thưởng một lần.
- Với học viên mẫu B, trình duyệt đã kiểm tra nộp bài, lưu `revised`, lật thẻ, trả lời đúng, mở chi tiết kiểm tra và tải lại Tiến bộ. Kết quả hiển thị 50 XP từ Part 5 và 10 XP từ kiểm tra từ. Thư viện giữ trạng thái **Đã nhớ**. Đã kiểm tra thư viện và Tiến bộ ở kích thước điện thoại.
- Chạy lại kiểm thử tích hợp bằng `node infrastructure/test-vocabulary-local.mjs`. Bài kiểm thử bao gồm quyền sở hữu, lưu trùng, chấm lại, gửi đồng thời, hẹn ôn, phân trang và XP. Hợp đồng FE dùng Orval theo OpenAPI 0.4.0.

## 6. B4 và B5 · ETL, IELTS và game hóa

- **B4.1.** Admin tạo job fixture và xem trạng thái hoặc lỗi. Python worker chuẩn hóa fixture rồi gửi bản nháp theo schema v1. API kiểm tra khóa nhận job và schema, lưu staging theo mã băm, giữ trạng thái job trong PostgreSQL. Job mất worker được nhận lại sau khi lease hết hạn, tối đa ba lần. Kiểm thử bằng `node infrastructure/test-etl-local.mjs` khi Docker đang chạy.
- **B4.2.** Admin duyệt, từ chối và xuất bản phiên bản đề. Kiểm thử cả đề vừa xuất bản và bài làm đang dùng phiên bản cũ.
- **B4.3.** Kết nối một nguồn được phép thu thập. Lưu bản gốc và media, giới hạn nguồn và tốc độ, rồi mở rộng theo kết quả kiểm thử.

**Kết quả B4.1 ngày 09/12/2026.** Migration `EtlStaging` đã áp trên Docker. Admin mở được bản nháp hai câu từ Office Sentences. Fixture lỗi hiện trạng thái thất bại. Các lần nhập lại dùng chung một bản nháp trong PostgreSQL. Kiểm thử `--docker-lease` xác nhận job hết hạn được nhận lại, mã xử lý cũ bị từ chối và gửi lại kết quả không tạo bản nháp mới. Danh mục đề học viên giữ nguyên sau khi nhập staging.

**Kết quả B4.2 ngày 09/12/2026.** Migration `EtlReviewAndPublication` lưu quyết định theo job và liên kết mã băm bản nháp với phiên bản đã xuất bản. Duyệt chưa làm đề xuất hiện trong thư viện. Từ chối yêu cầu lý do. Hai job xuất bản cùng nội dung nhận cùng một phiên bản. Trên Docker với database trống, thư viện chuyển từ Office Sentences 2 câu sang 3 câu. Bài đã bắt đầu giữ nguyên ID câu hỏi và được chấm 1/2. Bài tạo sau dùng 3 câu. Trên trình duyệt local, Admin duyệt và xuất bản bản sửa rồi mở được thẻ đề 3 câu trong thư viện. Kiểm thử hồi quy B2–B3 và production build frontend đều đạt.

**Kết quả B4.3 ngày 09/12/2026.** Nguồn là [English for B2 Students, Unit 1, bản 4682103](https://en.wikibooks.org/wiki/Special:PermanentLink/4682103), theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Worker chuyển năm ví dụ và hai chỗ trống của bài gốc thành bảy câu trắc nghiệm giới từ ở dạng luyện Part 5. Admin xem bản nháp, nguồn và vị trí bản gốc. Người học thấy nguồn, giấy phép và mô tả phần chuyển thể. Adapter chỉ lấy văn bản của phần giới từ. Tệp nghe của bài học nằm ngoài bộ câu này.

Worker gọi MediaWiki API theo URL và phiên bản cố định, cách tối thiểu 10 giây giữa các yêu cầu của một worker, không theo redirect và giới hạn phản hồi ở 32 KiB. S3 lưu nguyên byte theo SHA-256, PostgreSQL lưu mã băm và khóa S3 trong staging. Mã băm nội dung chuẩn hóa dành riêng cho chống trùng khi xuất bản. [Chính sách truy cập Wikimedia API](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy)

Kiểm thử Docker đã đọc lại bản gốc qua S3 và đối chiếu SHA-256. Học viên thấy đề sau khi Admin xuất bản, mở bài và được chấm 7/7. Nhập và xuất bản lại cùng nội dung trả về phiên bản 1. Trên trình duyệt local, đã thao tác nhập, duyệt, xuất bản và mở thẻ đề bảy câu có ghi nguồn. Production build frontend và các test hồi quy B2–B3 đều đạt. Quy trình chạy lại nằm trong [README backend](./backend/README.md#kiểm-thử-b43).

- B4 đã bàn giao quy trình ETL Part 5 từ job đến xuất bản. B7 mở rộng hợp đồng nhập đề, media và hai connector Study4/DOL, dựa trên quy trình đã kiểm thử.
- Phạm vi IELTS của B5 gồm Listening, Academic Reading và General Training Reading theo [kế hoạch tổng thể](./IMPLEMENTATION_PLAN.md). B5 cũng đã bàn giao luồng TOEIC theo từng Part. B6 tiếp tục các chế độ luyện và thang điểm còn thiếu.

**Kết quả TOEIC Part 6–7 ngày 09/12/2026.** Migration `ReadingPassages` gắn đoạn đọc với phiên bản đề và giới hạn câu hỏi tham chiếu đoạn đọc cùng phiên bản. Docker seed hai đề tự soạn. Part 6 có bốn câu điền từ hoặc câu vào văn bản. Part 7 có năm câu thuộc một đoạn đơn và một nhóm ba tài liệu. Hai Part dùng chung API và cơ chế đặt target, đồng hồ, autosave, tiếp tục làm, chấm điểm, xem câu sai và ghi XP của Part 5. Kết quả hiển thị theo số câu đúng và target.

Đã kiểm tra trên trình duyệt cả hai luồng từ chọn đề đến kết quả, bao gồm chuyển sang nhóm ba tài liệu và mở lại tài liệu ở trang câu sai. Test Docker xác nhận lưu đáp án sau khi tải lại, phân quyền bài làm, nộp lại cùng khóa và điểm 3/4 ở Part 6, 4/5 ở Part 7. Production build frontend và test hồi quy Part 5, Từ vựng và Tiến bộ đều đạt. [Chạy lại kiểm thử](./backend/README.md#kiểm-thử-b5--toeic-part-67)

**Kết quả TOEIC Listening Part 1–4 ngày 09/12/2026.** Migration `ListeningMedia` gắn clip và transcript với phiên bản đề. API phục vụ ảnh và MP3 cho chủ bài làm, hỗ trợ HTTP Range để phát và tua. Transcript mở sau khi bài được nộp. Part 1 có ảnh và bốn lựa chọn chỉ nghe, Part 2 có ba lựa chọn chỉ nghe, Part 3–4 mỗi đề có một clip chung cho ba câu. Bốn đề mẫu là nội dung tự soạn và dùng giọng tổng hợp. Kết quả là số câu đúng, target và XP.

Trên trình duyệt local, đã chọn đề, phát audio, trả lời, nộp và mở transcript ở cả bốn Part. Kiểm thử tự động trên PostgreSQL sạch xác nhận migration, seed chạy lần hai không tạo đề trùng, kiểm tra quyền media và chấm lần lượt 1/1, 1/1, 2/3 và 2/3. Các test hồi quy TOEIC Part 5–7, Từ vựng và Tiến bộ đều đạt. [Chạy lại kiểm thử](./backend/README.md#kiểm-thử-b5--toeic-listening-part-14)

**Kết quả IELTS Reading ngày 09/12/2026.** Migration `IeltsReading` thêm phân loại Academic/General Training, cấu hình câu điền từ và band đã chấm. Mỗi loại có một bài tự soạn 40 câu trong 60 phút và ba lựa chọn luyện theo đoạn với văn bản mẫu ngắn. API chấm bốn dạng gồm Matching Headings, True/False/Not Given, Multiple Choice một đáp án và Sentence Completion. Ô điền từ kiểm tra giới hạn từ, bỏ khoảng trắng thừa và bỏ qua khác biệt hoa thường khi chấm.

Band Reading được ước tính từ số câu đúng trên toàn bài 40 câu, theo bảng riêng cho từng loại. Bài luyện theo đoạn có điểm theo số câu đúng. Nếu điểm rơi dưới vùng bảng tham chiếu đã công bố, giao diện hiển thị dưới ngưỡng thấp nhất tương ứng. [IELTS về cách quy đổi điểm](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) · [Bảng tham chiếu IDP](https://ielts.idp.com/turkey/results/scores/reading/en-gb)

Kiểm thử tự động xác nhận 30/40 ra band 7.0 Academic và 6.0 General Training. Trên trình duyệt đã chuyển đoạn đọc, thử giới hạn số từ, tải lại đáp án, nộp bài toàn phần ở cả hai loại và nộp bài luyện Section. [Chạy lại kiểm thử](./backend/README.md#kiểm-thử-b5--ielts-reading)

**Kết quả IELTS Listening ngày 09/12/2026.** Migration `IeltsListening` phân loại kỹ năng, lưu band Listening và mở rộng các dạng câu hỏi. Đề mẫu dùng chung cho Academic và General Training, có bốn đoạn MP3 tự soạn bằng giọng tổng hợp, mỗi đoạn mười câu. Người học có thể luyện riêng từng Part hoặc làm toàn bài với đồng hồ 30 phút. Audio mẫu được rút gọn và trình phát hỗ trợ phát lại. [Định dạng IELTS Listening](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening) · [Kỹ năng dùng chung giữa hai loại IELTS](https://ielts.org/take-a-test/test-types/ielts-general-training-test)

API chấm Form Completion, Multiple Choice một đáp án, Matching và Note Completion. Audio hỗ trợ HTTP Range theo quyền sở hữu bài làm. Transcript mở sau khi nộp. Toàn bài 40 câu có band ước tính theo bảng IDP. Bài luyện từng Part hiển thị số câu đúng. [Bảng tham chiếu IDP](https://ielts.idp.com/thailand/results/scores/listening)

Trên trình duyệt đã phát cả bốn đoạn, thử bốn dạng câu hỏi, tải lại để kiểm tra đáp án, nộp và xem transcript ở kết quả 13/40, band 4.5. Kiểm thử Docker trên PostgreSQL sạch xác nhận seed lần hai không tạo đề trùng, 30/40 ra band 7.0, và phát đúng clip ở bài luyện Part 4. Production build và kiểm thử hồi quy TOEIC Part 1–7, IELTS Reading, Từ vựng và Tiến bộ đều đạt. [Chạy lại kiểm thử](./backend/README.md#kiểm-thử-b5--ielts-listening)

## 7. Đồng bộ hợp đồng và nghiệm thu FE–BE local

### Quy trình bàn giao từng mốc

1. So khớp OpenAPI xuất từ ASP.NET Core với bản đang lưu trong repo. Chốt schema mới, mã lỗi và endpoint còn thiếu theo từng mốc. Cập nhật `apps/web/openapi/dailyenglish.v1.yaml`, chạy `npm run api:generate` trong `apps/web` và kiểm tra diff client. Mã Orval được sinh từ schema.
2. Tạo adapter ở FE để ánh xạ ID đề, ID câu, ID lựa chọn, trạng thái bài làm và lỗi API sang UI. Thay nguồn dữ liệu của luồng đang bàn giao, thử cả tải thành công, đang tải, dữ liệu rỗng, hết phiên và lỗi server. Giữ bản mock để chạy demo local qua chế độ riêng.
3. Chạy kiểm thử backend với PostgreSQL thực dành cho test, áp migration trên database trống, chạy seed hai lần và chạy lại FE `npm run check` cùng production build. Dùng trình duyệt trên desktop và mobile để thử cùng URL thật đang dùng trong Next.js.

| Kịch bản bắt buộc | Kết quả đạt |
| --- | --- |
| Khách truy cập Part 5 rồi đăng nhập | Quay đúng URL có `exam=toeic&part=5` và thấy đề từ backend |
| Học viên A mở bài của B hoặc truy cập ETL | Backend trả lỗi phù hợp và dữ liệu cá nhân không xuất hiện |
| Mất mạng lúc chọn đáp án, rồi reload | Bản nháp còn trong IndexedDB, đồng bộ khi có mạng và chỉ báo **Đã lưu** sau xác nhận |
| Hai tab sửa khác câu, cùng câu cùng đáp án, cùng câu khác đáp án | Hai trường hợp đầu gộp hoặc xác nhận. Trường hợp cuối hiện lựa chọn giải quyết và giữ dữ liệu local |
| Server nhận nộp bài nhưng phản hồi bị mất | Gửi lại cùng key hoặc đọc kết quả trả về cùng lần nộp và ledger chỉ ghi thưởng một lần |
| Nộp bài và lưu đáp án chạy đồng thời | Kết quả theo đáp án được chấp nhận trước mốc khóa. Mutation đến sau bị từ chối rõ ràng |
| Lưu từ và làm bài kiểm tra hai lần bằng cùng lượt gửi | Một mục từ đã lưu, một lần ghi nhận lượt trả lời và XP không tăng lặp |
| ETL lỗi hoặc retry | Job có trạng thái và log phù hợp. Chỉ đề được duyệt và xuất bản mới hiện với học viên |

Mỗi lần bàn giao ghi phiên bản migration, lệnh chạy kiểm thử và kết quả **production build local**, **kiểm thử API thật**, **kiểm thử UI tại URL áp dụng**. Ghi riêng các luồng còn chạy mock. Part 5 là luồng hồi quy xuyên suốt. Trạng thái local, staging và production được ghi riêng. [Plan FE](./FE_SEARCH_READY_PLAN.md#011-ba-mức-bàn-giao-bắt-buộc)

## 8. Bản thử nghiệm cho giai đoạn sau · IELTS Writing

Writing và Speaking thuộc giai đoạn sau của sản phẩm. Bản thử nghiệm Writing Task 1–2 cho Academic và General Training đã có giao diện, API, migration và bốn đề mẫu. Luồng chọn đề, lưu bản nháp, nộp và xem kết quả đã được thử trên Docker local. Bản thử nghiệm mặc định ẩn khỏi giao diện học viên. [Phạm vi sản phẩm](./PROJECT_IDEA.md#17-hướng-phát-triển-sau-phiên-bản-đầu)

Band của bản thử nghiệm là ước tính từng task dựa trên số từ, đoạn văn và tín hiệu bám đề. Việc chấm chất lượng lập luận, diễn đạt và ngữ pháp cần hệ thống chấm riêng ở giai đoạn sau. [Hướng dẫn mở bản thử nghiệm](./backend/README.md#bản-thử-nghiệm-giai-đoạn-sau--ielts-writing)

## 9. Lộ trình hoàn thiện phiên bản đầu

Triển khai trên Docker local bằng seed và fixture trước. Checkbox đánh dấu các phần đã bàn giao. Có thể chuẩn bị hợp đồng ETL và kiểm tra nguồn trong khi làm B6. Phần tài khoản của B10 cũng có thể làm độc lập. ETL thật, nội dung thật và bản phát hành được xác nhận ở các mốc tương ứng.

| Mốc | Phần cần bàn giao | Phụ thuộc |
| --- | --- | --- |
| [B6](#b6--hoàn-thiện-luyện-đề) | TOEIC theo kỹ năng, mini/full test, quy đổi điểm, mini test IELTS, luyện câu sai và lọc đề | Luồng từng Part và IELTS đã có ở B5 |
| [B7](#b7--ngân-hàng-đề-và-etl-study4dol) | Ngân hàng nhiều định dạng và ETL Study4/DOL, kèm media, staging và xuất bản | Hợp đồng đề và nhóm câu của B6. Cần mẫu dữ liệu mà dự án được phép dùng từ từng nguồn |
| [B8](#b8--từ-vựng-toeic-và-ielts) | Thư viện, nguồn từ, kiểm tra và ôn tập TOEIC/IELTS | B3 và định danh câu hỏi, passage, transcript đã chốt ở B6–B7 |
| [B9](#b9--xp-và-chống-cày-điểm) | Ledger, chính sách thưởng, chống cày điểm và dữ liệu thành tích | Kết quả chuẩn hóa của B6 và sự kiện học từ của B8 |
| [B10](#b10--tài-khoản-hồ-sơ-và-trang-chủ) | Quản lý mật khẩu, chỉnh hồ sơ, mục tiêu và trang chủ cá nhân | B1 cho tài khoản. B9 cho số liệu XP, B11–B12 cho các thẻ Lumi và xếp hạng |
| [B11](#b11--lumi-và-vật-phẩm) | Một thú cưng, năm giai đoạn và khoảng 10 vật phẩm | Ledger và thành tích của B9 |
| [B12](#b12--bảng-xếp-hạng) | Các bảng theo tuần và XP suốt đời | Điểm có thể so sánh ở B6, quy tắc thành tích và XP ở B9 |
| [B13](#b13--nghiệm-thu-và-phát-hành) | Kiểm thử toàn hệ thống, tự động kiểm tra trên GitHub, sao lưu và vận hành | B6–B12 cho nghiệm thu toàn bộ. Xác nhận staging và production khi triển khai |

### B6 · Hoàn thiện luyện đề

- [x] **B6.1 — Đề và chế độ luyện.** API phục vụ TOEIC Listening 100 câu, Reading 100 câu, Full Test 200 câu, mini test 10/25/50 câu, IELTS mini test và luyện theo dạng câu. Migration `PracticeSelections` lưu kiểu luyện, tập câu có thứ tự và giữ phiên bản đề khi bắt đầu. Mini test giữ nguyên nhóm câu dùng chung passage hoặc audio. Catalog trả số câu có thể chọn nếu phạm vi hiện tại thiếu nhóm phù hợp. [Kiểm thử B6.1](./backend/README.md#kiểm-thử-b61--chế-độ-luyện-và-đề-mẫu)
- [x] **B6.2 — Chấm và target.** Đề TOEIC 200 câu đặt mục tiêu theo tổng điểm 10–990. Bài TOEIC 100 câu đặt theo điểm kỹ năng 5–495. IELTS 40 câu đặt band theo từng kỹ năng và loại Reading. Part, Section, Passage và mini test dùng số câu đúng. Migration `PracticeScaledScores` lưu target và phiên bản bảng đã chốt, số câu đúng theo kỹ năng, kết quả quy đổi và trạng thái đạt mục tiêu. Bài cũ tiếp tục dùng target và kết quả đã lưu. [Kiểm thử B6.2](./backend/README.md#kiểm-thử-b62--target-và-quy-đổi-điểm)
- [x] **B6.3 — Thư viện và luyện lại câu sai.** API catalog tìm theo tên trong phạm vi luyện đang chọn, lọc bộ đề, trạng thái và đề đã lưu, sắp xếp theo thời điểm xuất bản, tên hoặc thời điểm lưu. Migration `PracticeCatalogAndMistakeRetries` lưu bookmark theo tài khoản và liên kết lượt luyện lại với bài gốc. Sau khi nộp, người học xem đáp án và giải thích cho mọi câu hoặc chỉ xem câu sai và bỏ trống. Lượt luyện lại có target và thời gian riêng, dùng đúng phiên bản, đoạn đọc và audio của bài gốc, và có kết quả riêng trên Tiến bộ. Lượt luyện lại ghi 0 XP ở mốc này. Quy tắc thưởng sửa sai nằm ở B9. [Kiểm thử B6.3](./backend/README.md#kiểm-thử-b63--thư-viện-và-luyện-lại-câu-sai)

**Kết quả B6.1 tại Docker local.** Trình duyệt đã tạo và mở lại Full Test 200 câu, chuyển từ Part Listening sang Part Reading, mở TOEIC Listening 100 câu và mini test 50 câu, cùng mini test IELTS Reading/Listening và bài lọc Matching Headings. Kiểm thử PostgreSQL sạch xác nhận đủ cả hai bài TOEIC 100 câu và các cỡ 10/25/50, media theo đúng phạm vi, lưu đáp án và tiếp tục cùng tập câu. Chạy lại seed giữ một đề mẫu 200 câu.

**Kết quả B6.2 tại Docker local.** Trình duyệt đã đặt target tổng điểm cho TOEIC Full Test, tải lại bài, nộp và xác nhận điểm từng kỹ năng, tổng điểm và trạng thái đạt mục tiêu. IELTS Academic Reading đã đi trọn luồng từ đặt Band 6.5 đến kết quả dưới ngưỡng quy đổi. Kiểm thử API trên PostgreSQL sạch kiểm tra cả hai bài TOEIC 100 câu, ba bảng IELTS, mốc thấp/cao, target sai bước, khóa target, nộp lặp và đọc lại kết quả. Kiểm thử hồi quy B6.1, Part 5, IELTS Reading/Listening, Từ vựng và production build frontend đều đạt.

**Kết quả B6.3 tại Docker local.** Trên trình duyệt đã tìm và lọc đề Part 5, lưu và tải lại, nộp bài, mở đáp án của cả năm câu, rồi bắt đầu và mở tiếp lượt luyện riêng bốn câu bỏ trống. Nộp lượt luyện lại ghi kết quả riêng và bài gốc vẫn hiển thị 1/5. Kiểm thử API trên database hiện có và database sạch kiểm tra lọc bộ đề ETL, quyền sở hữu, hai yêu cầu tạo lại đồng thời, đáp án khóa trước khi nộp, passage/audio và lịch sử. Production build và các kiểm thử hồi quy B6.1, B6.2, Part 5, IELTS Listening và Từ vựng/Tiến bộ đều đạt.

**Nghiệm thu.** Trên Docker chọn và nộp được TOEIC 100/100/200 câu và mini test 10/25/50 câu, IELTS mini test và đề theo dạng câu. Kiểm tra đáp án thuộc đúng tập câu đã khóa, kết quả theo bảng tham chiếu ở các điểm biên, bài cũ đọc được sau migration, tiếp tục sau reload, và luyện lại câu sai giữ nguyên điểm bài nguồn. Thử desktop và điện thoại, gồm chuyển giữa Listening và Reading trong Full Test.

### B7 · Ngân hàng đề và ETL Study4/DOL

Study4 là nguồn TOEIC Reading và Listening. DOL Tự Học là nguồn IELTS Reading và Listening. Mỗi job nhập mới kiểm tra kỳ thi của từng đề trong gói trước khi đưa vào staging.

Mẫu ưu tiên tiếp theo là [ETS 2024 · TOEIC Test 1 trên Study4](https://study4.com/tests/4692/2024-practice-set-toeic-test-1/) và [IELTS Reading Test 1 toàn bài trên DOL](https://tuhoc.dolenglish.vn/luyen-thi-ielts/ielts-online-test-mt-ielts-16-test-1-reading-questions-answer-key-de-bai-dap-an-giai-thich-chi-tiet-free-pdf-download).

- [x] **B7.1 — Mở rộng hợp đồng staging.** Thêm [schema v2](./contracts/etl/draft.v2.schema.json) cho đề đơn và collection TOEIC/IELTS Reading và Listening, gồm Part/Section/Passage, dạng câu, đáp án, giải thích và tham chiếu media. Python worker lưu ZIP gốc, MP3 và PNG theo SHA-256 trên S3. Migration `EtlStagingV2` giữ job v1, lưu URL, định danh nguồn, thời điểm nhập, checksum, phiên bản parser và khóa liên kết từ từng đề staging đến phiên bản xuất bản. Admin có thể tạo job phân tích lại từ ZIP trên S3. Liên kết phiên bản xuất bản v2 được điền ở B7.3. [Kiểm thử B7.1](./backend/README.md#kiểm-thử-b71--hợp-đồng-staging-v2)
- [x] **B7.2 — Hai connector Python.**
  - [x] Viết bộ chuyển đổi Study4 và DOL Tự Học từ hai định dạng trung gian do dự án định nghĩa sang staging v2. Định danh gói và đề dùng ID ổn định của nguồn, với namespace riêng cho fixture. Admin xem lỗi và có thể tạo lần thử lại. [Kiểm thử B7.2](./backend/README.md#kiểm-thử-b72--connector-study4-và-dol-tự-học)
  - [x] Thử nhập trực tiếp một passage IELTS Reading của DOL qua URL trên Docker local. Worker lưu dữ liệu JSON gốc nhúng trong trang vào snapshot S3 và đưa 14 câu vào staging. Đã chạy lại từ snapshot và đối chiếu hash.
  - [x] Nhập trực tiếp đề DOL IELTS Reading toàn bài với 3 passage và 40 câu. Admin dán URL, duyệt và xuất bản. Học viên tìm đề, mở bài và chuyển câu giữa cả ba passage trên Docker local. Migration `ExpandPracticeHeadingChoices` hỗ trợ danh sách tiêu đề dài hơn.
  - [x] Nhập trực tiếp đề DOL IELTS Listening toàn bài với bốn section, 40 câu, bốn transcript và bốn tệp MP3. Admin dán URL, duyệt và xuất bản. Học viên mở bài, phát audio từng section và xem transcript sau khi nộp trên Docker local.
  - [x] Thêm **Crawl đề mới** cho các bộ TOEIC Study4 hỗ trợ. Bộ thu thập dùng phiên Chrome trên laptop để tự tìm link theo bộ và lấy từng đề mới. Docker xử lý, lưu snapshot/media và đưa đề vào staging để Admin duyệt. [Cách chạy bộ thu thập Study4](./etl/imports/README.md#crawl-bộ-đề-toeic-study4)
  - [x] Nghiệm thu dữ liệu thật của TOEIC LR Collection 1. Một lượt chạy từ Admin đưa đủ 10 đề vào staging. Lượt chạy lại tìm 10 đề và tạo 0 job đề mới. Trên stack Docker riêng, đã duyệt và xuất bản Test 1 và Test 8, lấy ảnh/audio từ S3, nộp bài và đối chiếu điểm. Test 1 có 200 câu, 65 tệp media và ảnh WebP được nguồn trả qua URL đuôi JPG.
  - [x] Bổ sung MP3 Listening toàn phần từ màn Full Test của Study4. Thu thập lại 10 đề TOEIC LR Collection 1, đối chiếu câu hỏi và checksum các clip, ảnh với bản cũ, rồi xuất bản cả 10 lên phiên bản 2 trên Docker local. Kiểm tra Test 1 phát một file xuyên suốt khi chuyển Part, Part/Mini test/theo kỹ năng dùng clip ngắn và bài Test 2 đang làm vẫn dùng phiên bản 1. Lượt bổ sung lặp lại tạo 0 job. [Hợp đồng và cách nhập](./etl/imports/README.md#crawl-bộ-đề-toeic-study4).
  - [x] Mở rộng nhập cả thư viện TOEIC Study4 đã đối chiếu trên Docker local. Đã xuất bản 64 đề gồm 40 đề Collection 1–4, 10 Sample TOEIC và 14 Sample TOEIC cấu trúc cũ. Mỗi đề có đủ 200 câu theo cấu trúc nguồn và MP3 Listening toàn phần. Đã xác minh 3.540 clip dùng theo câu hoặc nhóm câu. Có 1.431 clip không có transcript trong dữ liệu nhập. Bộ từ của 64 đề có 25 mục Listening và 25 mục Reading mỗi đề, tổng cộng 128 bộ đã được xác minh bằng API học viên.
  - [x] Nhập bộ IELTS Reading/Listening qua URL trang bộ DOL. Python worker tìm các đề toàn bài trên trang, tạo một job staging cho mỗi đề và lưu snapshot cùng media. Đã nhập từ màn hình Admin, duyệt và xuất bản đủ 8 đề của IELTS CAM Inspired 18 trên Docker local, gồm 4 Reading và 4 Listening, mỗi đề 40 câu. Trình duyệt học viên mở được passage và phát audio. Kịch bản lưu 30 đáp án đúng mỗi kỹ năng, nộp qua API và nhận band ước tính 7.0 cho cả hai. Listening trả về audio của cả bốn section và đủ bốn transcript sau khi nộp. Bổ sung các dạng điền cụm từ, ghép đoạn và gắn nhãn bản đồ bằng chữ cái. [Hướng dẫn nhập](./etl/imports/README.md#nhập-cả-bộ-ielts-của-dol-bằng-url) · [Kịch bản kiểm thử](./infrastructure/test-dol-collection-local.mjs).
  - [x] Giữ luồng nhập [gói tệp local đã cấp quyền](./etl/imports/README.md#nhập-gói-tệp) cho cả hai nguồn.
- [x] **B7.3 — Duyệt và xuất bản.** Admin xem trước passage, ảnh, audio và transcript, xem lỗi nhập theo vị trí câu, duyệt, từ chối có lý do và xuất bản. API định danh từng đề theo nguồn và mã đề, kiểm tra checksum media và xuất bản collection trong một giao dịch. Đề có nội dung trùng dùng lại phiên bản đã có. Đề thay đổi có phiên bản mới. Migration `EtlV2Publication` lưu tiêu đề, checksum nội dung và tham chiếu media theo phiên bản. Bài đang làm tiếp tục dùng phiên bản đã chốt. Liên kết từ staging tới phiên bản và dữ liệu passage/transcript đã sẵn sàng cho B8. [Kiểm thử B7.3](./backend/README.md#kiểm-thử-b73--duyệt-và-xuất-bản-đề)

**Kết quả B7.1 tại Docker local.** Fixture đề đơn TOEIC Part 6 và collection sáu đề phủ TOEIC/IELTS Reading và Listening. Kiểm thử xác nhận ZIP lưu đúng manifest gốc, hai MP3 và một PNG khớp từng byte và SHA-256. Nhập lại và phân tích lại tạo job riêng, dùng cùng snapshot, media và bản nháp. Worker phân tích được khi thư mục fixture không tồn tại. Trên trình duyệt, Admin đã nhập collection, xem transcript và thông tin media, rồi chạy lại từ snapshot và mở liên kết về job gốc. Hồi quy duyệt, từ chối, xuất bản v1 và giữ phiên bản của bài đang làm đạt trên PostgreSQL sạch.

**Kết quả B7.2 tại Docker local.** Bốn fixture tự soạn nhập thành công. Study4 gồm đề đơn TOEIC Part 6 và collection ba đề Reading/Listening có audio và ảnh Part 1. DOL gồm đề đơn IELTS Academic Reading và collection ba đề Academic Reading, General Training Reading và Listening. Kiểm thử xác nhận bản gốc, media, nhập lại, phân tích từ S3, phân quyền và cô lập staging. Trên PostgreSQL sạch, đã kiểm tra thiếu manifest, thiếu media, URL sai nguồn và thử lại thành công sau khi bổ sung gói local tổng hợp. Lượt nhập dữ liệu thật đã xác minh bộ Study4 và hai luồng URL đề đơn DOL nêu trên.

**Kết quả B7.3 tại Docker local.** Trên trình duyệt, Admin đã mở ảnh và phát audio của fixture Study4, duyệt, xuất bản, mở đề từ thư viện và từ chối bản nháp DOL có lý do. Kiểm thử API trên PostgreSQL sạch xác nhận xuất bản Study4/DOL, duyệt không làm đề hiện sớm trong thư viện, media staging yêu cầu quyền Admin, và hai yêu cầu xuất bản đồng thời dùng chung phiên bản. Sau khi xuất bản bản sửa Listening với audio, ảnh và đáp án khác, lượt đang làm chấm theo đáp án cũ, còn lượt mới dùng đúng câu và media mới. Kiểm thử hồi quy ETL v1, staging v2, TOEIC Listening và B6.1 đạt.

**Nghiệm thu.** Từ cả Study4 và DOL, lấy được dữ liệu thật được phép dùng, chuẩn hóa vào staging, phát được media có trong đề, duyệt/xuất bản và làm được bài từ thư viện. Chạy lại cùng snapshot giữ nguyên phiên bản. Sửa dữ liệu rồi xuất bản tạo phiên bản mới. Bài làm cũ vẫn phát đúng media và nhận cùng kết quả. Nếu một nguồn chưa có mẫu hoặc quyền truy cập phù hợp, ghi riêng phần fixture đã đạt và để mở nghiệm thu nguồn đó.

### B8 · Từ vựng TOEIC và IELTS

- [x] **B8.1 — Từ và ngữ cảnh.**
  - [x] Tách mục từ chuẩn hóa, lần xuất hiện và trạng thái học cá nhân. Trích từ từ câu hỏi, passage và transcript của phiên bản đã xuất bản. Lưu câu gốc, tần suất trong ngữ cảnh, nghĩa tiếng Việt, định nghĩa tiếng Anh, phiên âm, loại từ, ví dụ và trường URL phát âm khi có dữ liệu. Bộ trích dùng danh mục từ và biến thể được biên soạn trong dự án.
  - [x] Sau khi nộp bài, học viên có thể xem **Từ vựng trong bài**, lọc theo nguồn và lưu vào thư viện cá nhân TOEIC/IELTS. Mở lại từ thư viện dẫn tới bài và câu liên quan. Migration `VocabularySources` liên kết các từ B3 với mục từ chuẩn hóa, giữ dữ liệu ôn. Khi xuất bản lại cùng nội dung hoặc chạy lại lập chỉ mục, nguồn và lịch ôn đã lưu được giữ. [Kiểm thử B8.1](./backend/README.md#kiểm-thử-b81--từ-vựng-theo-ngữ-cảnh)
  - [x] Admin tạo và chỉnh bản nháp trong khu ETL, chọn ngữ cảnh đã trích từ đề xuất bản theo đúng kỳ thi rồi xuất bản bộ từ. Migration `VocabularySets` lưu thứ tự và liên kết ngữ cảnh nguồn. Học viên đã đăng nhập mở được bộ TOEIC/IELTS đã xuất bản từ thư viện. [Kiểm thử bộ từ B8.1](./backend/README.md#kiểm-thử-b81--bộ-từ-do-admin-xuất-bản)
- [x] **B8.2 — Thư viện và luyện từ.** TOEIC và IELTS dùng API thật cho thư viện cá nhân, flashcard và năm dạng kiểm tra gồm chọn nghĩa, chọn từ theo nghĩa, điền từ vào câu, nghe chọn từ và viết lại từ. Bộ lọc nguồn, từ trong câu sai của đề thi, từ từng kiểm tra sai, đến hạn và trạng thái ghi nhớ áp dụng cho cả danh sách và nhóm từ mang vào phiên luyện. Lật flashcard chỉ đổi mặt. Audio mẫu được cung cấp qua API có kiểm tra quyền truy cập. [Kiểm thử B8.2](./backend/README.md#kiểm-thử-b82--thư-viện-và-luyện-từ)

**Kết quả trích từ B8.1 tại Docker local.** Cơ sở dữ liệu đang dùng đã lập chỉ mục 152 ngữ cảnh từ đề có sẵn và liên kết 12 từ B3 đã lưu với mục từ chuẩn hóa. Kiểm thử trên PostgreSQL sạch xác nhận từ từ câu hỏi TOEIC, đoạn đọc IELTS và transcript TOEIC/IELTS, gồm hai biến thể của `seed` trong cùng câu. Hai tài khoản có thư viện riêng. Sau khi nhập lại collection và xuất bản bản sửa, nguồn cũ, mục từ đã lưu và lịch ôn giữ nguyên. Trình duyệt đã lưu `seed` rồi dùng thư viện IELTS để mở đúng câu nguồn.

**Kết quả bộ từ B8.1 tại Docker local.** Kiểm thử trên PostgreSQL sạch xác nhận Admin tìm từ đã trích, lưu và chỉnh bản nháp, xuất bản TOEIC và IELTS, cùng khả năng mở trực tiếp bằng tài khoản học viên sau xuất bản. Bản nháp chỉ Admin đọc được. Hai yêu cầu xuất bản đồng thời trả về cùng bộ. Bộ đã xuất bản vẫn hiển thị câu và phiên bản nguồn đã chọn sau khi đề gốc có bản sửa. Trên trình duyệt đã tạo và xuất bản bộ TOEIC bằng tài khoản Admin rồi mở bộ TOEIC và IELTS bằng tài khoản học viên. Hồi quy thư viện cá nhân và chấm từ B3 đạt.

**Kết quả B8.2 tại Docker local.** Kiểm thử API cả năm dạng ở hai kỳ thi, quyền đọc thư viện và audio, nộp lại cùng lượt, lọc từ đến hạn, bốn trạng thái ghi nhớ, các mốc ôn 10 phút, 1 ngày, 3 ngày và 7 ngày, cùng kết quả trong Tiến bộ. Trên trình duyệt đã lọc theo transcript, lật thẻ, làm bài viết lại IELTS và bài nghe TOEIC, rồi mở lại kết quả. Migration `VocabularyStudyModes` giữ lịch ôn, trạng thái và XP. Đối chiếu trên cơ sở dữ liệu hiện có xác nhận khôi phục đủ 41 lượt đã chấm gồm 31 đúng và 10 sai cho 12 từ đã lưu.

**Nghiệm thu.** Lưu một từ từ câu TOEIC, passage IELTS và transcript Listening, mở đúng ngữ cảnh sau reload và kiểm tra quyền giữa hai tài khoản. Thử từng kiểu kiểm tra, bốn trạng thái, từ sai, từ đến hạn và nộp lại cùng lượt. Kiểm tra dữ liệu từ B3 vẫn đọc được sau migration. Xác nhận lật flashcard không đổi trạng thái học hoặc XP.

### B9 · XP và chống cày điểm

- [x] Migration `XpLedger` chuyển XP cũ vào `xp_ledger`, có loại sự kiện, khóa nghiệp vụ, phiên bản quy tắc, thời điểm và số XP. Backend chấm và ghi thưởng trong cùng giao dịch. Các lượt chấm của một tài khoản được tuần tự hóa và mỗi sự kiện có khóa duy nhất.
- [x] Áp dụng chính sách `b9-v1` cho hoàn thành, đạt/vượt target, kỷ lục, sửa câu sai, từ mới, ôn đến hạn, nhớ sau 3 hoặc 7 ngày, hoàn thành phiên học và các mốc thành thạo. Quy tắc chốt tỷ lệ làm tối thiểu, ngưỡng thời gian, giới hạn điểm khi làm lại, kỷ lục theo thang điểm và thưởng theo ngày UTC. [Chính sách và kiểm thử B9](./backend/README.md#kiểm-thử-b9--xp-và-chống-cộng-trùng)
- [x] Kết quả bài luyện và phiên kiểm tra từ hiển thị các khoản đã ghi. Tiến bộ lấy tổng XP và lịch sử từ sổ XP, đồng thời trả số bài đạt target, kỷ lục và từ thành thạo cho B10–B12.

**Nghiệm thu.** Kiểm thử bảng trường hợp gồm bỏ bài, bỏ trống hoặc làm dưới ngưỡng, đạt/vượt target, target thấp, làm lại có/không cải thiện, trả lời nhanh bất thường, mở flashcard, học từ và ôn đến hạn. Gửi đồng thời từ hai tab hoặc gửi lại khi mất phản hồi chỉ ghi thưởng tương ứng một lần. Tổng XP hiển thị khớp ledger, gồm cả dữ liệu đã ghi ở mốc trước.

**Kết quả B9 tại Docker local.** Kịch bản tích hợp đối chiếu API Tiến bộ với PostgreSQL, nhận 142 XP trong luồng mẫu và xác nhận cải thiện IELTS theo band. Trình duyệt gửi cùng một đáp án từ hai tab. Tiến bộ hiển thị 35 XP gồm 25 XP luyện đề và 10 XP học từ, kể cả sau khi tải lại. Migration trên cơ sở dữ liệu hiện có giữ đủ 110 giao dịch với 4.640 XP cho 55 tài khoản. Đã đối chiếu số dư của từng tài khoản trước và sau migration.

### B10 · Tài khoản, hồ sơ và trang chủ

- [x] **B10.1 — Mật khẩu.** Đã nối API với `/forgot-password`, `/reset-password` và `/app/account/password`. Phản hồi yêu cầu đặt lại giống nhau cho mọi địa chỉ hợp lệ. Liên kết hết hạn sau 30 phút, dùng một lần và PostgreSQL chỉ giữ bản băm của mã đặt lại. Đổi mật khẩu yêu cầu mật khẩu hiện tại. Khi đổi hoặc đặt lại thành công, backend thu hồi mọi phiên của tài khoản. [Kiểm thử với Mailpit](./backend/README.md#kiểm-thử-b101--quên-đặt-lại-và-đổi-mật-khẩu)
- [x] **B10.2 — Hồ sơ và Tiến bộ.** Đã nối form đổi tên hiển thị và mục tiêu TOEIC/IELTS có hạn với API. Lỗi dữ liệu hiển thị tại từng trường. Chỉ chủ tài khoản có quyền đọc và sửa. Trang Tiến bộ hiển thị số bài đã nộp, số từ, điểm tốt nhất, chuỗi ngày học, lịch sử và XP từ dữ liệu người dùng. [Kiểm thử hồ sơ và Tiến bộ](./backend/README.md#kiểm-thử-b102--hồ-sơ-mục-tiêu-và-tiến-bộ)
- [x] **B10.3 — Trang chủ.** Giữ nội dung giới thiệu công khai. Phiên đăng nhập có dữ liệu tiến bộ, mục tiêu có hạn, kỷ lục, từ đến hạn và tối đa năm bài đang làm mới nhất từ API. Tài khoản mới có trạng thái trống. Lumi và thứ hạng XP tuần đã nối ở B11–B12. [Kiểm thử trang chủ](./backend/README.md#kiểm-thử-b103--trang-chủ-và-bài-đang-làm)

**Nghiệm thu.** Xác nhận quy trình đổi và đặt lại mật khẩu, token hết hạn hoặc đã dùng, và phiên bị thu hồi. Dùng hai tài khoản có lịch sử khác nhau để kiểm tra Tiến bộ và trang chủ. Mục tiêu và hồ sơ vẫn đúng sau reload và đăng nhập lại. Trang chủ công khai chỉ hiện nội dung chung khi chưa đăng nhập.

**Kết quả B10.1 tại Docker local.** Mailpit nhận email đặt lại cho tài khoản thử nghiệm. Đã kiểm tra phản hồi email chưa đăng ký, gửi lại liên kết, mã hết hạn, hai lần gửi đồng thời, đổi mật khẩu và đăng nhập lại. Phiên cũ của tài khoản thử nghiệm bị thu hồi và phiên của tài khoản khác vẫn hợp lệ. Trên trình duyệt đã gửi yêu cầu từ trang đăng nhập, mở liên kết trong Mailpit và mở form đổi mật khẩu từ Tiến bộ.

**Kết quả B10.2 tại Docker local.** Migration `20261209122337_LearnerGoals` lưu mục tiêu riêng cho từng kỳ thi trong PostgreSQL. API và production build đạt. Kiểm thử với hai tài khoản xác nhận dữ liệu riêng biệt, lưu đồng thời hai mục tiêu, thống kê theo giờ Việt Nam và cách xác định điểm đạt trước hạn. Trên `/app/progress`, tên mới, hai mục tiêu có hạn và kết quả IELTS Reading vẫn hiển thị đúng sau khi tải lại, đăng xuất và đăng nhập lại.

**Kết quả B10.3 tại Docker local.** Production build và kiểm thử API đạt. HTML của khách chỉ có nội dung công khai. Trên Chromium đã kiểm tra tài khoản mới, tài khoản đã học, đăng xuất, tải lại, mở đúng bài Reading và Listening, cùng nút tiếp tục ở chiều rộng 390 px. Đáp án đã lưu được khôi phục. Bài đã nộp, bài hết giờ và bài của tài khoản khác đều không xuất hiện trong danh sách. B10.3 dùng các bảng hiện có.

### B11 · Lumi và vật phẩm

- [x] Backend quản lý một Lumi cho mỗi người học với năm giai đoạn từ Trứng đến Huyền thoại và 10 vật phẩm. Các mốc dựa trên tổng XP, từ thành thạo, bài đạt mục tiêu có thưởng XP và kỷ lục cá nhân. Lưu giai đoạn, quyền sở hữu và một vật phẩm đang trang bị theo tài khoản.
- [x] Nối màn Lumi, trang chủ và hồ sơ với API thật. Cập nhật khi phát sinh XP hoặc từ đạt mức thành thạo. Giữ giai đoạn và quyền sở hữu đã ghi nếu điểm thành thạo giảm hoặc sự kiện gửi lại. [Quy tắc và kiểm thử Lumi](./backend/README.md#kiểm-thử-b11--lumi-và-vật-phẩm)

**Nghiệm thu.** Dùng tài khoản có dữ liệu ở các ngưỡng để đối chiếu đủ năm giai đoạn, mở/đổi vật phẩm và kiểm tra tài khoản khác không dùng được vật phẩm chưa mở. Tải lại và đăng nhập lại giữ trạng thái đúng.

**Kết quả B11 tại Docker local.** Migration `20261209135459_LearnerLumi` đã áp dụng. Kiểm thử API xác nhận đủ năm giai đoạn, 10 lượt mở khóa riêng biệt, chống lặp khi nộp lại và quyền trang bị giữa hai tài khoản. Trên Chromium đã trang bị, tải lại, đăng xuất và đăng nhập lại, đối chiếu cùng vật phẩm trên trang chủ, Lumi và Tiến bộ. Production build đạt.

### B12 · Bảng xếp hạng

- [x] Xếp hạng theo tuần cho XP, TOEIC, IELTS, bài đạt mục tiêu, từ thành thạo và mức cải thiện. Tuần bắt đầu lúc 00:00 thứ Hai theo giờ Việt Nam. Điểm bằng nhau nhận cùng hạng. TOEIC tách toàn bài, Listening và Reading. IELTS tách Academic Reading, General Training Reading và Listening. Mức cải thiện so điểm tốt nhất của hai tuần liền kề trên cùng thang. Bảng XP có thêm kỳ mọi thời điểm, dùng cùng sổ XP với Tiến bộ và Lumi.
- [x] Nối bộ lọc, phân trang, vị trí của người đăng nhập và thứ hạng XP tuần trên trang chủ. API yêu cầu đăng nhập và mỗi dòng chỉ trả tên hiển thị, hạng, điểm và dấu nhận biết dòng của người xem. [Quy tắc và kiểm thử bảng xếp hạng](./backend/README.md#kiểm-thử-b12--bảng-xếp-hạng)

**Nghiệm thu.** Dùng dữ liệu qua mốc đổi tuần để kiểm tra kỳ hiện tại, kỳ trước và tổng XP suốt đời. Đối chiếu hòa điểm, tài khoản mới, cá nhân không nằm trong trang đầu và đề chưa có điểm quy đổi.

**Kết quả B12 tại Docker local.** Migration `20261209140748_LeaderboardIndexes` bổ sung chỉ mục cho các truy vấn xếp hạng. Kiểm thử xác nhận thứ tự 1, 1, 3, dữ liệu trước và đúng 00:00 thứ Hai thuộc hai kỳ khác nhau, bài chưa có điểm quy đổi và bài không đủ điều kiện không vào bảng điểm. Trên Chromium đã kiểm tra chuyển kỳ, đổi phạm vi điểm, đến trang của người xem, tải lại và bố cục ở 390 px. Production build đạt.

### B13 · Nghiệm thu và phát hành

- [x] Thêm workflow GitHub Actions cho lint, typecheck, FE/BE build, test và các nhóm kiểm thử tích hợp Docker. Đã chạy local trên database sạch và dữ liệu từ bản B3, đồng thời kiểm tra API, UI trong Chromium, quyền, audio, transcript, ảnh và khôi phục bản nháp sau khi mất mạng.
- [x] Chạy xuyên suốt từ Admin nhập và xuất bản fixture Study4/DOL đến lúc học viên luyện TOEIC/IELTS, xem điểm, luyện lại câu sai, lưu và ôn từ, nhận XP, trang bị Lumi và xem thứ hạng. Ma trận kết quả bám theo [điều kiện hoàn thành giai đoạn đầu](./IMPLEMENTATION_PLAN.md#11-điều-kiện-hoàn-thành-dự-án-giai-đoạn-đầu).
- [x] Chuẩn bị cấu hình staging/production, quy trình chạy migration, sao lưu PostgreSQL và S3, khôi phục sang môi trường thử riêng, health check, theo dõi lỗi và hướng dẫn xử lý job hoặc quay về bản trước. Đã kiểm tra bản web production chạy ở chế độ staging trên Docker local, gồm quyền truy cập và `noindex`. [Hướng dẫn vận hành B13](./backend/B13_RELEASE_RUNBOOK.md)
- [ ] Khi đến đợt phát hành, xác nhận staging trước rồi kiểm tra lại trên production. Ghi kết quả chạy local và kết quả vận hành production ở hai mục riêng.

**Kết quả local ngày 09/12/2026.** Cả sáu nhóm kiểm thử Docker đạt. Bản dữ liệu B3 nâng cấp từ 4 lên 24 migration và giữ kết quả bài làm, từ đã lưu cùng 50 XP. Bài thử phục hồi đối chiếu số bản ghi PostgreSQL, khôi phục đủ 14 object S3, kiểm tra nội dung và MIME của 3 media qua HTTP và nhập lại thành công từ snapshot đã phục hồi.

**Nghiệm thu khi phát hành.** Theo dõi lượt chạy GitHub Actions đầu tiên sau khi đưa workflow lên GitHub. Kiểm tra staging và production với nguồn dữ liệu đã được cấp quyền, cấu hình gửi email, cảnh báo cho từng dịch vụ, health, luồng người học và SEO trên domain chính thức theo [plan FE](./FE_SEARCH_READY_PLAN.md).
