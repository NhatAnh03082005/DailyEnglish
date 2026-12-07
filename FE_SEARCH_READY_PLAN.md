# DailyEnglish – Kế hoạch Frontend thân thiện Google và ChatGPT Search

> **Trạng thái:** FE mock và luồng TOEIC Part 5 qua API thật đã nghiệm thu Docker local đến B3, gồm học từ và Tiến bộ.  
> **Phiên bản:** 3.2  
> **Cập nhật lần cuối:** 07/12/2026  
> **Phạm vi:** Frontend Next.js của DailyEnglish  
> **Tài liệu liên quan:** [PROJECT_IDEA.md](./PROJECT_IDEA.md) · [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) · [BE_IMPLEMENTATION_PLAN.md](./BE_IMPLEMENTATION_PLAN.md)

## 0. Bản chốt triển khai MVP

### Nghiệm thu FE mock-first

Hoàn thiện trải nghiệm và kiểm thử mọi nhóm màn hình trên Next.js trước khi nối backend. Các hướng dẫn sau áp dụng khi chạy demo độc lập bằng `DAILYENGLISH_AUTH_MODE=mock`. Chế độ local tích hợp dùng `DAILYENGLISH_AUTH_MODE=backend` như mục 0.1.

- Chạy bằng `npm run dev` trong `apps/web`. Không yêu cầu backend, Google OAuth, deploy, OpenAPI, sinh client Orval hay bật Next.js DevTools để nghiệm thu đợt này. Giữ các file OpenAPI hiện có làm tài liệu tham khảo, không nối các luồng mock vào client API.
- Trang chủ hiển thị nút Đăng nhập/Đăng ký cho khách. Khi đăng nhập, thanh điều hướng hiển thị avatar và số liệu học tập mẫu theo phiên.
- Dữ liệu giả có sẵn để kiểm thử ngay. Dữ liệu và thao tác nằm trong các nhóm `practice`, `vocabulary`, `profile` và `etl` bên dưới `apps/web/src/features/demo/mock`. Các nhóm dùng chung bản lưu `localStorage` theo tài khoản. Xem đường dẫn từng tệp trong [README của frontend](./apps/web/README.md). Email và mật khẩu mẫu chỉ phục vụ bản local.

| Nhóm chức năng | Kịch bản nghiệm thu local |
| --- | --- |
| Đăng ký, đăng nhập và điều hướng | Dùng email mẫu và mật khẩu ít nhất 8 ký tự. Thử quay lại URL đang mở, mở hồ sơ trên trang chủ, đăng xuất và truy cập khu riêng tư. |
| Luyện đề TOEIC/IELTS | Chọn kỳ thi và dạng đề, tìm/lọc, đánh dấu đề, đặt số câu mục tiêu và thời gian, bắt đầu hoặc mở lại bài đang làm. Đề mẫu có số câu rút gọn để thử nhanh. |
| Làm bài và kết quả | Chọn đáp án, đánh dấu câu, đổi câu, tải lại để khôi phục, nộp bài, xem điểm và giải thích, luyện lại hoặc lưu từ. Nộp lại cùng bài không cộng XP lần nữa. Điểm là số câu đúng mẫu. |
| Từ vựng | Mở bộ TOEIC/IELTS, lọc và nghe từ, lật thẻ, làm bài kiểm tra và xem trạng thái ghi nhớ. Lật và xem thẻ không ghi nhận kết quả học. |
| Hồ sơ, tiến bộ, Lumi và xếp hạng | Sửa tên/mục tiêu, xem lịch sử, kiểm tra XP, lọc bảng xếp hạng, xem vật phẩm và đổi trang bị đã mở khóa. |
| Admin ETL | Đăng nhập bằng `admin@dailyenglish.local`, tạo job giả, xem trạng thái và log, kiểm tra tài khoản học viên bị chuyển khỏi khu quản trị. Job mẫu không gửi yêu cầu tới nguồn ngoài. |

Lần rà soát ngày 07/12/2026 đã chạy trên desktop và viewport 390 px. Kiểm tra đăng ký rồi quay lại mục ôn đã chọn, Google mẫu và đăng xuất. Với TOEIC, mở được đề của Part 1–7 và thử Part 5 từ lọc đề đến tải lại bản nháp, nộp bài, lưu từ và làm lại câu sai. Với IELTS, thử Reading Academic/General Training và Mini test Listening, đồng thời xác nhận màu đỏ ở vòng điểm và thanh tiến độ. Đã thử flashcard hai bộ, bài kiểm tra IELTS đến khi XP xuất hiện trong Tiến bộ, chỉnh mục tiêu, trang bị Lumi, lọc xếp hạng và chạy cả job ETL thành công lẫn job lỗi.

Khi tự thử, dùng email mẫu khác để có bộ dữ liệu ban đầu. Mini test hiển thị số câu thật của bộ mẫu rút gọn. Trên điện thoại, bảng từ cuộn ngang trong khung để vẫn xem được nguồn và trạng thái từ. Kết quả chấm là số câu đúng trong bộ mẫu. Audio Listening và phát âm từ dùng giọng đọc của trình duyệt. Các phần này được xác nhận với dữ liệu local.

Sau nghiệm thu mock, thực hiện các mốc tích hợp theo [kế hoạch backend](./BE_IMPLEMENTATION_PLAN.md). Bắt đầu với xác thực, dữ liệu mẫu và luồng TOEIC Part 5, sau đó chuyển từ vựng, Tiến bộ, ETL và các nhóm còn lại sang API. Triển khai lên môi trường công khai và nghiệm thu crawler được theo dõi riêng.

### 0.1. Tiến độ và kết quả rà soát ngày 07/12/2026

**FE sẵn sàng bắt đầu nối backend.** Sáu nhóm chức năng đã qua kiểm tra ở phạm vi mock local. Luồng TOEIC Part 5 đã chạy từ đăng ký, quay lại đúng Part 5, khôi phục đáp án sau reload, nộp bài, xem câu sai và lưu từ đến hoàn thành bài kiểm tra từ rồi xem lịch sử trong Tiến bộ. Kiểm tra local cũng xác nhận tài khoản mẫu khác không mở được bài làm đã lưu và học viên không vào được ETL.

| Giai đoạn | Trạng thái | Bằng chứng và việc còn lại |
| --- | --- | --- |
| Giai đoạn 0 – Chốt phạm vi FE | **Hoàn thành cho FE local** | Đã chốt URL, quyền, quy tắc lưu và nộp bài, cùng OpenAPI ban đầu. Cần đối chiếu hợp đồng với ASP.NET Core khi triển khai. |
| Giai đoạn 1 – Nền tảng frontend | **Hoàn thành local** | Next.js, giao diện, CSS và mock đã tách theo màn hoặc nghiệp vụ. `npm run check` và `npm run build` đạt, gồm 7/7 unit test. |
| Đợt FE mock-first | **Đạt 6/6 nhóm** | Đã thử xác thực và điều hướng, chọn đề, làm bài, từ vựng, Hồ sơ/Tiến bộ/Lumi/xếp hạng và Admin ETL. |
| Tích hợp backend | **B1–B3 đạt local** | Xác thực, làm bài Part 5, lưu và kiểm tra từ, lịch sử và XP dùng ASP.NET Core qua Next.js và Docker PostgreSQL. |
| Phát hành và SEO production | **Để sau tích hợp** | Local có HTML trang chủ, `noindex`, robots chặn crawl và sitemap rỗng. Domain, crawler, lập chỉ mục và theo dõi production chưa được kiểm chứng. |

