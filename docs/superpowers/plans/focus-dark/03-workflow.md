# Workspace và bàn giao phiên · Implementation Plan

> **For agentic workers** — Dùng `subagent-driven-development` khi anh giao triển khai. Làm từng mục `- [ ]` và review theo [kế hoạch tổng](../2026-12-13-focus-dark-mode.md).

**Goal** — Cho người dùng mở app, làm đúng việc đang dở, ghi nhanh và có một bước cụ thể để bắt đầu lần sau.

**Architecture** — Một nguồn ngữ cảnh hiện hành trên việc và một bản ghi riêng cho từng phiên. Điều hướng không tạo phiên thứ hai. Kết quả đã chốt và thao tác lưu ghi chú có thể thử lại độc lập.

**Tech Stack** — Expo SDK 58, React Native 0.88, Expo Router, TypeScript, Jest và React Native Testing Library.

**Spec** — [Thiết kế và mã 27 khung](../../../design/FOCUS_DARK_MODE.md).

## Global Constraints

Áp dụng các ràng buộc của [kế hoạch tổng](../2026-12-13-focus-dark-mode.md#global-constraints). Mọi task đang ở trạng thái đề xuất. Tên hàm, kiểu, file mới và câu lệnh dưới đây là hướng triển khai khi được giao.

Đường dẫn tương đối từ Focus_Fe. `src/app` chỉ chứa route. Ký hiệu `{A,B}` liệt kê file cùng thư mục. Với task có mã, viết ca đỏ trước, xác nhận đúng nguyên nhân, sửa tối thiểu, chạy lại chính lệnh kiểm thử tới khi đạt. Chạy `npm run typecheck` và `.\node_modules\.bin\eslint.cmd src` trước khi bàn giao. Mỗi màn cần ảnh 390×844 và kiểm tra 320×568, 360×640, bàn phím, cỡ chữ lớn, đọc màn hình. Chỉ stage đúng file thuộc task. Không tự nhận các thay đổi sẵn có. DM15–17 sở hữu luồng việc. DM18–20 sở hữu màn Tập trung và ghi chú. Không sửa đồng thời route chung. Dùng kiểu DM14. Chỉ nhận ID nội bộ và nguồn quay về đã kiểm tra khi chuyển màn.

## Review Focus

Đối chiếu [5 tình huống xuyên suốt](../2026-12-13-focus-dark-mode.md#review-focus) và ca kiểm thử của từng task. Khi giao việc, gửi kèm đúng khung, đầu vào từ task trước và phần mã còn dở.

### DM15 · Tạo việc đầu tiên, thêm và sửa việc

**Đầu vào** — DM06 + DM07 + DM14 · FE · 01C, 08B.

**File** — Đổi `src/app/(tabs)/tasks/{new,[id]/edit}.tsx`, `src/components/work-items/WorkItemForm.tsx`, `src/services/work-item-form.ts`, `src/components/work-items/WorkItemForm.test.tsx` và `src/services/work-item-form.test.ts`.

**Hợp đồng** — `WorkItemFormValues` nhận `devContext` và phiên bản từ DM09. Giữ tên tối đa 200, mô tả 5000, đủ 9 loại việc và S/M/L/XL. Giữ mặc định Coding và M như form hiện có. Chế độ tạo đầu tiên trả ID việc cho 03A.

- [ ] Thêm `firstWorkNeedsNoGit`, `editKeepsHiddenValues`. Kiểm tra tên trống, tên dài 201 ký tự, không có dự án, tệp dài, mã tiếng Việt và thay đổi đồng thời.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="WorkItemForm|work-item-form"`. Mong đợi đỏ ở trường còn thiếu và hành động Chọn thời lượng.
- [ ] Đặt tên và loại trước, ngữ cảnh dev mở khi cần. Giữ mô tả, độ phức tạp, deadline, ước lượng và lỗi từng trường trong phần chi tiết. Lần đầu tạo thành công mới sang chọn phút. Lưu lỗi hoặc 409 giữ dữ liệu đã nhập.
- [ ] Chạy lại test. Mở bàn phím, tăng chữ, cuộn tới trường lỗi. Tạo việc không có Git, sửa bằng tài khoản khác bị từ chối, sửa lần hai không tạo bản sao.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: streamline first work creation and editing` và bàn giao review.

### DM16 · Chọn, tra cứu, xem và đóng việc

**Đầu vào** — DM15 · FE · 02B, 02C. Cả Workspace và Tập trung dùng một bộ chọn.

**File** — Tạo `src/app/(tabs)/tasks/pick.tsx` và `src/__tests__/app/(tabs)/tasks/pick.test.tsx`. Đổi `src/app/(tabs)/tasks/{_layout,[id]/index}.tsx`, `src/app/(tabs)/focus.tsx`, `src/components/work-items/WorkItemCard.tsx`, `src/hooks/{use-work-items,use-work-item-detail}.ts`, `src/__tests__/app/(tabs)/tasks/[id]/index.test.tsx`.

**Hợp đồng** — `pick` nhận `origin` là `workspace` hoặc `focus` và ID đang chọn. Khi vào từ Tất cả công việc, mở chi tiết được cả việc đã đóng hoặc lưu trữ. Khi chọn để bắt đầu phiên, chỉ trả về việc đủ điều kiện. Trả ID cho nguồn gọi sau khi chọn. `listSessionHistory` theo việc lấy lần bàn giao hoàn tất gần nhất. Dự án, nhánh và tệp có thể trống.

- [ ] Viết `olderSearchCannotReplaceNewer`, `pickPreservesMinutes` và `reopenKeepsPriorBranches`. Tìm FOC-125 ngoài trang đầu, đổi dự án trong khi đang tải.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="tasks|work-items-service"`. Kỳ vọng đỏ ở tìm theo mã, nguồn trả về và dữ liệu bàn giao.
- [ ] Nối nút chọn việc của 03A với bộ chọn này. Dùng kết quả lọc thật, giữ phân trang, trạng thái, loại và việc hiện tại. Chi tiết cho xem đủ đường dẫn dài, lần làm gần nhất, bước tiếp, chỉnh sửa, đóng và mở lại. Giữ quản lý phụ thuộc, lưu trữ, xóa và cảnh báo lỗi. Khi trạng thái đổi, làm mới các tháng liên quan.
- [ ] Thử chọn từ hai nguồn, Back, không kết quả, mất mạng, 409. Đóng việc qua hai tháng, mở lại, kiểm tra nhánh cũ còn và phiên mới vào vùng chờ. Việc không có phiên không sinh nhánh.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: let developers find and resume the right work item` và bàn giao review.

### DM17 · Workspace, hành động tiếp tục và lần trở lại

**Đầu vào** — DM08 + DM16 · FE · 02A, 04C. Kiểm lại với DM20 sau khi ghi chú được nối vào app.

**File** — Đổi `src/app/(tabs)/tasks/index.tsx`, `src/__tests__/app/(tabs)/tasks/index.test.tsx`. Tạo `src/hooks/use-workspace.ts`, `src/components/work-items/ResumeWork.tsx`.

**Hợp đồng** — `useWorkspace()` ghép `useSession()`, lựa chọn trực tiếp trong lần sử dụng này, lịch sử gần nhất theo tài khoản, chi tiết việc đang mở và thời lượng DM05. Hiển thị `done` từ phiên gần nhất, `nextAction` hiện hành từ việc.

- [ ] Viết `resumeStartsOnce`, `closedLastWorkOffersPicker`, `returnAfterLoginShowsSavedNextAction`. Đổi A → B trong khi tải. Kiểm tra chưa có việc, việc đã lưu trữ và chưa kiểm tra được phiên máy chủ.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="tasks|session-context"`. Đỏ khi còn danh sách làm màn đầu hoặc dùng duy nhất ID trong bộ nhớ.
- [ ] Khi có phiên đang chạy, ưu tiên trở lại phiên. Nếu không, dùng lựa chọn rõ ràng rồi tới việc gần nhất còn mở. Nếu không phù hợp, mở bộ chọn hoặc mời tạo việc đầu. Chỉ cho start trực tiếp sau kiểm tra phiên. Không tự chạy khi mở app.
- [ ] Chạy lại test. Sau khi lưu bàn giao hoặc sửa việc, quay về hiển thị dữ liệu mới, không lẫn tài khoản. Thử mở lại lạnh, 409 và chạm liên tiếp. Giữ đường vào Tất cả công việc và Hồ sơ.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: bring the next work step to the workspace` và bàn giao review.

### DM18 · Ghi nhanh khi đồng hồ vẫn chạy

**Đầu vào** — DM08 + DM14 + phần nối route của DM16 · FE · 03C.

**File** — Tạo `src/components/sessions/QuickNoteSheet.tsx`, `src/hooks/use-session-notes.ts` và `src/components/sessions/QuickNoteSheet.test.tsx`. Đổi `src/app/(tabs)/focus.tsx`, dùng trạng thái phiên chung trong `src/context/session-context.tsx`.

**Hợp đồng** — `useSessionNotes(userId, sessionId)` có `draft`, `save`, `saving`, `error`, `version`. Dùng `saveSessionNotes`, giữ nháp theo hai ID trong bộ nhớ ở cấp provider khi đổi tab. Không đưa nội dung vào route, log hoặc bộ nhớ dùng chung của thiết bị.

- [ ] Thêm `typingDoesNotPauseFocus`, `failedSaveKeepsText` và `lateSaveAfterLogoutIgnored`. Trong khi nhập, đồng hồ 32:18 sang 32:24, không phát thêm start hoặc end.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="QuickNoteSheet|focus.test|session-events"`. Mong đợi đỏ khi chưa có sheet và nháp theo phiên.
- [ ] Thêm hai lối Lưu và quay lại, Lưu và thu gọn. Chỉ điều hướng khi lưu thành công. Lỗi giữ nguyên nháp để thử lại. Khi xung đột hiển thị ghi chú mới và giữ bản nhập để chọn. Nếu phiên đã kết thúc, đồng bộ trạng thái trước khi cho bàn giao.
- [ ] Chạy lại test. Thử mở bàn phím, thu gọn, nhận cuộc gọi, quay lại, mất mạng và đổi tài khoản. Ghi chú không thay đổi cách ghi nhận sự kiện.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: capture quick notes without interrupting focus` và bàn giao review.

### DM19 · Kết thúc, hủy và khôi phục khi thiếu phản hồi

**Đầu vào** — DM18 · FE · 04A, 09A.

**File** — Đổi `src/context/session-context.tsx`, `src/app/(tabs)/focus.tsx`, `src/services/session-service.ts` và `src/context/session-context.test.tsx`. Tạo `src/components/sessions/EndSessionSheet.tsx`.

**Hợp đồng** — Giữ `end(reason: EndSessionReason)`, `checkCurrent`, trạng thái `idle/active/result/missing` và recovery hiện có. Bổ sung dấu kết thúc chưa xác nhận gắn với ID và ý định. Kiểm tra bằng `GET /sessions/{id}`, đối chiếu `/sessions/current` khi cần.

- [ ] Viết `endResponseLostThenReadCompleted`, `stillActiveNeedsExplicitAction` và `missingCannotCreateLeaf`. Mô phỏng server đã lưu nhưng response rớt, người dùng chạm Kiểm tra lại hai lần. Kỳ vọng đúng 1 POST end.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="session-context|session-service|focus.test"`. Mong đợi đỏ nếu chưa tách lỗi xác nhận khỏi phiên hủy.
- [ ] Chỉ hiển thị “Đã đủ 50 phút” khi đủ thời gian. Xác nhận dừng sớm và hủy riêng. Gửi sự kiện còn chờ theo luồng hiện có, khóa thao tác lặp. Mất phản hồi thì cho về Workspace với đường quay lại, giữ nháp và chặn start mới cho tới khi rõ trạng thái.
- [ ] Chạy lại test. GET trả đã đóng thì hiển thị kết quả. Còn active thì cho tiếp tục hoặc kết thúc lại có chủ ý. Với xung đột, 404, timeout và lỗi đọc, giữ lối thoát đúng trạng thái. Không tạo lá giả hoặc đổi trạng thái việc.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `fix: recover uncertain session endings without duplicate requests` và bàn giao review.

### DM20 · Kết quả M4 và bàn giao bước kế tiếp

**Đầu vào** — DM17 + DM19 · FE · 04B, 09B, 09C, xác nhận lại 04C.

**File** — Đổi `src/app/(tabs)/focus.tsx`, `src/components/sessions/SessionScoring.tsx`, `src/hooks/use-session-notes.ts`. Tạo `src/components/sessions/{SessionResult,SessionResult.test}.tsx` và `src/services/session-result.ts`.

**Hợp đồng** — `presentResult` đọc snapshot của `EndedSessionDetail` hoặc `SessionRead` từ DM14. Đưa ra tiêu đề, trạng thái lá, diễn giải thời lượng, khả năng bàn giao và đích Vườn theo `scoringLocalDate`. Gọi `dismissResult` sau khi hoàn tất hoặc người dùng chủ động bỏ nháp.

- [ ] Thêm `validZeroStillHasLeaf`, `unknownIsNotCancelled`, `noteRetryDoesNotEndAgain`. So sánh 3000/2760/2760 giây, quality 0,92 và ca 1500 giây, credited 0 khi dấu trần lần lượt là true, false và null.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="SessionResult|focus.test|session-context|tasks"`. Mong đợi đỏ nếu 0 phút bị coi như hủy hoặc ghi chú lỗi làm gửi lại end.
- [ ] Ghép kết quả và hình lá theo dữ liệu. Hiện Đã làm và Bước tiếp theo tùy chọn, dùng ghi nhanh làm gợi ý có thể sửa. Không tự chép đè. Lưu riêng, xác nhận bỏ thay đổi khi cần. Xong về Workspace, Chi tiết mở đúng ID, Xem trong Vườn tới đúng tháng khi có ngày chấm.
- [ ] Chạy lại test. Kiểm tra hợp lệ chờ nhánh, đã gắn nhánh, hủy, không hợp lệ, chưa chấm, timeout không rõ lý do và điểm bất thường. Mất mạng lúc lưu rồi thử lại. Đăng nhập lại, đối chiếu hai dòng đã lưu với 04C và không có phiên thứ hai.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: explain focus results and save the next step` và bàn giao review.
