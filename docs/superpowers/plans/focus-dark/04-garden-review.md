# Vườn, lịch sử và nghiệm thu toàn ứng dụng · Implementation Plan

> **For agentic workers** — Dùng `subagent-driven-development` khi anh giao triển khai. Làm từng mục `- [ ]` và review theo [kế hoạch tổng](../2026-12-13-focus-dark-mode.md).

**Goal** — Từ một chiếc lá người dùng có thể xem đúng phiên, quay lại nguyên vị trí và đối chiếu số phút của tuần.

**Architecture** — Giữ snapshot cây tháng tách khỏi lịch sử toàn tài khoản. Dùng chung trang chi tiết và quy tắc trình bày phiên. Đối chiếu từng khung bằng hình ảnh ứng dụng thật.

**Tech Stack** — Expo SDK 58, React Native 0.88, Expo Router, TypeScript, Jest và React Native Testing Library. Skia, SVG, PostgreSQL và bộ kiểm thử tích hợp .NET.

**Spec** — [Thiết kế và mã 27 khung](../../../design/FOCUS_DARK_MODE.md).

## Global Constraints

Áp dụng các ràng buộc của [kế hoạch tổng](../2026-12-13-focus-dark-mode.md#global-constraints). Mọi task đang ở trạng thái đề xuất. Tên hàm, kiểu, file mới và câu lệnh dưới đây là hướng triển khai khi được giao.

Đường dẫn tương đối từ Focus_Fe. `src/app` chỉ chứa route. Ký hiệu `{A,B}` liệt kê file cùng thư mục. Với task có mã, viết ca đỏ trước, xác nhận đúng nguyên nhân, sửa tối thiểu, chạy lại chính lệnh kiểm thử tới khi đạt. Chạy `npm run typecheck` và `.\node_modules\.bin\eslint.cmd src` trước khi bàn giao. Mỗi màn cần ảnh 390×844 và kiểm tra 320×568, 360×640, bàn phím, cỡ chữ lớn, đọc màn hình. Chỉ stage đúng file thuộc task. Không tự nhận các thay đổi sẵn có. Người kiểm tra ghi kết quả độc lập. Khi phát hiện lỗi, chuyển đúng task sở hữu mã để sửa và kiểm lại cả đường đi có liên quan.

## Review Focus

Đối chiếu [5 tình huống xuyên suốt](../2026-12-13-focus-dark-mode.md#review-focus) và ca kiểm thử của từng task. Khi giao việc, gửi kèm đúng khung, đầu vào từ task trước và phần mã còn dở.

### DM21 · Chạm và phóng to đúng lá trong gió

**Đầu vào** — DM04 + DM05 cho tương tác, DM14 để nhận giờ thật · FE đồ họa · 05A, 05B.

**File** — Đổi `src/app/(tabs)/garden.tsx`, `src/components/garden/{GardenTreeScene,SkiaTreePreview,SkiaTreePreview.web,SkiaTreeCanvas,TreeWind,TreeWind.web}.tsx` và `skia-tree-wind.ts` cùng thư mục. Tạo `src/components/garden/vine-hit-test.ts` và `vine-hit-test.test.ts`. Mở rộng `src/__tests__/app/(tabs)/garden.test.tsx`.

**Hợp đồng** — `SkiaTreePreviewProps` nhận ID chọn, hàm chọn lá hoặc nhóm và chính sách chuyển động. `hitTestVine` dùng cùng tọa độ đã biến đổi, tỷ lệ khung, pan/zoom, thứ tự vẽ và thời điểm gió với canvas. Khóa chọn theo ID trong snapshot thay vì chỉ số mảng.

- [ ] Viết `windHitFollowsLeaf`, `clusterNotSingleSession`, `fallbackStillSelectable`. Chạm hai biên gió, lá sát nhau, sau phóng to, vùng trống, mất WebGL. Kiểm tra trước và sau ngưỡng 40 nhóm, 100 nhánh và tháng có dữ liệu phân cụm.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="vine-hit-test|skia-tree-wind|SkiaTreePreview|garden.test"`. Mong đợi đỏ khi bản Skia chỉ vẽ và chưa trả đúng ID.
- [ ] Gắn vùng chọn theo hình học và lớp trợ năng. Chọn lá có viền hổ phách, thông tin giờ, việc, số phút và cuống chờ đúng trạng thái. Gặp nhóm thì mở đúng nhóm trong tra cứu. Tắt gió khi hệ thống yêu cầu. Giữ SVG và lối Xem phiên tháng này khi không vẽ được.
- [ ] Chạy lại test, quay video gió bật/tắt, đổi tháng, năm dáng và tán dày. Kiểm tra chọn không trượt và cụm không che nhãn. Đo khung hình, bộ nhớ, thời gian nạp và ghi thiết bị. Chỉ cho Skia mặc định trên nền tảng đã kiểm chứng.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: select moving leaves and inspect monthly growth` và bàn giao review.

### DM22 · Tra tháng và chi tiết phiên dùng chung

**Đầu vào** — DM20 + DM21 · FE · 05C, 06C.

**File** — Đổi `src/app/garden-sessions.tsx`, `src/app/session/[id].tsx`, `src/app/(tabs)/garden.tsx`, `src/services/{monthly-tree-service,monthly-tree-view}.ts`, `src/components/sessions/SessionScoring.tsx`. Test `src/__tests__/app/{garden-sessions,session/[id]}.test.tsx`.

**Hợp đồng** — Giữ `month`, ID lá hoặc nhóm, bộ lọc, điểm cuộn và khung nhìn theo nguồn trong bộ nhớ. `snapshotToken`, `nextCursor` và phiên bản dữ liệu thuộc service. Mở `session/[id]` từ kết quả, tháng, lịch sử bằng cùng ID. Ưu tiên tháng của `scoringLocalDate`.

- [ ] Viết `backRetainsMonthAndOffset`, `snapshotChangedNoMixedPages`, `qualityIsNotMinutesRatio`. Kiểm tra qua tháng, đổi múi giờ hiển thị, expired cursor, ngày chưa biết, điểm thiếu và chất lượng khác tỷ lệ phút.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="garden-sessions|monthly-tree-service|monthly-tree-view|session.*id"`. Mong đợi đỏ khi thiếu đường trở về đúng lá và chi tiết mới.
- [ ] Giữ Vườn chỉ có cây và lối tra cứu. Tải đúng tháng, giữ bộ lọc. Khi snapshot đổi, loại trang cũ và tìm lại theo ID nếu còn. Chi tiết giải thích giờ, thực, hiệu lực, được tính, điểm, tăng trưởng, cờ và ghi chú. Từ chi tiết mở thẳng lá nếu định vị được, nếu không mở tháng có giải thích. Tránh tạo vòng lặp back.
- [ ] Chạy lại test. Thử tháng trống, dữ liệu một phần, overflow, phiên bản chưa hỗ trợ, hết quyền và thiếu ngày. Đối chiếu một phiên đã chấm qua kết quả, tháng, chi tiết. Quay về đúng vị trí sau khi mở nhiều trang.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: preserve garden position across session details` và bàn giao review.

### DM23 · Tra cứu tất cả phiên từ Thống kê

**Đầu vào** — DM14 + DM22 · FE · màn phụ mở từ 06A, dùng lại 06C.

**File** — Tạo `src/app/sessions.tsx` và `src/__tests__/app/sessions.test.tsx`, `src/components/sessions/SessionRow.tsx`. Khai báo guard trong `src/app/_layout.tsx` theo cấu trúc hiện có. Dùng lại hàng hiển thị trong `src/app/garden-sessions.tsx` khi cùng dữ liệu.

**Hợp đồng** — `listSessionHistory` của DM14 nhận khoảng ngày hoặc toàn bộ, bộ lọc việc, trạng thái và cursor. Chi tiết mở bằng ID. Nguồn dữ liệu tra tháng vẫn là snapshot tháng.

- [ ] Viết `distinctRowsWhenPaging`, `latePageCannotPolluteNewFilter`, `allSessionsIncludesUnknownDates`. Thử chuyển từ một tuần qua tất cả rồi back, trả trang cũ chậm.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="sessions.test|session-history-service"`. Mong đợi đỏ vì hiện mới có tra cứu tháng.
- [ ] Thêm danh sách cuộn theo trang, lọc theo kỳ và việc, nhóm ngày chưa xác định, rỗng, tải thêm lỗi có thể thử lại. Không gán ngày máy hay trộn trạng thái hủy với phiên 0 phút hợp lệ.
- [ ] Chạy lại test. Thử hai trang thật, phiên thuộc tài khoản khác, tháng cắt tuần và quay lại đúng điểm cuộn. Khi đổi tài khoản, xóa dữ liệu trước khi hiển thị trang mới.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: browse and filter session history beyond one month` và bàn giao review.

### DM24 · Thống kê từ thời gian thực được tính

**Đầu vào** — DM23 · FE · 06A, 06B.

**File** — Đổi `src/app/(tabs)/history.tsx` và `src/app/_layout.tsx`. Tạo `src/app/stats-breakdown.tsx`, `src/components/sessions/WeeklyChart.tsx`, `src/__tests__/app/(tabs)/history.test.tsx` và `src/__tests__/app/stats-breakdown.test.tsx`. Bỏ import `src/data/sample-focus-sessions.ts` khỏi ứng dụng.

**Hợp đồng** — `getWeeklyStats(weekStart)` từ DM14 là nguồn tổng. Hai màn đồng bộ tuần bằng ngày thứ Hai dạng YYYY-MM-DD. Lối Tất cả phiên vào DM23, ngày được chọn mang bộ lọc riêng. Làm tròn sau khi cộng giây.

- [ ] Viết `weeklyTotalsAndAccessibleLabels`, `missingNotZero` và `switchWeekIgnoresLateResponse`. Kỳ vọng 4 giờ 20 phút, 7 cột 30/45/40/35/40/70/0 và hai phân bổ đều 260 phút theo đặc tả.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="history.test|stats-breakdown|session-history-service"`. Mong đợi đỏ khi còn dùng dữ liệu mẫu.
- [ ] Thay trang mẫu bằng biểu đồ có số, nhãn và cách đọc bằng trợ năng. Hiển thị đủ loại việc có dữ liệu, nhóm dự án chưa biết và chỉ báo thiếu. Thêm tuần trước, sau, điều hướng phân bổ và tra lịch sử. Không tự cộng từ một trang phiên.
- [ ] Chạy lại test, kiểm tra tuần trống, lỗi, ngày chuyển năm, hiển thị thời gian lẻ và không còn đường import mẫu trong production. Đổi tên dự án sau chấm không thay tổng cũ. So BE, FE, lịch sử và chi tiết cùng một tuần.
- [ ] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: show weekly credited time and project breakdowns` và bàn giao review.

### DM25 · Nghiệm thu tích hợp, khả năng sử dụng và hình ảnh

**Đầu vào** — DM01–24 đã qua review · reviewer độc lập với người triển khai. Không tự sửa sản phẩm khi kiểm tra.

**File** — Đối chiếu `docs/design/FOCUS_DARK_MODE.md`, 9 PNG gốc, các route trong `src/app/`, schema hai repo và bằng chứng từng task. Biên bản đề xuất `TASKS/FOCUS_DARK_REVIEW.md` theo quy ước lưu report của dự án.

**Hợp đồng** — Mỗi khung có mã, nguồn dữ liệu, thiết bị, ảnh gốc cạnh ảnh app, điểm khác, thao tác đi tới/đi về và kết quả. Phân biệt PASS, CHANGES_REQUIRED, BLOCKED và phần chưa thử. Đề xuất dừng phát hành khi luồng chính lỗi, sai điểm, mất ghi chú đã lưu hoặc lộ dữ liệu tài khoản.

- [ ] Lập ma trận 01A–09C. Chạy xuyên suốt đăng ký → tạo việc → 50 phút → ghi nhanh → thu gọn → trở lại → kết thúc → bàn giao → mở lại → Vườn → lịch sử → tuần. Lặp ca hủy, mất mạng sau end, 0 phút, dữ liệu cũ, offline, đăng xuất và chuyển tài khoản.
- [ ] Chạy `.\node_modules\.bin\jest.cmd --runInBand`. Ghi nhận lỗi và so với nền DM01. Chạy thêm `npm run typecheck`, `.\node_modules\.bin\eslint.cmd src`, `npm run export:web`, `npm run check:api` ở bản sạch và `dotnet test Tests/Focus.Tests/Focus.Tests.csproj` tại BE.
- [ ] Dùng `npm run web` và bản native phù hợp trên Android, iOS. Kiểm tra 390×844, 320×568, 360×640, chữ lớn, bàn phím, safe area, chế độ sáng theo hệ thống, gió và giảm chuyển động. Ghi rõ máy và phiên bản. Chuyển lỗi cho task sở hữu rồi chạy lại sau sửa.
- [ ] Bàn giao 27 cặp ảnh, đủ năm dáng, video gió và phiên đang chạy, thử cây dày và fallback. Có ít nhất một lượt dùng dữ liệu thật xuyên FE/BE. Đối chiếu tổng 260 phút với dữ liệu thử có kiểm soát. Không lấy ảnh web thay chứng cứ native. Chưa đủ thì báo chính xác phần còn mở để anh quyết định.
- [ ] Gửi biên bản cùng bằng chứng cho reviewer, ghi rõ phần chưa xác minh. Không tạo commit rỗng.