| Mức bàn giao theo mục 0.11 | Kết quả hiện tại |
| --- | --- |
| Production build local | **Đạt**. Lint, TypeScript, 7/7 bài kiểm thử và production build thành công. |
| Luồng Part 5 với mock | **Đạt kiểm thử hồi quy B3**. Docker mock mở đề Business Travel, lưu đáp án và nộp bài để xem điểm. Thư viện mock mở được dữ liệu mẫu. |
| Luồng Part 5 với API thật | **Đạt xuyên suốt B3**. Đã kiểm tra làm bài, khôi phục bản nháp, chấm điểm, lưu từ từ câu sai, lật thẻ, kiểm tra từ và tải lại Tiến bộ với lịch sử và XP khớp dữ liệu backend. |

**Ước lượng FE MVP trước B1 là 65%.** Đây là trọng số công việc để theo dõi kế hoạch. Tiến độ tích hợp hiện tại được ghi theo mốc B1–B3. Phạm vi tính gồm mốc chạy local với API thật và chưa gồm phát hành production hay mở rộng nội dung tìm kiếm.

| Hạng mục | Điểm ước lượng |
| --- | ---: |
| Phạm vi, URL và quy tắc MVP | 10/10 |
| Nền tảng Next.js, phân quyền local và build | 15/15 |
| Giao diện, responsive và các luồng mock | 30/30 |
| SEO cơ bản của trang chủ MVP trong code | 5/5 |
| Hợp đồng, kết nối API và kiểm thử FE–BE | 5/40 |
| **Tổng** | **65/100** |

Sau B3, mở rộng theo các mốc B4–B5 trong kế hoạch backend. Bản triển khai và crawl/index production được nghiệm thu khi phát hành.

### 0.2. Phạm vi MVP

- Triển khai và kiểm thử local trước; chưa cần domain hoặc deploy.
- `/` là trang nội dung công khai duy nhất trong MVP và là URL duy nhất trong sitemap production MVP.
- `/` là landing page công khai. Header hiện nút đăng nhập và đăng ký cho khách, hoặc avatar, XP và số ngày học cho người đã đăng nhập.
- `/app` là cổng vào khu học có yêu cầu đăng nhập. Trong MVP, `/app` chuyển phía server đến `/app/practice?exam=toeic&part=5`.
- TOEIC Part 5 là vertical slice đầu tiên.
- Dashboard cá nhân có thể triển khai sau mà không đổi route chức năng bên dưới `/app`.
- Các hub hoặc trang hướng dẫn công khai như `/toeic/part-5` được để dành cho giai đoạn có nội dung xuất bản.
- Search-ready trong MVP có nghĩa là chuẩn bị đúng nền tảng kỹ thuật; chưa đặt mục tiêu tăng trưởng organic search với chỉ một trang công khai.

### 0.3. URL và quyền truy cập

| URL | Quyền và mục đích |
| --- | --- |
| `/` | Công khai; giới thiệu DailyEnglish và dẫn người dùng vào luồng học |
| `/login`, `/register` | Khách truy cập được; `noindex`; sau xác thực trở lại đường dẫn nội bộ hợp lệ |
| `/app` | Yêu cầu đăng nhập; chuyển đến trang luyện Part 5 trong MVP |
| `/app/practice?exam=toeic&part=5` | Chọn đề Part 5 và đặt target |
| `/app/attempts/[attemptId]/reading` | Làm bài Reading; yêu cầu quyền sở hữu attempt |
| `/app/attempts/[attemptId]/results` | Kết quả đã nộp |
| `/app/attempts/[attemptId]/mistakes` | Câu sai của attempt |
| `/app/vocabulary` | Trang chọn bộ từ cá nhân |
| `/app/vocabulary/toeic`, `/app/vocabulary/ielts` | Thư viện từ cá nhân theo kỳ thi |
| `/app/vocabulary/flashcards` | Phiên flashcard |
| `/app/vocabulary/quiz` | Bài kiểm tra từ |
| `/app/progress` | Tiến bộ và lịch sử học tập |
| `/admin/etl` | Chỉ dành cho Admin; nội dung hiển thị ngay, không dùng scroll reveal |

Quy tắc URL:

- Dùng chữ thường và dấu gạch nối.
- Dùng `toeic`, `ielts` cho kỳ thi.
- Query string thể hiện bộ lọc hoặc lựa chọn trong ứng dụng riêng tư, ví dụ `exam=toeic&part=5`.
- Không dùng hash route trong mã nguồn Next.js.
- Chuẩn hóa link prototype, ví dụ `#/vocab` thành `/app/vocabulary`.
- `returnTo` sau đăng nhập chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng `/` và không bắt đầu bằng `//`; từ chối URL bên ngoài để tránh open redirect.

### 0.4. Kiến trúc và công nghệ

- Next.js App Router, TypeScript strict và server runtime.
- Code chính nằm trong `src/app`, `src/features` và `src/shared`.
- Bản demo đã duyệt là chuẩn hình ảnh và hành vi. Mã hiển thị được tách theo màn trong `apps/web/src/features/demo/screens` và `apps/web/src/features/auth`. CSS theo màn và CSS dùng chung nằm trong `apps/web/src/features/demo/styles`. [README của frontend](./apps/web/README.md) chỉ rõ tệp cần chỉnh cho từng màn. Next.js tự cập nhật khi lưu tệp trong lúc chạy `npm run dev`.
- Không sao chép hash routing hoặc dữ liệu hard-code của prototype vào kiến trúc production.
- ASP.NET Core cung cấp OpenAPI; Orval sinh client frontend.
- Khi backend chưa sẵn sàng, mock phải tuân cùng hợp đồng OpenAPI và phần nào chỉ kiểm thử với mock phải được ghi rõ.
- Dữ liệu người dùng dùng `no-store` hoặc cơ chế tương đương; không cache HTML cá nhân ở public CDN.
- Backend là nơi quyết định quyền sở hữu, chấm điểm, trạng thái ghi nhớ và phần thưởng.

### 0.5. Hợp đồng Part 5 tối thiểu

OpenAPI phiên bản đầu phải mô tả:

- Đăng nhập, đăng xuất và lấy phiên hiện tại.
- Lấy danh sách đề TOEIC Part 5.
- Tạo attempt với target và khóa target.
- Lấy snapshot attempt.
- Lưu đáp án theo `attemptId`, `questionId`, `clientMutationId` và `baseRevision`.
- Nộp bài bằng idempotency key.
- Lấy kết quả và câu sai.
- Lưu từ từ câu hỏi hoặc câu sai.
- Gửi câu trả lời kiểm tra từ và nhận trạng thái ghi nhớ mới từ backend.
- Lấy dữ liệu tiến bộ.
- Các lỗi `400`, `401`, `403`, `404`, `409` và lỗi validation có cấu trúc thống nhất.

### 0.6. Autosave và xung đột nhiều tab

- Lưu mutation chưa được server xác nhận trong IndexedDB theo `attemptId` và `clientMutationId`.
- Khi reload, dùng snapshot server làm nền rồi áp lại mutation đang chờ.
- Chỉ hiện **Đã lưu** khi server đã xác nhận và queue rỗng.
- Không dùng thời gian thiết bị làm căn cứ duy nhất; `serverRevision` là nguồn quyết định thứ tự.
- Hai tab sửa hai câu khác nhau: tự động gộp.
- Hai tab sửa cùng một câu và cùng đáp án: xác nhận đồng bộ, không hỏi lại.
- Hai tab sửa cùng một câu nhưng khác đáp án: giữ cả bản server đã xác nhận và bản nháp local để người dùng chọn.
- Chặn submit khi còn mutation chưa xác nhận hoặc xung đột chưa giải quyết.
- Sau khi người dùng chọn đáp án, tạo mutation mới với `clientMutationId` và `baseRevision` mới.
- Có thể dùng `BroadcastChannel` để các tab cùng trình duyệt thông báo revision và conflict.

Mutation tối thiểu:

```ts
type AnswerMutation = {
  attemptId: string;
  questionId: string;
  answer: string | string[];
  clientMutationId: string;
  baseRevision: number;
};
```

Server xác nhận tối thiểu:

