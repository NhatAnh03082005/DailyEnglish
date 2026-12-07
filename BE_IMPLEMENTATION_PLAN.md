# DailyEnglish – Kế hoạch Backend và tích hợp Frontend

> **Ngày lập:** 07/12/2026  
> **Trạng thái:** B0–B3 đã nghiệm thu trên Docker local. B4 là mốc tiếp theo.  
> **Mốc đầu tiên:** TOEIC Part 5 từ đăng nhập đến kết quả, lưu từ và xem tiến bộ với API thật.  
> **Tài liệu:** [Plan FE](./FE_SEARCH_READY_PLAN.md) · [Yêu cầu sản phẩm](./PROJECT_IDEA.md) · [Kế hoạch tổng thể](./IMPLEMENTATION_PLAN.md) · [OpenAPI khởi điểm](./apps/web/openapi/dailyenglish.v1.yaml)

## 1. Phạm vi và thứ tự bàn giao

FE Next.js dùng ASP.NET Core cho tài khoản, phiên và phân quyền từ B1. B2 nối đề TOEIC Part 5 tự soạn của B0 với bài làm và chấm điểm. B3 nối từ trong câu sai, thư viện TOEIC, kiểm tra từ và Tiến bộ. Các phần học khác và job ETL tiếp tục chạy mock. B4 sẽ thử nhập một bộ đề qua ETL staging.

| Mốc | Kết quả bàn giao | Điều kiện bắt đầu mốc tiếp theo |
| --- | --- | --- |
| B0 · Khởi tạo API local | **Đạt**. ASP.NET Core, PostgreSQL, migration ngân hàng đề, health, OpenAPI và seed Part 5 có thể chạy lại | API trên database đã migrate trả một đề Part 5 đã xuất bản |
| B1 · Tài khoản và quyền | **Đạt**. Đăng ký, đăng nhập, đăng xuất, phiên có thể thu hồi và quyền học viên/Admin trên PostgreSQL | Next.js giữ `returnTo`. Hai tài khoản học viên có định danh riêng và chỉ Admin mở được khu ETL. |
| B2 · Làm bài Part 5 | **Đạt local**. Thư viện, bắt đầu, tiếp tục, target khóa, đồng hồ, autosave, nộp và chấm điểm | Đã kiểm thử khôi phục khi API gián đoạn, lưu đồng thời và nộp lại |
| B3 · Từ vựng và Tiến bộ | **Đạt local**. Lưu từ từ câu sai, thư viện TOEIC, flashcard, kiểm tra từ, trạng thái ghi nhớ và lịch sử XP | Đã xác nhận kết quả bài thi và bài kiểm tra từ cùng xuất hiện trong Tiến bộ sau khi tải lại |
| B4 · ETL và ngân hàng đề | Worker và job Admin, staging, chuẩn hóa, duyệt và xuất bản đề | Một job nhập bộ mẫu được tái chạy an toàn và đề đã duyệt xuất hiện trong catalog |
| B5 · Mở rộng | Các Part còn lại, IELTS, audio, hồ sơ nâng cao, Lumi, xếp hạng và xác thực Google nếu đưa vào phạm vi | Kiểm thử riêng theo nghiệp vụ và hợp đồng mở rộng |

Mốc tích hợp đầu được nghiệm thu ở B3. ETL, thang điểm TOEIC và IELTS đầy đủ, Google OAuth và phát hành được lập backlog riêng. Trang chủ `/` vẫn là trang công khai duy nhất trong MVP hiện tại. Các route Next.js đang dùng được giữ nguyên xuyên suốt quá trình tích hợp.

## 2. Kiến trúc và môi trường local

- Dùng ASP.NET Core Web API, EF Core với PostgreSQL, theo lựa chọn của kế hoạch tổng thể. Pin phiên bản .NET và dependency khi khởi tạo solution. Tách .NET Worker Service khi triển khai B4 và dùng bảng job PostgreSQL cho đợt ETL đầu. Raw snapshot và media phát sinh được lưu trong object storage tương thích S3.
- Tổ chức nghiệp vụ theo `Auth`, `Practice`, `Vocabulary`, `Progress` và `Etl`. API xử lý HTTP và ánh xạ DTO. Nghiệp vụ chịu trách nhiệm kiểm quyền, chấm, trạng thái và thưởng. Hạ tầng chịu trách nhiệm truy cập PostgreSQL, phiên và lưu tệp.
- Đề xuất bắt đầu với cấu trúc sau, theo thư mục `backend/` trong kế hoạch repository. Các module và lớp được thêm khi có use case chạy được.

