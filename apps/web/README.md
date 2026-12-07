# DailyEnglish Web

Frontend production của DailyEnglish, được chuyển từ prototype tĩnh sang Next.js App Router.

Khuyến nghị dùng Node.js 24 LTS hoặc Node.js 26 trở lên. Node.js 25 vẫn build được trong lần kiểm tra hiện tại nhưng không thuộc dải engine của một số công cụ phát triển.

## Chạy local

Có thể khởi động cả Next.js, API và PostgreSQL bằng một lệnh trong [hướng dẫn Docker Compose](../../backend/README.md#chạy-bằng-docker-compose). Các lệnh dưới đây chạy Next.js trực tiếp trên máy.

```bash
npm install
copy .env.example .env.local
npm run dev
```

Mở `http://localhost:3000`.

### Xác thực thật trên localhost

Chạy PostgreSQL, migration, seed và ASP.NET Core theo [README backend](../../backend/README.md). Tệp `.env.example` có sẵn các giá trị local sau. Nếu đã có `.env.local`, thêm chúng vào tệp hiện tại rồi khởi động lại Next.js.

```dotenv
DAILYENGLISH_AUTH_MODE=backend
BACKEND_API_ORIGIN=http://localhost:5000
AUTH_FRONTEND_ORIGIN=http://localhost:3000
NEXT_PUBLIC_USE_API_MOCKS=true
```

Đăng ký, đăng nhập, phiên, quyền Admin, làm bài TOEIC Part 5, thư viện TOEIC, kiểm tra từ và Tiến bộ dùng PostgreSQL qua ASP.NET Core. Đề luyện ngoài Part 5, từ vựng IELTS và job ETL tiếp tục dùng mock theo tài khoản. Tài khoản kiểm thử nằm trong [README backend](../../backend/README.md#kiểm-thử-b1-trên-giao-diện).

### Tìm tệp theo màn hình

| Màn hình | Tệp chỉnh sửa |
| --- | --- |
| Trang chủ | [HomeScreen.js](src/features/demo/screens/HomeScreen.js) |
| Luyện đề và hộp đặt target | [PracticeScreen.js](src/features/demo/screens/PracticeScreen.js) |
| Làm bài Reading và Listening | [ReadingScreen.ts](src/features/demo/screens/ReadingScreen.ts), [ListeningScreen.ts](src/features/demo/screens/ListeningScreen.ts). Khung câu hỏi và nút làm bài dùng chung trong [AttemptScreen.ts](src/features/demo/screens/AttemptScreen.ts). |
| Kết quả và Câu sai | [ResultsScreen.ts](src/features/demo/screens/ResultsScreen.ts), [MistakesScreen.ts](src/features/demo/screens/MistakesScreen.ts) |
| Chọn bộ từ và thư viện TOEIC/IELTS | [VocabularyScreen.js](src/features/demo/screens/VocabularyScreen.js), [VocabularyLibraryScreen.ts](src/features/demo/screens/VocabularyLibraryScreen.ts). Hai thư viện dùng cùng cấu trúc theo kỳ thi. |
| Flashcard và kiểm tra nhanh | [FlashcardsScreen.ts](src/features/demo/screens/FlashcardsScreen.ts), [VocabularyQuizScreen.ts](src/features/demo/screens/VocabularyQuizScreen.ts) |
| Hồ sơ, Lumi, Bảng xếp hạng | [ProfileScreen.ts](src/features/demo/screens/ProfileScreen.ts), [LumiScreen.ts](src/features/demo/screens/LumiScreen.ts), [LeaderboardScreen.ts](src/features/demo/screens/LeaderboardScreen.ts) |
| Admin ETL | [AdminEtlScreen.ts](src/features/demo/screens/AdminEtlScreen.ts) |
| Đăng nhập và Đăng ký | [LoginScreen.tsx](src/features/auth/LoginScreen.tsx), [RegisterScreen.tsx](src/features/auth/RegisterScreen.tsx). CSS chung trong [Auth.module.css](src/features/auth/Auth.module.css). |

### Tìm CSS theo màn hình

| Màn hình | CSS cần mở |
| --- | --- |
| Trang chủ | [home/layout.css](src/features/demo/styles/home/layout.css) và [home/card-alignment.css](src/features/demo/styles/home/card-alignment.css) |
| Luyện đề và đặt target | [practice/library.css](src/features/demo/styles/practice/library.css) và [practice/setup-dialog.css](src/features/demo/styles/practice/setup-dialog.css) |
| Reading và Listening | [attempts/reading.css](src/features/demo/styles/attempts/reading.css) và [attempts/listening.css](src/features/demo/styles/attempts/listening.css). Khung bài và câu hỏi dùng chung trong [attempts/runner.css](src/features/demo/styles/attempts/runner.css) và [attempts/questions.css](src/features/demo/styles/attempts/questions.css). |
| Kết quả và Câu sai | [results/breakdown.css](src/features/demo/styles/results/breakdown.css), [results/ielts-theme.css](src/features/demo/styles/results/ielts-theme.css) và [mistakes/review.css](src/features/demo/styles/mistakes/review.css) |
| Trang chọn bộ từ | [vocabulary/hub-cards.css](src/features/demo/styles/vocabulary/hub-cards.css) và [vocabulary/hub-layout.css](src/features/demo/styles/vocabulary/hub-layout.css) |
| Thư viện từ TOEIC và IELTS | [vocabulary/library.css](src/features/demo/styles/vocabulary/library.css), [vocabulary/theme.css](src/features/demo/styles/vocabulary/theme.css), [vocabulary/responsive.css](src/features/demo/styles/vocabulary/responsive.css) và [vocabulary/mock-library.css](src/features/demo/styles/vocabulary/mock-library.css) |
| Flashcard và kiểm tra nhanh | [flashcards/base.css](src/features/demo/styles/flashcards/base.css), [flashcards/flip.css](src/features/demo/styles/flashcards/flip.css) và [vocabulary-quiz/layout.css](src/features/demo/styles/vocabulary-quiz/layout.css) |
| Hồ sơ, Lumi và Xếp hạng | [profile/layout.css](src/features/demo/styles/profile/layout.css), [lumi/layout.css](src/features/demo/styles/lumi/layout.css) và [leaderboard/layout.css](src/features/demo/styles/leaderboard/layout.css) |
| Admin ETL | [admin-etl/layout.css](src/features/demo/styles/admin-etl/layout.css) và [admin-etl/reveal.css](src/features/demo/styles/admin-etl/reveal.css) |
| Đăng nhập và Đăng ký | [Auth.module.css](src/features/auth/Auth.module.css) |

- [styles.css](src/features/demo/styles.css) là tệp nạp các stylesheet theo thứ tự ghi đè hiện tại. Chỉnh quy tắc trong tệp của màn hình tương ứng và giữ thứ tự `@import` khi cần thêm tệp.
- CSS dùng chung nằm trong `src/features/demo/styles/shared`. Màu nền, font và thành phần cơ bản nằm trong [base.css](src/features/demo/styles/shared/base.css). Thanh điều hướng nằm trong [site-layout.css](src/features/demo/styles/shared/site-layout.css) và [typography-navigation.css](src/features/demo/styles/shared/typography-navigation.css). Hiệu ứng xuất hiện khi cuộn nằm trong [scroll-reveal.css](src/features/demo/styles/shared/scroll-reveal.css).
- Khi một breakpoint tác động nhiều màn, quy tắc nằm trong [responsive-base.css](src/features/demo/styles/shared/responsive-base.css), [responsive-layout.css](src/features/demo/styles/shared/responsive-layout.css) hoặc [responsive-motion.css](src/features/demo/styles/shared/responsive-motion.css).
- [view-chrome.js](src/features/demo/view-chrome.js) chứa header, footer và thanh điều hướng dùng chung. [scroll-effects.js](src/features/demo/scroll-effects.js) điều khiển hiệu ứng cuộn. [app.js](src/features/demo/app.js) nối các màn với Next.js.
- Giữ `npm run dev` chạy. Next.js tự cập nhật giao diện khi lưu tệp. `apps/web` có đủ mã giao diện và tài nguyên để chạy độc lập.

### Tìm dữ liệu và xử lý mock

| Nhóm | Dữ liệu mẫu | Xử lý chức năng |
| --- | --- | --- |
| Luyện đề | [catalog.js](src/features/demo/mock/practice/catalog.js) cho danh sách đề, [questions.ts](src/features/demo/mock/practice/questions.ts) cho câu hỏi và [attempts.ts](src/features/demo/mock/practice/attempts.ts) cho bài làm có sẵn | [practice/runtime.ts](src/features/demo/mock/practice/runtime.ts) cho đánh dấu đề, mở bài, đồng hồ, nộp bài, câu sai và luyện lại. Quy tắc chấm và cộng XP ở `attempts.ts`. |
| Từ vựng | [vocabulary/data.ts](src/features/demo/mock/vocabulary/data.ts) cho danh sách từ và lựa chọn kiểm tra | [vocabulary/runtime.ts](src/features/demo/mock/vocabulary/runtime.ts) cho lưu từ, bộ lọc, flashcard và cập nhật trạng thái ghi nhớ |
| Hồ sơ, Lumi và Xếp hạng | [profile/data.ts](src/features/demo/mock/profile/data.ts) cho mục tiêu ban đầu, vật phẩm và người học mẫu | [profile/runtime.ts](src/features/demo/mock/profile/runtime.ts) cho sửa hồ sơ, mục tiêu, lịch sử, trang bị và bộ lọc xếp hạng |
| Admin ETL | [etl/data.ts](src/features/demo/mock/etl/data.ts) cho job có sẵn và thời gian chuyển trạng thái | [etl/runtime.ts](src/features/demo/mock/etl/runtime.ts) cho tạo job, cập nhật trạng thái và mở log |

[mock-runtime.ts](src/features/demo/mock-runtime.ts) kết nối các nhóm với màn hình. [mock/store.ts](src/features/demo/mock/store.ts) lưu chung dữ liệu của mỗi tài khoản trên trình duyệt. [mock/speech.ts](src/features/demo/mock/speech.ts) dùng chung cho audio bài nghe và phát âm từ.

### Kiểm thử FE với dữ liệu giả

- Để chạy demo độc lập với backend, đặt `DAILYENGLISH_AUTH_MODE=mock` trong `.env.local`, giữ `NEXT_PUBLIC_USE_API_MOCKS=true` và khởi động lại `npm run dev`.
- Học viên dùng email mẫu như `hocvien@example.test` và mật khẩu từ 8 ký tự. Quản trị dùng `admin@dailyenglish.local` và mật khẩu mẫu từ 8 ký tự. Nút Google có kịch bản local mô phỏng nếu chưa cấu hình OAuth.
- Vào Luyện đề, chọn TOEIC Part 5, chọn Business Travel hoặc Office Policy, đặt target rồi làm bài. Tải lại trang để thử phục hồi đáp án. Sau khi nộp, mở Câu sai, lưu từ và kiểm tra Từ vựng/Tiến bộ.
- Có đề mẫu Reading/Listening cho cả hai kỳ thi. Câu hỏi được rút gọn, audio và phát âm dùng chức năng đọc của trình duyệt.
- Hồ sơ, flashcard, bài kiểm tra từ, Lumi, bảng xếp hạng, thông báo và ETL đều có dữ liệu mẫu. ETL có kịch bản chạy thành công và báo lỗi, không gọi connector thật.
- Thay đổi được lưu trong localStorage theo tài khoản mẫu và origin trình duyệt. Dùng email mẫu khác để bắt đầu từ dữ liệu mặc định. Kiểm thử dev bằng `npm run dev`, vì đăng nhập giả chỉ bật ở local development.
- Đợt kiểm thử này chạy độc lập với ASP.NET Core và Orval. Phần OpenAPI dành cho đợt kết nối backend.

## Google OAuth ở local và trên Vercel

Phần này dành cho cấu hình Auth.js riêng của demo. Chế độ xác thực ASP.NET Core ở B1 chưa bật Google. Tích hợp Google với tài khoản backend thuộc B5.

1. Tạo OAuth client loại **Web application** trong Google Cloud và cấu hình đối tượng được phép đăng nhập. Nếu ứng dụng Google đang ở chế độ Testing, thêm email kiểm thử vào danh sách test users.
2. Thêm đúng callback `http://localhost:3000/api/auth/callback/google` cho local hoặc `https://<domain>/api/auth/callback/google` cho môi trường triển khai. Dùng domain cố định cho preview nếu cần kiểm thử Google trên Vercel.
3. Đặt `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` và `AUTH_SECRET` trong `.env.local` hoặc trong Environment Variables của Vercel. Dùng secret ngẫu nhiên, chẳng hạn sinh bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Đặt `AUTH_URL` thành origin ứng dụng tương ứng với callback. Khởi động lại local hoặc redeploy trên Vercel sau khi sửa biến.

Google cấp phiên học viên qua Auth.js. Người dùng mới bắt đầu từ 0 XP và 0 ngày. Hồ sơ và tiến bộ dài hạn cần dữ liệu từ API ASP.NET Core.

## Kiểm tra

```bash
npm run check
npm run build
```

## Trạng thái tích hợp

- Production build local: kiểm tra bằng `npm run build`.
- Luồng Part 5 với mock: chạy bằng bộ câu hỏi và lưu trữ trình duyệt. Chấm theo số câu đúng của đề mẫu.
- Luồng Part 5 với API thật: B3 đã kiểm thử từ chọn đề và nộp bài đến lưu từ, kiểm tra từ và xem lịch sử cùng XP. [Kiểm thử B3](../../backend/README.md#kiểm-thử-b3).

Không sửa thủ công thư mục `src/shared/api/generated`. Chạy `npm run api:generate` sau khi OpenAPI thay đổi.