```ts
type AnswerMutationReceipt = {
  acceptedMutationId: string;
  serverRevision: number;
  savedAt: string;
};
```

### 0.7. Quy tắc nộp bài

- Đồng bộ hết mutation trước khi submit.
- Khi offline, không giả vờ nộp thành công; hiển thị chưa thể nộp.
- Submit dùng idempotency key.
- Backend chuyển trạng thái attempt và tạo kết quả trong transaction.
- Attempt, kết quả và reward ledger chỉ được ghi nhận một lần.
- Nếu server đã nhận bài nhưng client mất mạng trước khi nhận response, lần gửi lại cùng key phải trả cùng kết quả.
- Trong tình huống chưa biết server đã nhận hay chưa, frontend hiển thị **Đang xác minh kết quả nộp bài** và truy vấn lại trạng thái attempt.
- Sau khi submit thành công, câu trả lời bị khóa.

### 0.8. Flashcard và trạng thái ghi nhớ

- Lật flashcard chỉ đổi mặt hiển thị và có hiệu ứng lật thật.
- Lật hoặc lướt flashcard không cập nhật trạng thái ghi nhớ và không cộng XP.
- Backend chấm câu trả lời trong bài kiểm tra từ.
- Frontend chỉ cập nhật thư viện và Tiến bộ bằng trạng thái backend trả về.

### 0.9. Giao diện đã chốt

- Một font UI duy nhất: lấy từ demo, ưu tiên `Segoe UI`, sau đó `Arial`, sans-serif; phải hiển thị đúng tiếng Việt.
- TOEIC dùng xanh `#1D4ED8`.
- IELTS dùng đỏ `#B91C1C`.
- Tím dùng cho XP hoặc ôn chung.
- Token dùng chung cho màu, cỡ chữ, khoảng cách, bo góc và trạng thái nút.
- Menu đang chọn dùng chữ đậm, đổi màu và gạch chân; không dùng nền khối.
- Mọi button có hover, active, focus-visible và disabled state.
- Giao diện khu người dùng không dùng sidebar kiểu quản trị.
- `/admin/etl` là khu admin duy nhất trong MVP.
- ETL hiển thị toàn bộ nội dung ngay từ đầu, không dùng hiệu ứng xuất hiện khi cuộn.
- Responsive phải được kiểm tra trên desktop và điện thoại.

### 0.10. SEO và môi trường

- Trang chủ có title, description và nội dung chính bằng HTML.
- Canonical chỉ dùng `SITE_URL` production hợp lệ; không tạo canonical trỏ tới localhost.
- Local và staging dùng `noindex, nofollow`.
- `/login`, `/register`, `/app/*` và `/admin/*` luôn `noindex`.
- Tạo sẵn `robots.ts` và `sitemap.ts`; sitemap local/staging có thể rỗng.
- Sitemap production MVP chỉ chứa `/`.
- JSON-LD trang chủ chỉ thêm khi có đủ thông tin website chính thức.
- Domain, Search Console, CDN/WAF crawler policy, crawler log và kết quả index được thực hiện gần lúc phát hành.

### 0.11. Ba mức bàn giao bắt buộc

Agent phải báo riêng từng kết quả bằng một trong bốn trạng thái: **Đạt**, **Đạt một phần**, **Chưa kiểm tra**, **Không đạt**.

| Mức | Ý nghĩa |
| --- | --- |
| Production build local | Type check, lint/test phù hợp và `next build` thành công |
| Luồng Part 5 với mock | Giao diện và luồng frontend hoạt động bằng mock đúng OpenAPI |
| Luồng Part 5 với API thật | Đăng nhập, quyền, autosave, submit, kết quả, từ vựng và tiến bộ đã được kiểm chứng với ASP.NET Core |

Không được báo chung là “Part 5 hoàn thành” khi một phần vẫn đang dùng mock.

### 0.12. Nghiệm thu local

- [x] Cài dependency và chạy dự án bằng các lệnh được tài liệu hóa.
- [x] Có `.env.example`; không commit secret.
- [x] Orval có lệnh sinh lại client; không sửa client sinh tự động.
- [x] TypeScript type check thành công.
- [x] Production build Next.js thành công.
- [x] Không có hydration error.
- [x] Khách chọn Part 5 được đưa đến login và trở lại đúng luồng.
- [x] Khôi phục đáp án đã lưu ở mock khi reload.
- [ ] Backend khóa target khi attempt bắt đầu và kiểm tra lại bằng API.
- [ ] Reload và offline không làm mất mutation chưa được server xác nhận.
- [ ] Xung đột cùng câu không âm thầm ghi đè.
- [ ] Submit lặp trên API không tạo kết quả hoặc phần thưởng trùng. Mock đã có unit test cho chấm và thưởng một lần.
- [x] Tài khoản mẫu A không mở được bài làm lưu theo tài khoản mẫu B.
- [x] Học viên mẫu không vào được Admin ETL.
- [ ] Backend xác minh quyền sở hữu attempt và quyền Admin với tài khoản thật.
- [x] Lật flashcard trong mock không thay đổi trạng thái học.
- [ ] Kết quả kiểm tra từ từ backend cập nhật đúng thư viện và Tiến bộ.
- [x] Font tiếng Việt và màu TOEIC/IELTS hiển thị đúng.
- [x] `/` không chứa dữ liệu cá nhân.
- [x] Local trả `noindex, nofollow`, robots chặn crawl và sitemap rỗng.
- [ ] Xác nhận cấu hình tương ứng trên staging khi có môi trường.

### 0.13. Bản ghi nghiệm thu ban đầu của Giai đoạn 1

Source được tạo tại `apps/web` bằng Next.js App Router và TypeScript strict. Bảng dưới đây giữ lại trạng thái tại thời điểm hoàn tất Giai đoạn 1. Xem mục 0.1 để biết kết quả rà soát hiện tại.

| Hạng mục bàn giao | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Production build local | **Đạt** | `next build` hoàn tất; `/` static, route người dùng dynamic và Proxy được nhận diện |
| Lint | **Đạt** | ESLint không báo lỗi |
| Type-check | **Đạt** | `tsc --noEmit` hoàn tất |
| Unit test nền tảng | **Đạt** | 4 test cho `returnTo` nội bộ và chống open redirect |
| Dependency audit | **Đạt** | `npm audit` báo 0 lỗ hổng tại thời điểm kiểm tra |
| Responsive browser QA | **Đạt** | Kiểm tra landing desktop/mobile, login, thư viện Part 5, modal target và route attempt |
| Luồng Part 5 với mock | **Đạt một phần** | Đã có login redirect, catalog, chọn đề, target và route attempt; workspace câu hỏi/autosave/submit thuộc Giai đoạn 2 |
| Luồng Part 5 với API thật | **Chưa kiểm tra ở Giai đoạn 1** | Kết quả tích hợp xác thực B1 được ghi ở mục 0.1 |

Các đầu ra đã có:

- Public landing `/` không chứa dữ liệu cá nhân.
- `/app` chuyển đến `/app/practice?exam=toeic&part=5`.
- Proxy giữ nguyên pathname và query trong `returnTo`.
- Cookie phiên mock dùng `httpOnly`, `sameSite=lax`; chỉ phục vụ local.
- Route groups public, auth, learner và admin.
- Route thật cho attempt, results, mistakes, vocabulary, progress và ETL.
- `robots.ts`, `sitemap.ts`, `manifest.ts`, metadata/noindex theo môi trường.
- OpenAPI MVP và client fetch do Orval sinh.
- Font, màu và interaction tokens lấy từ demo đã duyệt.
- README, `.env.example`, `.nvmrc` và lệnh kiểm tra local.

Lưu ý môi trường: source khuyến nghị Node.js 24 LTS hoặc Node.js 26 trở lên. Máy kiểm tra dùng Node.js 25.2.1 và build thành công, nhưng Node.js 25 không nằm trong dải engine được khuyến nghị của một dependency phát triển.