```text
DailyEnglish/
├── apps/web/                        # Next.js đang chạy trên localhost:3000
├── backend/
│   ├── DailyEnglish.Api/
│   ├── DailyEnglish.Application/
│   ├── DailyEnglish.Domain/
│   ├── DailyEnglish.Infrastructure/
│   ├── DailyEnglish.Tests/
│   └── DailyEnglish.Etl.Worker/     # Từ mốc B4
└── infrastructure/                 # Cấu hình PostgreSQL local và storage khi cần
```

### Đường kết nối FE ↔ BE đề xuất

```text
Trình duyệt → Next.js /api/backend/* → ASP.NET Core /api/* → PostgreSQL
Server Next.js → ASP.NET Core /api/auth/session và các API server cần gọi
```

- Chạy Next.js tại `http://localhost:3000` và API tại `http://localhost:5000`. PostgreSQL chạy trên cụm riêng tại `127.0.0.1:55432`, với cấu hình qua `ConnectionStrings__DailyEnglish`. Next.js dùng `DAILYENGLISH_AUTH_MODE=backend`, `BACKEND_API_ORIGIN=http://localhost:5000` và `AUTH_FRONTEND_ORIGIN=http://localhost:3000`. Origin này phải khớp `Auth__FrontendOrigin` của ASP.NET Core, mặc định là `http://localhost:3000` trong Development. Đường `/api/backend/*` dùng cho lớp chuyển tiếp cùng origin. Giữ `/api/auth/*` của Next.js dành cho Auth.js.
- Khi tích hợp, cấu hình client Orval chạy qua đường `/api/backend` ở trình duyệt. Server Next.js gọi backend với phiên hiện tại qua helper server, kể cả khi kiểm tra trang riêng tư. Lớp chuyển tiếp chỉ hỗ trợ các route và phương thức đã định nghĩa, giữ HTTP status, body lỗi và `Set-Cookie` cần thiết. Kiểm thử cả cookie đăng nhập lẫn cookie bị thu hồi khi đăng xuất.
- Môi trường local có thể chạy toàn bộ stack bằng `docker compose up --build --watch` từ thư mục gốc. API áp migration, seed dữ liệu B0–B1 và kiểm tra sẵn sàng trước khi Next.js khởi động. Database Docker lưu trên volume riêng. [README backend](./backend/README.md#chạy-bằng-docker-compose) có lệnh Docker, lệnh Windows và các URL health. Lỗi log kèm `traceId`, request và mã trạng thái, tránh ghi cookie, mật khẩu hoặc nội dung đáp án cá nhân.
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

Quyền truy cập ETL đã dùng backend. Dữ liệu làm bài, từ vựng, tiến bộ và job ETL tiếp tục dùng mock để kiểm thử UI. Google OAuth nằm trong phạm vi B5.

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

- B4 bổ sung các API cho Admin tạo job, xem danh sách, đọc kết quả và log. Khởi chạy thủ công từ `/admin/etl` hoặc CLI. Tách từ bản mẫu sang connector Study4 và DOL khi pipeline đã hoạt động bằng fixture. Giới hạn đầu vào theo nguồn được cấu hình và quyền sử dụng tài liệu của dự án. Giữ URL nguồn, thời gian nhập và raw snapshot để truy lại kết quả.
- Worker nhận job theo cơ chế claim ở PostgreSQL, ghi trạng thái chờ, đang chạy, hoàn thành hoặc lỗi, có kết quả và log tóm tắt. Khi retry, bộ dữ liệu giống nhau được nhận diện bằng định danh nguồn hoặc dấu vân tay nội dung. Câu hỏi và media đưa vào staging, qua quy tắc kiểm tra và Admin duyệt rồi mới xuất bản phiên bản riêng. Phiên bản cũ tiếp tục phục vụ bài làm đã tạo. Bàn giao kịch bản thành công, lỗi dữ liệu đầu vào và chạy lại không sinh đề trùng.
- B5 mở rộng schema cho Listening audio, transcript, Passage và các kiểu trả lời IELTS. Chốt quy đổi điểm thi và cách tính trước khi hiển thị điểm hoặc band. Giữ bảng TOEIC và IELTS riêng. Hồ sơ, mục tiêu, Lumi và bảng xếp hạng đọc dữ liệu thật từ tiến bộ và reward ledger. Nếu thêm Google, liên kết tài khoản Google với định danh và quyền backend theo hợp đồng xác thực thống nhất.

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

Mỗi lần bàn giao ghi riêng kết quả **production build local**, **luồng Part 5 với mock** và **luồng Part 5 với API thật** trong [plan FE](./FE_SEARCH_READY_PLAN.md#011-ba-mức-bàn-giao-bắt-buộc). Bản tích hợp Part 5 được tính hoàn thành khi các kịch bản áp dụng đến B3 có bằng chứng trên API, UI và PostgreSQL. Triển khai production được đánh giá theo kế hoạch phát hành riêng.
