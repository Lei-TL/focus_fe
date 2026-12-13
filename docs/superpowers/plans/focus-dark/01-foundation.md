# Nền giao diện, cây và phiên đầu · Implementation Plan

> **For agentic workers** — Dùng `subagent-driven-development` khi anh giao triển khai. Làm từng mục `- [ ]` và review theo [kế hoạch tổng](../2026-12-13-focus-dark-mode.md).

**Goal** — Kiểm tra mức độ giống bản phác ngay trên app, sau đó cho phép vào và trở lại một phiên thật.

**Architecture** — Dùng chung màu theo vai trò và một cảnh cây với hai tỷ lệ khung hình. Đồng hồ và điều hướng tiếp tục đọc SessionProvider.

**Tech Stack** — Expo SDK 58, React Native 0.88, Expo Router, TypeScript, Jest và React Native Testing Library. Skia, CanvasKit và SVG.

**Spec** — [Thiết kế và mã 27 khung](../../../design/FOCUS_DARK_MODE.md).

## Global Constraints

Áp dụng các ràng buộc của [kế hoạch tổng](../2026-12-13-focus-dark-mode.md#global-constraints). Kế hoạch và A, B, C đã được duyệt. Đã triển khai tới DM08. Mốc 1 và 2 đạt trên Expo Web. Các bước cần máy thật còn để mở.

Đường dẫn tương đối từ Focus_Fe. `src/app` chỉ chứa route. Ký hiệu `{A,B}` liệt kê file cùng thư mục. Với task có mã, viết ca đỏ trước, xác nhận đúng nguyên nhân, sửa tối thiểu, chạy lại chính lệnh kiểm thử tới khi đạt. Chạy `npm run typecheck` và `.\node_modules\.bin\eslint.cmd src` trước khi bàn giao. Mỗi màn cần ảnh 390×844 và kiểm tra 320×568, 360×640, bàn phím, cỡ chữ lớn, đọc màn hình. Chỉ stage đúng file thuộc task. Không tự nhận các thay đổi sẵn có.

## Review Focus

Đối chiếu [5 tình huống xuyên suốt](../2026-12-13-focus-dark-mode.md#review-focus) và ca kiểm thử của từng task. Khi giao việc, gửi kèm đúng khung, đầu vào từ task trước và phần mã còn dở.

### Kết quả mốc 1 ngày 13/12/2026

- Bản Expo Web đã được kiểm tra độc lập với dữ liệu mẫu ở 320×568, 360×640 và 390×844. TypeScript và ESLint đạt. Jest đạt 598/598 trên 63 bộ, Node đạt 3/3 bài đồ họa.
- DM01 lưu 204 file nền, gồm 62 file ngoài Git. Bản đối chiếu dùng Expo export và máy chủ riêng trên loopback. Hai bước dựng lại đầy đủ từ bản sao và chạy máy chủ phát triển bên dưới còn mở. Cần giữ phần thay đổi đã có ở hai repo.
- DM02 `235d22b` đặt màu tối trước khi React tải trên web. Chưa xác nhận khởi động lạnh, bàn phím và đọc màn hình trên thiết bị thật. Giao diện chọn chế độ thuộc DM05.
- DM03 `d002f58` dùng ba tranh gốc cho cửa sổ và bàn, hai lượt vẽ chậu và bộ lá. Cọc được vẽ trong Skia.
- DM04 `4430be7` chứa bộ dựng cây. Phần ghép vào 12 file đã có thay đổi từ trước được kiểm tra trên thư mục làm việc, giữ riêng dưới dạng bản vá trên nền DM01. Chỉ checkout commit này chưa có đủ nguồn chạy app. Khung 03B vẫn đếm ngược và 05A giữ năm tab. Việc thay đổi điều hướng, đồng hồ và chạm chọn lá lần lượt thuộc DM05, DM08 và DM21.

### DM01 · Xác nhận phiên bản có thể chạy lại

**Đầu vào** — Điểm bắt đầu sau khi anh giao việc. Người điều phối và người kiểm tra làm việc ở chế độ chỉ đọc với mã có sẵn.

**File** — Đối chiếu `package.json`, `pnpm-lock.yaml`, `scripts/gen-api.mjs`, `src/core/api/generated/schema.d.ts`, `assets/tree/`, `src/components/{garden,focus}/`, `src/domain/monthly-tree-engine.ts`, `src/services/monthly-tree-service.ts`, `src/app/garden-sessions.tsx` và `../Focus_Be/contracts/openapi.json`.

**Hợp đồng** — Bàn giao mã commit hai repo, danh sách chênh lệch cần thiết, SHA-256 schema và tranh, môi trường chạy, ảnh 02A/03B/05A hiện tại và kết quả kiểm tra nền.

- [x] So sánh file phụ thuộc của app đang chạy với `git ls-files`. Chỉ ra chính xác file chưa được theo dõi mà thiếu nó thì bản dựng không chạy.
- [x] Chạy `git status --short --untracked-files=normal`. Đối chiếu cả hai repo với danh sách trên. Ghi riêng lỗi nền và phần của lượt trước.
- [ ] Dùng bản sao kiểm tra tách biệt với các file cần thiết đã nhận diện, loại bí mật và cache. Xác nhận cách tích hợp phần còn dở với chủ sở hữu trước khi sửa file chồng lấn. Không tự gom chúng vào commit.
- [ ] Trong bản kiểm tra đã chuẩn bị thư viện theo lockfile, chạy `npm run setup:skia-web`, `npm run typecheck`, `.\node_modules\.bin\eslint.cmd src`, `npm run web`. Mở được ba màn, lưu ảnh và chỉ rõ khả năng dựng từ Git riêng biệt. Nếu còn thiếu nguồn bắt buộc, báo BLOCKED cho phần phụ thuộc.
- [x] Gửi biên bản cùng bằng chứng cho reviewer, ghi rõ phần chưa xác minh. Không tạo commit rỗng.

### DM02 · Nền tối và thành phần dùng chung

**Đầu vào** — DM01 · FE. Lựa chọn Theo hệ thống phụ thuộc mục A.

**File** — Đổi `app.json`, `src/app/_layout.tsx`, `src/theme/tokens.ts`, `src/components/layout/Screen.tsx`, `src/components/ui/{Button,TextField,BottomSheet,ConfirmDialog}.tsx`. Tạo `src/theme/{theme-context.tsx,theme-context.test.tsx}`.

**Hợp đồng** — `useAppTheme() → {mode, colors, setMode}` với `mode` là `dark` hoặc `system`. Màu theo vai trò nền, bề mặt, chữ, viền, hành động, cảnh báo và lỗi. Bắt đầu so màu với nền đề xuất `#0B192D`, chỉnh từ ảnh thiết bị.

- [x] Viết `startsDarkOnLightDevice` và `keyboardAndLargeType`. Máy sáng, cài lần đầu vẫn tối. Bảng trượt trên 320×568, chữ lớn vẫn giữ lối đóng và nút lưu.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="theme-context"`. Mong đợi đỏ vì thiếu nguồn theme và màu đang cố định.
- [x] Áp dụng nền tối ngay từ khi nạp font, đồng bộ thanh trạng thái và điều hướng, giữ kiểu sáng khi người dùng chọn theo hệ thống sáng. Đưa màu phụ thuộc theme khỏi style khởi tạo cố định. Chuẩn hóa trạng thái nhấn, tải, lỗi và vô hiệu hóa.
- [ ] Chạy lại test. Chụp lúc khởi động lạnh và đổi theme, không lóe trang trắng. Đề xuất kiểm tra tương phản chữ thường ≥ 4,5:1 và vùng chạm tối thiểu 44×44 đơn vị logic.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: make dark mode the default across shared controls` và bàn giao review.

### DM03 · Tách tranh đêm thành các lớp có thể tái sử dụng

**Đầu vào** — DM01 · đồ họa. Dùng các bảng 01, 03, 04, 05 và 09 có mã băm trong đặc tả.

**File** — Tạo `assets/tree/night/{window,desk,pot-back,pot-front,stake}.png`, bộ ảnh lá cắt nền tại `assets/tree/night/leaves/`, `src/components/garden/{night-assets.ts,night-assets.test.ts}`. Giữ nguyên bộ ảnh đang dùng đến khi kiểm tra xong.

**Hợp đồng** — `nightAssets` nêu nguồn ảnh, kích thước gốc, tâm chậu, đường đất, điểm gắn cuống theo hệ tọa độ chuẩn hóa. Tách vùng tán chuyển động khỏi tranh nền.

- [x] Viết `loadsNightLayers` kiểm tra đủ 5 lớp, biến thể lá theo 9 loại việc, điểm gắn trong khoảng [0,1]. Thiếu ảnh phải có đường dự phòng.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="night-assets"`. Mong đợi đỏ khi thiếu lớp hoặc không khai báo điểm gắn.
- [x] Dựng lại lớp nền cửa sổ và bàn không có chữ hay cây vẽ chết. Tách miệng chậu trước sau, cọc và bộ lá có gân, mép, vùng sáng và bóng. Ghi nguồn, kích thước và dung lượng từng lớp.
- [x] Chạy lại test, kê các lớp trên cả nền sáng và tối để xem viền alpha. Kiểm tra không dính chữ, không lặp bóng và xếp đúng thân sau vành trước của chậu.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: add layered night artwork for the growing vine` và bàn giao review.

### DM04 · Đối chiếu cảnh sống ở Tập trung và Vườn

**Đầu vào** — DM02 + DM03 · đồ họa và FE · kiểm tra sớm 03B, 05A. DM08 và DM21 nghiệm thu đầy đủ thao tác.

**File** — Đổi `src/components/garden/{SkiaTreeCanvas.tsx,skia-tree-scene.ts,skia-vine-leaf-art.ts,vine-render-layout.ts,GardenTreeScene.tsx}`, `src/components/focus/{FocusMonthScene.tsx,ActiveGrowthCanvas.tsx}` và khung hiển thị trong `src/app/(tabs)/{focus,garden}.tsx`. Test `skia-tree-scene.test.ts` và `FocusMonthScene.test.tsx` cùng thư mục.

**Hợp đồng** — Đọc `src/domain/monthly-tree-engine.ts`, `vine-lsystem.ts` và `vine-tree-scene.ts`. Dùng cùng hình học từ seed, tháng, phiên bản, snapshot và gió. `sceneMode` gồm `focus` và `garden`. Lá tạm lấy tiến độ và bám vào điểm mọc, tách khỏi dữ liệu tháng.

- [x] Thêm `sameSeedSameVine`, `fiveGrowthStages`, `temporaryLeafFollowsStem`. Đối chiếu 0,349 / 0,35 / 0,799 / 0,8 với ngưỡng của app. Không đem ngưỡng 0,55 từ bản thử sang.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="skia-tree-scene|FocusMonthScene|active-growth-geometry|vine-lsystem"`. Ghi lại chênh lệch của ảnh cũ, vị trí lá tạm và thiếu lớp mới.
- [x] Gắn lớp DM03 vào cảnh, giữ L-System, năm dáng, chất lượng, lá úa, loại việc và thứ tự che khuất. Cùng tỷ lệ chậu và đường đất, thay khung nhìn cho mầm nhỏ. Cảnh thấp ưu tiên đồng hồ. Giữ SVG khi thiếu tài nguyên hoặc WebGL.
- [x] Chạy lại test. Giao bảng 5 dáng cùng seed từ mầm tới trưởng thành và ảnh thật 03B / 05A cạnh tranh, video gió bật/tắt. Kiểm tra cuống nối liên tục ở biên dao động. Tách sai khác hình ảnh khỏi thao tác sẽ làm sau.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: grow the monthly vine in the night window scene` và bàn giao review.

### Kết quả mốc 2 ngày 13/12/2026

- DM05 `d165c3d`, DM06 `d0f5acb`, DM07 `d380237`, DM08 `43b6007`. Đã kiểm tra trên bản tích hợp cùng phần cục bộ DM01–04. Có 7 tệp chồng thay đổi cũ, giữ phần ghép tại `.codex_tmp/dm05-08-integration.patch`. Checkout Git riêng vẫn thiếu nguồn chạy.
- Tạo tài khoản, đăng nhập và tạo việc qua API thật trên máy. Đặt 25 phút, thu gọn, đổi tab, mở lại cùng phiên, kết thúc sớm ở 14 phút 44 giây. M4 ghi 13 phút 07 giây được tính, chất lượng 96%, có cờ thiếu tín hiệu định kỳ. Vườn hiển thị 1 lá đang chờ công việc đóng. Tài khoản thứ hai mặc định 50 phút, hủy phiên ghi 0 tăng trưởng.
- Đã sửa và kiểm tra lại màu chữ nền sáng, vị trí lỗi email, thử lại việc từng đóng, chọn việc ngoài trang đầu và lời nhắc ở Vườn khi đang chạy. TypeScript, ESLint, 667/667 kiểm thử trên 69 bộ và đồ họa 3/3 đạt. Expo đã đóng gói cho Web, Android và iOS. Chưa xác minh trên thiết bị thật.

### DM05 · Bốn tab, Hồ sơ và tùy chọn

**Đầu vào** — DM04 và mục A · FE · 07C.

**File** — Đổi `src/app/{_layout,index}.tsx`, `src/app/(tabs)/_layout.tsx`, chuyển `src/app/(tabs)/profile.tsx` sang `src/app/profile.tsx` sau guard, thêm avatar tại `src/app/(tabs)/tasks/index.tsx`. Đổi `src/services/duration-preference.ts`, tạo `src/services/display-preferences.ts`, `src/__tests__/app/profile.test.tsx`.

**Hợp đồng** — `readPreferences(userId: string)` trả theme, thời lượng người dùng chọn, gió và giảm chuyển động. Ưu tiên phút chọn cho phiên → cài đặt riêng trên máy → lần start thành công gần nhất của tài khoản → hồ sơ → 50. Dữ liệu cũ không định danh không gán sang tài khoản mới.

- [x] Viết `fourTabsAndProtectedProfile`, `switchAccountDuringRead`, `systemReduceMotionWins`. User A chọn 25, B mặc định 50. Trả chậm A không đổi màn B.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="profile|duration-preference"`. Mong đợi đỏ vì còn tab thứ năm và khóa phút chung.
- [x] Dùng đường dẫn tabs cũ với nhãn trong đặc tả. Chuyển liên kết Hồ sơ sang avatar. Hiển thị múi giờ tài khoản chỉ đọc. Kết hợp giảm chuyển động của máy hoặc của app trước khi áp dụng lựa chọn gió. Giữ retry đăng xuất và xóa trạng thái phiên đúng tài khoản.
- [x] Chạy lại test và mở lại app, kiểm tra liên kết cũ, back, đổi tài khoản, mất kết nối, trạng thái sáng theo hệ thống và hiệu lực tắt gió.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: simplify navigation and scope preferences to each account` và bàn giao review.

### DM06 · Chào mừng, đăng ký và đăng nhập

**Đầu vào** — DM05 · FE · 01A, 01B, 08A.

**File** — Tạo `src/app/(auth)/welcome.tsx` và `src/__tests__/app/(auth)/welcome.test.tsx`. Đổi `src/app/(auth)/{_layout,login,register}.tsx`, `src/app/index.tsx`, `src/components/auth/AuthScaffold.tsx`, test login và register hiện có.

**Hợp đồng** — `auth-context.tsx` vẫn quyết định đăng nhập. Khách mở welcome, đăng ký thành công đi tới đăng nhập mang theo email. Tài khoản đã vào đi thẳng Workspace hoặc luồng phục hồi hiện có.

- [x] Viết `signedInSkipsWelcome`, `registerPreservesEmailOnly`. Kiểm tra mật khẩu 11/12 ký tự, lỗi email đã dùng, màn 320×568 đang nhập.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="welcome|login|register"`. Mong đợi đỏ ở màn chào và chuyển hướng mới.
- [x] Ghép cảnh mầm cây, hai hành động vào app và biểu mẫu tối có nhãn. Giữ validation, trạng thái đang gửi và lỗi mạng có nút thử lại. Không đưa mật khẩu vào URL.
- [x] Chạy lại test. Thử đăng ký, đăng nhập, mở lại app đã có token, hết token, lỗi khi khởi tạo và đăng xuất. Đã kiểm tra bố cục web ở 320×568.
- [ ] Xác nhận bàn phím ảo không che trường đang lỗi và đọc màn hình trên thiết bị thật.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: introduce the night welcome and sign-in flow` và bàn giao review.

### DM07 · Chuẩn bị phiên và chọn thời lượng

**Đầu vào** — DM05 và mục A · FE · 03A, 08C. Dùng việc hiện có đến DM16.

**File** — Đổi `src/components/sessions/StartSessionPanel.tsx`, `src/app/(tabs)/focus.tsx`, `src/services/session-time.ts`. Tạo `src/components/sessions/DurationSheet.tsx`. Test `StartSessionPanel.test.tsx`, `src/services/session-time.test.ts`.

**Hợp đồng** — `DurationSheet({minutes, onApply, onDismiss})` trả số phút nguyên. `minutesToPlannedSeconds` chỉ dùng khi gọi `start(input: StartSessionInput)`.

- [x] Viết `applyDoesNotStart`, `cancelKeepsSelection` và ca 14, 15, 25, 50, 90, 91. Với 50, kỳ vọng đúng 3000 giây khi bấm bắt đầu.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="StartSessionPanel|session-time"`. Mong đợi đỏ khi chưa có sheet, chưa tách Áp dụng khỏi Bắt đầu.
- [x] Đặt 25/50/90 và tùy chỉnh 15–90. Báo lỗi giá trị nhập sai. Giữ số phút khi đổi việc. Chặn thao tác kép, việc đã đóng, đang phục hồi hoặc đã có phiên.
- [x] Chạy lại test, thử chuyển việc, hủy sheet, start lỗi và 409. Chỉ nhớ thời lượng sau lần start thành công.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: separate duration selection from starting a session` và bàn giao review.

### DM08 · Đồng hồ, thu gọn và trở lại phiên

**Đầu vào** — DM07 và mục A · FE · 03B, 07A, 07B.

**File** — Đổi `src/app/(tabs)/focus.tsx`, `src/app/(tabs)/_layout.tsx`, `src/context/session-context.tsx`. Tạo `src/components/sessions/RunningSessionBar.tsx`. Test `src/__tests__/app/(tabs)/focus.test.tsx` và `src/context/session-context.test.tsx`.

**Hợp đồng** — `computeSessionTiming(anchor, deviceNowMs)` trả `elapsedSeconds`, `remainingSeconds` và `overtimeSeconds`. Thanh thu gọn dùng cùng state, `resume`, `checkCurrent` và ID từ provider.

- [x] Viết `resumeDoesNotCreateSecondSession`, `elapsedSurvivesBackground`. Kiểm tra 32:18, 32:24 → 32:25, 50:00 và 50:01. Kỳ vọng 0 lệnh end khi chạm mục tiêu.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="focus.test|session-context|session-time"`. Mong đợi đỏ ở cách đếm ngược cũ và thiếu thanh thu gọn.
- [x] Hiển thị thời gian trôi qua từ mốc server kèm mục tiêu và trạng thái vượt. Chỉ một nguồn heartbeat, cảnh báo, trạng thái và bộ đếm. Giữ logic khôi phục sau chạy nền. Thanh thu gọn không che điều hướng hoặc xuất hiện trùng trong phiên.
- [x] Chạy lại test. Ghi lại thao tác thu gọn, chuyển tab, tải lại và xác minh ID không đổi trên web. Trên màn thấp, thấy thời gian và các hành động quan trọng. Ghi nhanh hoàn thiện ở DM18.
- [ ] Khóa và mở lại máy thật, xác nhận đồng hồ, ID và thông báo khi chạy nền.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: keep the running session visible across tabs` và bàn giao review.