## 1. Mục đích tài liệu

Tài liệu này là chuẩn chung để thiết kế và triển khai frontend DailyEnglish sao cho:

- Người dùng dễ tìm thấy nội dung qua Google và ChatGPT Search.
- Các trang công khai có thể được crawler đọc ngay từ HTML ban đầu.
- Dữ liệu cá nhân, bài đang làm, kết quả và trang quản trị không bị lập chỉ mục.
- Kiến trúc vẫn phục vụ tốt hai luồng sản phẩm cốt lõi: **luyện đề** và **học từ vựng**.
- Giao diện giữ nhận diện **TOEIC màu xanh** và **IELTS màu đỏ**.
- Frontend có thể mở rộng theo từng giai đoạn mà không tạo quá nhiều tầng kiến trúc từ đầu.

Tài liệu này bổ sung cho kế hoạch triển khai tổng thể. Khi có xung đột:

1. Quy tắc nghiệp vụ trong `PROJECT_IDEA.md` được ưu tiên.
2. Phạm vi và kế hoạch tổng thể trong `IMPLEMENTATION_PLAN.md` được giữ nguyên.
3. Tài liệu này quyết định cách tổ chức và nghiệm thu phần frontend liên quan đến khả năng tìm kiếm.

## 2. Kết quả cần đạt

DailyEnglish phải được chia thành hai vùng rõ ràng:

| Vùng | Nội dung | Chính sách tìm kiếm |
| --- | --- | --- |
| **Public Search Surface** | Trang chủ công khai, TOEIC/IELTS hub, hướng dẫn, từ vựng, thông tin bộ đề | Cho phép Google và OAI-SearchBot đọc và lập chỉ mục |
| **Private Learning App** | Làm bài, kết quả, câu sai, từ cá nhân, tiến bộ, hồ sơ, game hóa và ETL | Yêu cầu quyền phù hợp và không lập chỉ mục |

```text
Google / ChatGPT Search
          │
          ▼
┌────────────────────────────────┐
│ Public Search Surface          │
│ HTML đầy đủ từ máy chủ         │
│ Metadata + canonical + schema  │
└───────────────┬────────────────┘
                │ Bắt đầu học hoặc làm bài
                ▼
┌────────────────────────────────┐
│ Private Learning App           │
│ Attempt · Result · Vocabulary  │
│ Progress · Profile · Admin ETL │
└────────────────────────────────┘
```

### 2.1. Nguyên tắc bắt buộc

- Nội dung công khai phải có trong HTML trả về từ máy chủ, không phụ thuộc JavaScript mới đọc được.
- Không sử dụng hash route như `#/toeic` cho các trang cần xuất hiện trong kết quả tìm kiếm.
- Mỗi URL công khai phải có một mục đích tìm kiếm và nội dung riêng.
- Không công khai dữ liệu cá nhân để đổi lấy khả năng lập chỉ mục.
- Không tự động tạo hàng nghìn trang nội dung mỏng.
- Structured data chỉ mô tả nội dung người dùng thực sự nhìn thấy.
- `robots.txt` không phải là cơ chế bảo mật.
- Việc cho phép crawler không bảo đảm thứ hạng hoặc việc được ChatGPT trích dẫn.

## 3. Quyết định công nghệ frontend

| Hạng mục | Quyết định |
| --- | --- |
| Framework | Next.js App Router |
| Ngôn ngữ | TypeScript với `strict: true` |
| Môi trường chạy | Next.js server runtime; không dùng static export thuần cho toàn hệ thống |
| Trang công khai | Server Components, SSR hoặc ISR tùy loại dữ liệu |
| Trang ứng dụng | Server Components kết hợp Client Components khi cần tương tác |
| Server state | TanStack Query |
| State phiên làm bài | Zustand khi nhiều thành phần cần chia sẻ trạng thái |
| API client | Orval sinh client từ OpenAPI |
| Nội dung MVP | MDX hoặc API nội dung công khai có schema ổn định |
| Kiểm thử | Unit test, integration test, Playwright và Lighthouse CI |

### 3.1. Giới hạn kiến trúc giai đoạn đầu

Frontend bắt đầu với ba vùng chính:

```text
src/
├── app/
├── features/
└── shared/
```

Chỉ tạo thêm `entities/` hoặc `widgets/` khi có thành phần thực sự được dùng chung và việc tách ra làm mã nguồn dễ hiểu hơn. Không bắt buộc mỗi thao tác nhỏ phải có đủ `api/`, `model/`, `ui/` và `index.ts`.

## 4. Kiến trúc route mục tiêu

```text
src/app/
├── (public)/
│   ├── page.tsx
│   ├── toeic/
│   │   ├── page.tsx
│   │   ├── listening/page.tsx
│   │   ├── reading/page.tsx
│   │   └── part-[part]/page.tsx
│   ├── ielts/
│   │   ├── page.tsx
│   │   ├── listening/page.tsx
│   │   ├── reading/page.tsx
│   │   └── [skill]/page.tsx
│   ├── practice-tests/
│   │   └── [slug]/page.tsx
│   ├── vocabulary/
│   │   └── [exam]/
│   │       └── [word]/page.tsx
│   └── guides/
│       └── [slug]/page.tsx
│
├── (auth)/
│   ├── login/page.tsx
│   └── register/page.tsx
│
├── (learner)/
│   └── app/
│       ├── practice/page.tsx
│       ├── attempts/[attemptId]/page.tsx
│       ├── results/[attemptId]/page.tsx
│       ├── vocabulary/page.tsx
│       └── progress/page.tsx
│
├── (admin)/
│   └── admin/etl/page.tsx
│
├── robots.ts
├── sitemap.ts
├── manifest.ts
├── opengraph-image.tsx
└── layout.tsx
```

### 4.1. Quy tắc URL

- URL sử dụng chữ thường, dấu gạch ngang và slug ổn định.
- Không dùng fragment `#` để đại diện cho một trang độc lập.
- Không đưa ID kỹ thuật vào URL công khai nếu có thể dùng slug dễ đọc.
- Khi đổi slug phải tạo redirect `301` từ URL cũ.
- URL có query dùng để lọc hoặc sắp xếp không được tạo bản sao nội dung có thể lập chỉ mục.
- Canonical phải dùng domain production và giao thức HTTPS.

Ví dụ chuyển đổi:

```text
#/toeic             → /toeic
#/practice          → /app/practice
#/vocab             → /app/vocabulary
#/profile           → /app/progress
```

## 5. Ma trận lập chỉ mục

| Loại trang | Ví dụ | Index | Sitemap | Yêu cầu đăng nhập |
| --- | --- | :---: | :---: | :---: |
| Trang chủ công khai | `/` | Có | Có | Không |
| TOEIC/IELTS hub | `/toeic`, `/ielts` | Có | Có | Không |
| Trang kỹ năng/Part | `/toeic/part-5` | Có | Có | Không |
| Hướng dẫn | `/guides/cach-lam-toeic-part-5` | Có | Có | Không |
| Trang giới thiệu đề | `/practice-tests/ets-toeic-2024-test-06` | Có | Có | Không |
| Trang từ vựng đầy đủ | `/vocabulary/toeic/reimburse` | Có | Có | Không |
| Đăng nhập/đăng ký | `/login`, `/register` | Không | Không | Không |
| Chọn bài luyện cá nhân | `/app/practice` | Không | Không | Có |
| Bài đang làm | `/app/attempts/[attemptId]` | Không | Không | Có |
| Kết quả và câu sai | `/app/results/[attemptId]` | Không | Không | Có |
| Từ vựng cá nhân | `/app/vocabulary` | Không | Không | Có |
| Tiến bộ và hồ sơ | `/app/progress` | Không | Không | Có |
| Admin ETL | `/admin/etl` | Không | Không | Có quyền Admin |
| API | `/api/*` | Không | Không | Tùy endpoint |

### 5.1. Quy tắc bảo vệ vùng riêng tư

- Kiểm tra phiên đăng nhập và quyền truy cập trên máy chủ.
- Không chỉ dựa vào giao diện để ẩn dữ liệu.
- Thêm `noindex, nofollow` phù hợp cho các trang không cần lập chỉ mục.
- Không đưa URL riêng tư vào sitemap hoặc liên kết công khai cho crawler.
- Không cache công khai HTML có dữ liệu người dùng.
- Không ghi dữ liệu cá nhân vào JSON-LD, metadata hoặc Open Graph.

## 6. Các loại trang công khai

### 6.1. Trang chủ

Trang chủ công khai cần trả lời rõ:

- DailyEnglish là sản phẩm gì.
- Hỗ trợ TOEIC và IELTS ở những phần nào.
- Người dùng có thể luyện đề và học từ như thế nào.
- Điểm khác biệt của học từ trong ngữ cảnh đề thi.
- Đường dẫn đến TOEIC, IELTS, bộ đề, từ vựng và hướng dẫn.
- Lời kêu gọi đăng ký hoặc bắt đầu học.

Không đưa nội dung quan trọng hoàn toàn vào ảnh, canvas hoặc animation.

### 6.2. TOEIC và IELTS hub

Mỗi hub cần có:

- Tổng quan kỳ thi.
- Cấu trúc bài thi mà DailyEnglish hỗ trợ.
- Các kỹ năng, Part, Section hoặc Passage.
- Chiến thuật và lỗi thường gặp.
- Danh sách bài luyện liên quan.
- Từ vựng liên quan.
- Câu hỏi thường gặp.

Nhận diện thị giác:

- TOEIC dùng màu chính `#1D4ED8`.
- IELTS dùng màu chính `#B91C1C`.
- Màu không được là dấu hiệu duy nhất để phân biệt nội dung.

### 6.3. Trang giới thiệu bộ đề

Trang công khai có thể hiển thị:

- Tên đề.
- Kỳ thi và kỹ năng.
- Số câu và thời gian.
- Cấu trúc bài.
- Mức độ khó.
- Đối tượng phù hợp.
- Một số câu mẫu nếu quyền sử dụng cho phép.
- Hướng dẫn liên quan.
- Nút **Bắt đầu làm bài**.

Khi bắt đầu, hệ thống tạo `attemptId` ở runtime và chuyển người dùng sang `/app/attempts/[attemptId]`.

Không công khai:

- Đáp án đầy đủ nếu không cần thiết.
- Kết quả cá nhân.
- Lịch sử làm bài.
- Target của người dùng.
- Câu sai và từ người dùng đã lưu.

### 6.4. Trang từ vựng công khai

Một trang từ đủ điều kiện xuất bản nên có:

- Từ gốc và dạng hiển thị.
- Phiên âm.
- Từ loại.
- Nghĩa tiếng Việt.
- Định nghĩa tiếng Anh.
- Ví dụ.
- Ngữ cảnh TOEIC hoặc IELTS.
- Collocation.
- Từ đồng nghĩa hoặc trái nghĩa khi phù hợp.
- Từ liên quan.
- Transcript nếu có âm thanh.
- Liên kết tới hướng dẫn hoặc bài luyện liên quan.

Không tạo trang công khai nếu chỉ có từ và một nghĩa ngắn. Có thể giữ dữ liệu đó trong ứng dụng cho tới khi nội dung đủ hoàn chỉnh.

### 6.5. Hướng dẫn và bài viết

Ví dụ:

```text
/guides/cach-lam-toeic-part-5
/guides/ielts-reading-matching-headings
/guides/cach-hoc-tu-vung-theo-ngu-canh
```

Mỗi bài cần có tác giả hoặc người kiểm duyệt, ngày cập nhật thật, nguồn tham khảo và liên kết tới bài luyện liên quan.

## 7. Mẫu cấu trúc nội dung

Mỗi trang công khai nên theo khung sau:

```text
Breadcrumb
H1 duy nhất
Tóm tắt trực tiếp trong 2–4 câu
Nội dung chính
  H2
    H3 khi thực sự cần
Danh sách hoặc bảng
Ví dụ thực tế
Câu hỏi thường gặp
Nguồn tham khảo
Nội dung liên quan
Tác giả / người kiểm duyệt
Ngày cập nhật
```

### 7.1. Quy tắc biên tập

- Trả lời ý chính ngay đầu trang.
- Mỗi trang tập trung vào một chủ đề hoặc một ý định tìm kiếm.
- Dùng tiêu đề rõ nghĩa, tránh tiêu đề quảng cáo mơ hồ.
- Giải thích từ viết tắt ở lần xuất hiện đầu tiên.
- Ưu tiên bảng khi cần so sánh nhiều thuộc tính.
- Cung cấp ví dụ cụ thể và ngữ cảnh học tập.
- Ghi nguồn khi dùng dữ liệu từ ETS, IELTS, Cambridge, Study4 hoặc DOL.
- Ngày cập nhật chỉ thay đổi khi nội dung thực sự được chỉnh sửa.
- Nội dung quan trọng không được phụ thuộc vào thao tác mở tab hoặc chạy JavaScript mới tồn tại.
- Không sao chép nội dung hàng loạt giữa các trang rồi chỉ thay từ khóa.

## 8. Metadata và canonical

Mỗi route công khai dùng `generateMetadata()` hoặc metadata tĩnh phù hợp.

Thông tin tối thiểu:

```ts
{
  title: "...",
  description: "...",
  alternates: {
    canonical: "https://dailyenglish.vn/..."
  },
  openGraph: {
    title: "...",
    description: "...",
    url: "https://dailyenglish.vn/...",
    images: ["..."]
  },
  twitter: {
    card: "summary_large_image"
  },
  robots: {
    index: true,
    follow: true
  }
}
```

### 8.1. Quy tắc metadata

- Mỗi trang có `title`, description và H1 riêng.
- Có self-referential canonical.
- Root layout khai báo `lang="vi"`.
- Không dùng một mô tả chung cho toàn bộ website.
- Title phải mô tả đúng nội dung, không nhồi từ khóa.
- Open Graph image phải có kích thước và nội dung phù hợp từng nhóm trang.
- Chỉ thêm `/en/` và `hreflang` sau khi có bản dịch hoàn chỉnh, không tạo trang dịch rỗng.
- Trang phân trang phải có canonical và nội dung rõ ràng; không canonical tất cả về trang đầu nếu các trang sau có nội dung riêng cần tìm thấy.

Ví dụ:

```text
TOEIC Part 5: Cấu trúc, chiến thuật và bài luyện | DailyEnglish
```

## 9. Structured data

Không có schema riêng dành cho ChatGPT Search. DailyEnglish dùng JSON-LD theo Schema.org và chỉ khai báo nội dung thực sự hiển thị.

| Loại trang | Schema đề xuất |
| --- | --- |
| Toàn website | `Organization`, `WebSite` |
| Trang có phân cấp | `BreadcrumbList` |
| Bài hướng dẫn | `Article` |
| Trang từ vựng | `DefinedTerm` |
| Trang FAQ hiển thị thật | `FAQPage` |
| Bài kiểm tra công khai phù hợp | `Quiz` |

Không khai báo `Course` khi DailyEnglish chưa cung cấp khóa học theo định nghĩa sản phẩm hiện tại.

Cấu trúc đề xuất:

```text
src/shared/seo/
├── JsonLd.tsx
├── metadata.ts
├── canonical.ts
├── organization-schema.ts
├── breadcrumb-schema.ts
├── article-schema.ts
├── defined-term-schema.ts
└── quiz-schema.ts
```

### 9.1. Quy tắc an toàn

- Render JSON-LD từ máy chủ.
- Dữ liệu phải được kiểm tra kiểu.
- Escape ký tự `<` trước khi chèn JSON vào HTML.
- Không đưa HTML chưa làm sạch từ CMS hoặc API vào JSON-LD.
- Schema phải khớp với nội dung người dùng nhìn thấy.
- Không xem rich result là kết quả được bảo đảm.

## 10. Robots và crawler policy

OpenAI sử dụng `OAI-SearchBot` cho khả năng xuất hiện trong ChatGPT Search. `GPTBot` liên quan đến việc thu thập dữ liệu có thể dùng để cải thiện mô hình và có thể được kiểm soát độc lập. Chính sách cuối cùng cần được chủ dự án phê duyệt trước khi phát hành.

Ví dụ chính sách cho phép ChatGPT Search nhưng không cho GPTBot:

```txt
User-agent: *
Allow: /
Disallow: /app/
Disallow: /admin/
Disallow: /api/

User-agent: OAI-SearchBot
Allow: /
Disallow: /app/
Disallow: /admin/
Disallow: /api/

User-agent: GPTBot
Disallow: /

Sitemap: https://dailyenglish.vn/sitemap.xml
```

### 10.1. Quy tắc vận hành crawler

- Kiểm tra CDN, WAF hoặc firewall không chặn dải IP chính thức của OAI-SearchBot và Googlebot.
- Theo dõi access log để xác nhận crawler nhận HTTP 200 ở trang công khai.
- Không dùng user-agent giả lập làm bằng chứng duy nhất; cần đối chiếu IP theo tài liệu chính thức.
- Thay đổi `robots.txt` có thể cần thời gian để crawler cập nhật.
- Trang dùng `noindex` phải cho crawler truy cập được để đọc chỉ thị; không vừa chặn bằng robots vừa trông chờ crawler đọc `noindex`.
- Trang chứa dữ liệu nhạy cảm phải được bảo vệ bằng xác thực, không dựa vào `robots.txt` hoặc `noindex`.

## 11. Sitemap

Dùng `sitemap.ts` của Next.js cho MVP. Chỉ đưa vào sitemap các URL:

- Có thể truy cập công khai.
- Trả về HTTP 200.
- Có canonical chính xác.
- Có nội dung đủ chất lượng.
- Được phép lập chỉ mục.

Không đưa vào sitemap:

- `/app/*`.
- `/admin/*`.
- `/api/*`.
- Trang đăng nhập và đăng ký.
- URL filter hoặc sort.
- Trang redirect, 404 hoặc 5xx.
- Trang trùng lặp canonical.

Khi số lượng URL tăng, chia sitemap:

```text
/sitemaps/static.xml
/sitemaps/guides.xml
/sitemaps/vocabulary.xml
/sitemaps/toeic-tests.xml
/sitemaps/ielts-tests.xml
```

### 11.1. Quy tắc dữ liệu sitemap

- `lastModified` lấy từ thời gian nội dung thực sự thay đổi.
- Không dùng `new Date()` cho toàn bộ URL ở mỗi request.
- Mỗi canonical URL chỉ xuất hiện một lần.
- Chia sitemap trước khi đạt giới hạn 50.000 URL trên một file.
- Gửi sitemap index lên Google Search Console sau khi phát hành.

## 12. Liên kết nội bộ

Cấu trúc điều hướng nội dung:

```text
Trang chủ
├── TOEIC
│   ├── Listening
│   ├── Reading
│   ├── Part 1–7
│   ├── Bộ đề
│   └── Từ vựng TOEIC
├── IELTS
│   ├── Listening
│   ├── Reading
│   ├── Academic / General Training
│   ├── Bộ đề
│   └── Từ vựng IELTS
└── Hướng dẫn
```

Quy tắc:

- Mỗi public page phải có ít nhất một liên kết HTML dẫn tới.
- Trang chi tiết có breadcrumb.
- Hướng dẫn liên kết tới bộ đề và từ vựng liên quan.
- Bộ đề liên kết tới hướng dẫn và các đề cùng kỹ năng.
- Trang từ liên kết tới ngữ cảnh, từ liên quan và bài luyện phù hợp.
- Không để trang mồ côi chỉ có trong sitemap.
- Hạn chế độ sâu điều hướng; nội dung quan trọng nên truy cập được trong tối đa ba lần nhấp từ trang chủ hoặc hub.

## 13. Tổ chức mã nguồn frontend

```text
src/
├── app/
│   ├── (public)/
│   ├── (auth)/
│   ├── (learner)/
│   ├── (admin)/
│   ├── robots.ts
│   ├── sitemap.ts
│   └── layout.tsx
├── features/
│   ├── auth/
│   ├── search-content/
│   ├── practice/
│   ├── attempt/
│   ├── results/
│   ├── vocabulary/
│   ├── progress/
│   └── etl/
├── shared/
│   ├── api/
│   │   └── generated/
│   ├── seo/
│   ├── ui/
│   ├── lib/
│   ├── config/
│   └── styles/
└── content/
    └── guides/
```

### 13.1. Ranh giới trách nhiệm

- `app/`: route, layout, metadata, server data loading và composition.
- `features/`: nghiệp vụ theo luồng sử dụng.
- `shared/ui/`: thành phần giao diện không chứa nghiệp vụ cụ thể.
- `shared/seo/`: metadata, canonical, JSON-LD và helpers tìm kiếm.
- `shared/api/generated/`: mã do Orval sinh; không sửa thủ công.
- `content/`: nội dung MDX nếu MVP chưa dùng CMS.

### 13.2. Quy tắc UI

- Toàn website dùng một font đã chốt từ prototype và có đầy đủ ký tự tiếng Việt.
- Font family, weight và size được định nghĩa bằng design token.
- TOEIC dùng token xanh, IELTS dùng token đỏ; không hard-code rải rác.
- Button có hover, active, focus-visible và disabled state.
- Animation phải hỗ trợ `prefers-reduced-motion`.
- Thành phần công khai ưu tiên HTML semantic.

## 14. API và dữ liệu

### 14.1. API công khai

Backend cần cung cấp dữ liệu đủ để server render:

- Danh sách và chi tiết nội dung công khai.
- Slug và canonical identifier.
- Trạng thái xuất bản.
- `publishedAt` và `updatedAt` thật.
- Tác giả hoặc người kiểm duyệt.
- Thông tin phục vụ metadata và Open Graph.
- Quan hệ bài viết, đề thi và từ vựng liên quan.

API public không trả về đáp án hoặc dữ liệu cá nhân ngoài phạm vi cần thiết.

### 14.2. State và URL

- Bộ lọc công khai có giá trị chia sẻ được lưu trong URL.
- Dữ liệu máy chủ dùng TanStack Query ở các màn hình tương tác.
- Phiên làm bài dùng state chuyên biệt khi nhiều component cần chia sẻ.
- Không đưa đáp án, token hoặc dữ liệu nhạy cảm vào query string.

### 14.3. Autosave của bài làm

Autosave là phần thuộc ứng dụng riêng tư nhưng phải được thiết kế ngay từ đầu:

- Lưu thay đổi chưa đồng bộ theo `attemptId`.
- Không ghi đè bản nháp mới bằng bản server cũ chỉ vì reload.
- Có version hoặc revision để phát hiện xung đột.
- Chỉ hiển thị **Đã lưu** sau khi server xác nhận.
- Retry an toàn và có idempotency key khi cần.
- Kiểm thử mất mạng, reload, hai tab và gửi lại yêu cầu nộp bài.

### 14.4. Trạng thái học từ

- Lật flashcard không được tính là đã học.
- Chỉ cập nhật trạng thái ghi nhớ dựa trên kết quả trả lời hoặc hành động đánh giá rõ ràng.
- Tách event `flashcard_flipped` khỏi event ghi nhận kết quả học.
- Backend là nguồn quyết định trạng thái và phần thưởng cuối cùng.

## 15. Hiệu năng và Core Web Vitals

Trang công khai dùng Server Components mặc định. Chỉ dùng Client Components cho tương tác thực sự cần thiết.

### 15.1. Mục tiêu chất lượng

| Chỉ số | Mục tiêu tại phân vị 75 |
| --- | ---: |
| LCP | ≤ 2,5 giây |
| INP | ≤ 200 ms |
| CLS | ≤ 0,1 |

Mục tiêu phải được theo dõi trên cả mobile và desktop bằng dữ liệu người dùng thực tế sau phát hành.

### 15.2. Ngân sách đề xuất

- JavaScript ban đầu của trang công khai: cố gắng dưới 150–200 KB sau nén.
- Ảnh hero: ưu tiên dưới 150 KB nếu chất lượng cho phép.
- Chỉ tải font weight thực sự sử dụng.
- Khai báo `width` và `height` hoặc tỷ lệ cho ảnh.
- Tải động widget nặng nằm dưới màn hình đầu.
- Không hydrate toàn trang chỉ vì một button tương tác.
- Dành trước không gian cho nội dung tải muộn để tránh layout shift.
- Không dùng animation làm chậm việc hiển thị nội dung chính.

## 16. Accessibility

- Mỗi trang có một H1 chính.
- Heading tuân theo thứ bậc, không chọn cấp theo kích thước thị giác.
- Điều hướng dùng liên kết; hành động dùng button.
- Có focus-visible rõ ràng.
- Tất cả form control có label.
- Ảnh nội dung có alt phù hợp; ảnh trang trí dùng alt rỗng.
- Không dùng màu là dấu hiệu duy nhất của trạng thái.
- Độ tương phản đáp ứng WCAG AA ở nội dung chính.
- Menu, modal, tab và flashcard sử dụng được bằng bàn phím.
- Modal quản lý focus và trả focus về trigger khi đóng.
- Audio có transcript khi nội dung cần được hiểu bằng lời nói.
- Tôn trọng `prefers-reduced-motion`.

## 17. Kiểm thử và kiểm soát chất lượng

### 17.1. Kiểm thử tự động cho public pages

Mỗi template công khai cần kiểm tra:

- Raw HTML có H1, nội dung chính, title, description và canonical.
- Nội dung chính vẫn đọc được khi tắt JavaScript.
- JSON-LD parse được và khớp với nội dung hiển thị.
- Canonical sử dụng HTTPS và domain chính thức.
- URL trả đúng HTTP 200, 301 hoặc 404.
- Không có redirect loop.
- Không xuất hiện dữ liệu cá nhân.
- Internal link không bị hỏng.
- Giao diện hoạt động trên desktop và mobile.

### 17.2. Kiểm thử private pages

- Không xuất hiện trong sitemap.
- Có metadata `noindex` phù hợp.
- Không đọc được dữ liệu khi chưa đăng nhập.
- Không truy cập được dữ liệu của người khác bằng cách thay ID.
- Không cache HTML cá nhân ở CDN công khai.
- Route admin kiểm tra quyền Admin ở server.

### 17.3. Kiểm thử robots và sitemap

- `OAI-SearchBot` được phép truy cập public pages.
- `/app`, `/admin` và `/api` không được crawl theo chính sách.
- Sitemap chỉ chứa canonical URL trả HTTP 200.
- Không có URL riêng tư, URL filter hoặc URL redirect trong sitemap.
- `lastModified` phản ánh dữ liệu thật.

### 17.4. Công cụ kiểm tra

- Playwright cho luồng và responsive.
- Lighthouse CI cho performance, accessibility và SEO cơ bản.
- Google Rich Results Test cho structured data được Google hỗ trợ.
- Google Search Console URL Inspection sau khi deploy.
- Link checker cho internal links.
- Schema validator cho JSON-LD.

## 18. Theo dõi sau phát hành

Thiết lập các nhóm theo dõi:

- Google Search Console: coverage, queries, CTR, Core Web Vitals và canonical.
- Access log: Googlebot, OAI-SearchBot, status code và thời gian phản hồi.
- Frontend monitoring: lỗi runtime, 404, 5xx và hydration error.
- Real User Monitoring: LCP, INP và CLS.
- Analytics: landing page, hành động bắt đầu làm bài và đăng ký.
- Referrer từ Google hoặc ChatGPT nếu trình duyệt cung cấp.

Không thu thập nội dung bài làm, đáp án hoặc dữ liệu nhạy cảm vào analytics.

## 19. Lộ trình triển khai

### Giai đoạn 0 – Chốt hợp đồng

**Thời gian dự kiến:** 2–3 ngày.

- [ ] Chốt domain production.
- [ ] Chốt Next.js server runtime.
- [ ] Phê duyệt chính sách OAI-SearchBot và GPTBot.
- [ ] Phê duyệt ma trận public/private.
- [ ] Chốt quy tắc slug và redirect.
- [ ] Chốt API đọc nội dung công khai.
- [ ] Chọn MDX, CMS hoặc backend làm nguồn nội dung.
- [ ] Kiểm tra quyền sử dụng câu hỏi, đề thi và nội dung mẫu.

**Kết quả:** URL map, index matrix, crawler policy và API contract được phê duyệt.

### Giai đoạn 1 – Nền tảng frontend

**Thời gian dự kiến:** Tuần 1.

- [x] Khởi tạo Next.js App Router và TypeScript strict.
- [x] Tạo route groups public, auth, learner và admin.
- [x] Áp dụng font và design tokens từ UI đã duyệt.
- [x] Tạo public layout và private app layout.
- [x] Tạo metadata, canonical và JSON-LD helpers.
- [x] Tạo `robots.ts` và `sitemap.ts` ban đầu.
- [x] Sinh API client bằng Orval.
- [x] Bảo vệ `/app` và `/admin` ở server.
- [x] Tạo trang 404 và error boundary.

**Kết quả:** khung frontend hoạt động, public/private được phân tách đúng.

### Giai đoạn 2 – Template nội dung công khai

**Thời gian dự kiến:** Tuần 2.

- [ ] Trang chủ công khai.
- [ ] TOEIC hub và IELTS hub.
- [ ] Template kỹ năng, Part, Section hoặc Passage.
- [ ] Template giới thiệu bộ đề.
- [ ] Template từ vựng.
- [ ] Template hướng dẫn.
- [ ] Breadcrumb và related content.
- [ ] Trạng thái loading, error và empty.
- [ ] Responsive desktop/mobile.

**Kết quả:** nhóm nội dung có thể xuất bản trang mới mà không cần tạo giao diện riêng từng lần.

### Giai đoạn 3 – Technical search

**Thời gian dự kiến:** Tuần 3.

- [ ] Metadata động cho tất cả public templates.
- [ ] Self-canonical và query canonical policy.
- [ ] JSON-LD phù hợp từng loại trang.
- [ ] Sitemap theo nhóm nội dung.
- [ ] `noindex` cho toàn bộ vùng riêng tư.
- [ ] Redirect từ hash route hoặc URL cũ.
- [ ] Raw HTML tests không cần JavaScript.
- [ ] Cấu hình CDN/WAF cho crawler chính thức.
- [ ] Access log cho Googlebot và OAI-SearchBot.
- [ ] Kiểm tra không có dữ liệu cá nhân trong public HTML.

**Kết quả:** Google và ChatGPT Search có thể truy cập đúng vùng nội dung công khai.

### Giai đoạn 4 – Hiệu năng và phát hành

**Thời gian dự kiến:** Tuần 4.

- [ ] Giảm JavaScript phía client.
- [ ] Tối ưu ảnh và font.
- [ ] Loại bỏ layout shift đáng kể.
- [ ] Kiểm tra accessibility.
- [ ] Chạy Playwright trên desktop và mobile.
- [ ] Chạy Lighthouse CI.
- [ ] Kiểm tra structured data.
- [ ] Gửi sitemap lên Google Search Console.
- [ ] Xác nhận OAI-SearchBot không bị chặn.
- [ ] Thiết lập dashboard lỗi và Core Web Vitals.

**Kết quả:** bản production có thể phát hành và theo dõi được.

### Giai đoạn 5 – Vận hành nội dung liên tục

- [ ] Xuất bản nội dung theo cụm chủ đề TOEIC và IELTS.
- [ ] Cập nhật bài dựa trên truy vấn tìm kiếm thực tế.
- [ ] Bổ sung internal links.
- [ ] Gộp, cải thiện hoặc bỏ nội dung mỏng.
- [ ] Sửa title/description của trang có impression nhưng CTR thấp.
- [ ] Theo dõi lỗi crawl và canonical mismatch.
- [ ] Kiểm tra nguồn trích dẫn và ngày cập nhật định kỳ.
- [ ] Không tạo nội dung tự động hàng loạt nếu chưa có bước kiểm duyệt.

## 20. Phạm vi MVP ưu tiên

MVP không cần chứng minh toàn bộ kho nội dung. Luồng ưu tiên:

```text
Google hoặc ChatGPT Search
            ↓
Bài hướng dẫn TOEIC Part 5
            ↓
Trang giới thiệu bài luyện
            ↓
Đăng nhập
            ↓
Tạo attempt
            ↓
Làm bài và autosave
            ↓
Xem kết quả
            ↓
Lưu từ sai và ôn tập
```

Nội dung công khai MVP:

- Trang chủ.
- TOEIC hub.
- Một trang TOEIC Part 5.
- Khoảng năm bài hướng dẫn chất lượng.
- Khoảng ba trang giới thiệu bộ đề.
- Khoảng 50–100 trang từ vựng hoàn chỉnh.
- Một luồng làm bài hoàn chỉnh.
- Một luồng flashcard và kiểm tra từ hoàn chỉnh.

Sau khi luồng này ổn định mới mở rộng đồng loạt sang IELTS và các Part còn lại.

## 21. Definition of Done cho một public page

Một trang công khai chỉ được coi là hoàn thành khi:

- [ ] Trả về HTTP 200.
- [ ] Nội dung chính có trong HTML ban đầu.
- [ ] Có đúng một H1.
- [ ] Có title và description riêng.
- [ ] Có self-canonical chính xác.
- [ ] Có JSON-LD phù hợp và khớp nội dung nhìn thấy.
- [ ] Xuất hiện đúng một lần trong sitemap phù hợp.
- [ ] Có ít nhất một internal link dẫn tới.
- [ ] Không chứa dữ liệu cá nhân hoặc đáp án ngoài phạm vi cho phép.
- [ ] Dùng tốt trên mobile và desktop.
- [ ] Nội dung chính đọc được khi JavaScript không chạy.
- [ ] Không chặn OAI-SearchBot theo chính sách đã duyệt.
- [ ] Đạt yêu cầu accessibility của dự án.
- [ ] Không gây lỗi nghiêm trọng cho Core Web Vitals.
- [ ] Có tác giả/người kiểm duyệt và ngày cập nhật khi là nội dung biên tập.
- [ ] Đã được kiểm tra quyền sử dụng nội dung.

## 22. Checklist trước khi phát hành production

### Nội dung và URL

- [ ] Không còn public route sử dụng hash.
- [ ] Mọi public URL dùng HTTPS và domain chính thức.
- [ ] Redirect cũ hoạt động và không tạo vòng lặp.
- [ ] Không có trang mồ côi.
- [ ] Không có nội dung placeholder hoặc dữ liệu mẫu.

### Metadata và schema

- [ ] Title, description, H1 và canonical không bị trùng ngoài chủ ý.
- [ ] Root layout dùng `lang="vi"`.
- [ ] Open Graph image tải được.
- [ ] JSON-LD hợp lệ và khớp nội dung.
- [ ] Không khai báo schema sai loại sản phẩm.

### Crawl và index

- [ ] `robots.txt` đúng môi trường production.
- [ ] OAI-SearchBot được phép truy cập public pages.
- [ ] Chính sách GPTBot đúng quyết định của dự án.
- [ ] Sitemap chỉ chứa URL canonical trả HTTP 200.
- [ ] Private routes không nằm trong sitemap.
- [ ] CDN/WAF không vô tình chặn crawler chính thức.

### Bảo mật và riêng tư

- [ ] Trang attempt, result, vocabulary cá nhân và profile yêu cầu đăng nhập.
- [ ] Admin ETL yêu cầu quyền Admin ở server.
- [ ] Không cache công khai dữ liệu người dùng.
- [ ] Analytics không ghi đáp án hoặc nội dung nhạy cảm.
- [ ] `robots.txt` không được dùng thay cho xác thực.

### Chất lượng

- [ ] Playwright desktop/mobile đạt.
- [ ] Lighthouse CI không có lỗi nghiêm trọng.
- [ ] Không có broken internal links.
- [ ] Không có hydration error.
- [ ] Font tiếng Việt hiển thị đúng trên các trình duyệt chính.
- [ ] Hover, focus, active và disabled state đầy đủ.
- [ ] Motion có phương án giảm chuyển động.

## 23. Các quyết định cần ghi lại khi thay đổi

Mỗi thay đổi lớn sau đây cần có ghi chú quyết định hoặc cập nhật tài liệu này:

- Thay framework hoặc chế độ deploy.
- Thay chiến lược SSR/ISR.
- Thay nguồn nội dung từ MDX sang CMS hoặc ngược lại.
- Mở hoặc đóng quyền truy cập cho GPTBot.
- Đổi cấu trúc URL hoặc slug.
- Bổ sung ngôn ngữ mới.
- Cho phép lập chỉ mục một nhóm trang hiện đang riêng tư.
- Thay quy tắc canonical hoặc sitemap.
- Tạo nội dung tự động ở quy mô lớn.

Mỗi quyết định cần nêu rõ:

1. Vấn đề cần giải quyết.
2. Các lựa chọn đã xem xét.
3. Quyết định cuối cùng.
4. Ảnh hưởng đến URL, index, dữ liệu và người dùng.
5. Kế hoạch migration và rollback.

## 24. Tài liệu chính thức tham khảo

- [OpenAI crawlers](https://developers.openai.com/api/docs/bots)
- [ChatGPT Search – Publishers and developers](https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt)
- [Google JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google robots meta tag](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)
- [Google structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)
- [Next.js metadata conventions](https://nextjs.org/docs/app/api-reference/file-conventions/metadata)
- [Next.js sitemap convention](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap)
- [Core Web Vitals](https://web.dev/articles/vitals)

---

## 25. Tuyên bố hoàn thành cấp dự án

Phần frontend được xem là đạt mục tiêu **Search-ready** khi:

1. Public Search Surface trả về HTML đầy đủ và ổn định.
2. Googlebot và OAI-SearchBot truy cập được nội dung công khai theo chính sách.
3. Private Learning App không làm lộ hoặc lập chỉ mục dữ liệu cá nhân.
4. URL, metadata, canonical, JSON-LD và sitemap nhất quán.
5. Luồng từ tìm kiếm đến làm bài và học từ hoạt động xuyên suốt.
6. Hiệu năng, accessibility và responsive đạt tiêu chí đã chốt.
7. Hệ thống có kiểm thử và theo dõi sau phát hành.
8. Nhóm phát triển có thể xuất bản nội dung mới mà không phá vỡ các quy tắc trên.

Tài liệu này không cam kết thứ hạng tìm kiếm hoặc việc nội dung chắc chắn được ChatGPT trích dẫn. Nó xác định nền tảng kỹ thuật và quy trình cần thiết để các hệ thống tìm kiếm có thể truy cập, hiểu và đánh giá nội dung DailyEnglish một cách thuận lợi nhất.
