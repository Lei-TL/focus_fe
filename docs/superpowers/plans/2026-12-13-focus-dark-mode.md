# Focus Dark Mode · Implementation Plan

> **For agentic workers** — Khi anh giao triển khai, dùng `subagent-driven-development` theo từng task và quy trình review của dự án. Đánh dấu `- [ ]` theo bằng chứng. Kế hoạch và ba phương án A, B, C đã được duyệt. Đã triển khai hai đợt DM01–04 và DM05–08.

**Goal** — Đưa 27 khung đã duyệt vào ứng dụng để một lập trình viên có thể tiếp tục đúng việc, tập trung, ghi lại bước kế tiếp và thấy cây tháng thay đổi theo phiên thật.

**Architecture** — Giữ Expo Router, nguồn trạng thái phiên duy nhất và cách sinh cây L-System. Dùng chung nền màu, thành phần nhập liệu và cảnh Skia giữa các màn. Mở rộng hợp đồng dữ liệu theo từng chức năng sau khi duyệt, dùng kiểu sinh từ OpenAPI.

**Tech Stack** — Expo SDK 58, React Native 0.88, TypeScript, Skia 2.14, SVG, Jest, .NET 10, FastEndpoints, EF Core, PostgreSQL.

**Spec** — [Thiết kế đã duyệt và bản đồ 27 khung](../../design/FOCUS_DARK_MODE.md) · 13/12/2026 · **Đã duyệt. Mốc 1 và 2 đã qua kiểm tra trên Expo Web**.

## Năm mốc, 25 task và 27 khung cần đối chiếu

| Mốc | Phạm vi và đầu ra có thể kiểm tra | Phiếu công việc |
|---|---|---|
| 1 · Kiểm tra hình ảnh sớm | Trên app thật, đối chiếu bàn làm việc ban đêm, 5 dáng cây, lá tạm và đồng hồ với 03B, 05A. Chụp cạnh bản phác và quay một đoạn gió. | [DM01–04](focus-dark/01-foundation.md) |
| 2 · Dùng được một phiên | Mở app ở chế độ tối từ lần đầu, đăng nhập, chọn việc đang có, chọn thời lượng, chạy, thu gọn rồi mở lại cùng phiên. Mở Hồ sơ từ avatar. | [DM05–08](focus-dark/01-foundation.md) |
| 3 · Có dữ liệu thật | Hợp đồng việc, ghi chú, ngày chấm, vị trí lá, lịch sử và thống kê. Kiểm chứng bằng một tài khoản có dữ liệu và một tài khoản trống. Có thể chuẩn bị song song với mốc 1–2 sau khi duyệt phạm vi. | [DM09–14](focus-dark/02-data.md) |
| 4 · Trở lại đúng việc | Tạo việc đầu, tìm và sửa, bắt đầu từ Workspace, ghi nhanh, kết thúc, xem kết quả và quay lại đúng bước sau khi mở lại app. Thử cả mất mạng và hủy. | [DM15–20](focus-dark/03-workflow.md) |
| 5 · Xem lại tiến độ | Chạm lá đang lay, xem phiên, về đúng tháng, đối chiếu lịch sử và thống kê tuần. Nghiệm thu 9 bảng trên web và thiết bị. | [DM21–25](focus-dark/04-garden-review.md) |

**Mốc 1 · 13/12/2026.** Đã so 03B và 05A trong app với tranh. Năm dáng có cùng seed, cùng tháng và dùng dữ liệu mẫu. Kiểm tra độc lập đạt trên web sau khi xử lý hai lỗi về lá tạm. Còn kiểm tra thiết bị thật và khả năng dựng lại chỉ từ Git. Các thay đổi có trước mốc 1 được giữ riêng. Xem [kết quả trên từng task](focus-dark/01-foundation.md).

## Phạm vi đã duyệt cùng kế hoạch

Anh đã duyệt cả ba phương án. Các thay đổi hợp đồng được thực hiện ở các task dữ liệu tương ứng.

| Mục | Phương án đã duyệt | Ảnh hưởng nếu để sau |
|---|---|---|
| A · Đồng hồ và tùy chọn | Hiển thị thời gian đã trôi qua như bản phác, vẫn giữ mục tiêu, nhắc giờ và thời gian vượt. Chạm “Tiếp tục · 50 phút” bắt đầu ngay nếu có việc mở hợp lệ. Tối mặc định, Theo hệ thống tùy chọn. Thời lượng, gió và giảm chuyển động lưu theo tài khoản trên thiết bị. Múi giờ đọc từ hồ sơ. | Giữ cách đếm ngược đến DM08 và cài đặt hiện tại đến DM05. Đổi múi giờ hoặc đồng bộ tùy chọn giữa thiết bị sẽ cần hợp đồng riêng. |
| B · Ngữ cảnh dev và bàn giao | Nhập tay dự án, mã issue, nhánh, tệp và bước tiếp theo. Lưu ghi chú theo phiên ở BE, cho phép thử lại riêng. Nháp chưa gửi giữ trong bộ nhớ theo tài khoản và phiên. Không kết nối Git, IDE hay đọc mã nguồn. | App vẫn chạy phiên với dữ liệu hiện có. Thiếu tìm theo mã, lưu bước làm tiếp và khôi phục ghi chú trên thiết bị khác. Nháp chưa lưu có thể mất khi đóng hẳn ứng dụng. |
| C · Lịch sử và thời gian được tính | Bổ sung ngày chấm và trạng thái lá vào kết quả, giờ vào tra cứu tháng, nguồn lịch sử có phân trang và tổng hợp tuần tại BE. Chụp tên dự án khi chấm. Thông báo chạm trần cần bằng chứng từ BE. | Vẫn có cây tháng và chi tiết từng phiên. Chưa nghiệm thu được thống kê, lý do chạm trần và luồng tìm lại phiên toàn tài khoản. |

Đợt DM01–04 chỉ đổi FE. Không thay đổi API, migration hoặc công thức M4. Máy chủ dữ liệu mẫu chỉ phục vụ việc đối chiếu tại máy phát triển.

## Điểm xuất phát đã đối chiếu

| Khu vực | Hiện có trong thư mục làm việc | Khoảng cách cần xử lý |
|---|---|---|
| FE `m3/sessions` · `f92dda6` | 5 tab, xác thực, quản lý việc, phiên, chi tiết, Vườn, tra tháng. Nhiều thay đổi dở, có cả file chưa được Git theo dõi. | Màu sáng cố định ở config và styles. Hồ sơ đang là tab. Lịch sử lấy dữ liệu mẫu. Thời lượng gần nhất đang lưu bằng một khóa chung. |
| Đồ họa | Cảnh tháng, Skia thử nghiệm, SVG tương tác, bản thử riêng `experiments/blue-vine-skia`. | Chưa chứng minh Skia chọn đúng lá chuyển động trên native. Bản thử có dữ liệu và ngưỡng khác sản phẩm. |
| BE `m4/scoring` · `5d28e15` | OpenAPI làm việc có 16 đường dẫn, 19 thao tác. Có auth, CRUD việc, phiên và snapshot tháng. Còn thay đổi dở ở hợp đồng và cây tháng. | Chưa có ngữ cảnh dev, ghi chú, danh sách phiên toàn tài khoản và tổng tuần. End/detail thiếu trạng thái cây, cây tháng thiếu giờ. |
| Liên thông | `scripts/gen-api.mjs` còn nhắc mốc `df19fe8`. | Kiểm tra nguồn schema trước khi sinh lại. Mốc Git ở trên không đại diện đầy đủ cho thư mục đang chạy. |

## Điều phối và đường phụ thuộc

- DM01 chụp hiện trạng và tách phần đang làm dở. DM02 và DM03 độc lập sau đó. DM04 dùng đầu ra của cả hai. DM05–08 dùng lại nền đã kiểm tra.
- Nếu được giao đồng thời, một luồng BE xử lý DM09 → DM10 → DM11 → DM12 → DM13. Một đầu mối duy nhất cập nhật migration, model snapshot và OpenAPI theo từng thay đổi. DM14 tiếp nhận kiểu FE. Không chia song song người sửa cùng file.
- DM15 → DM16 → DM17 phụ trách luồng việc. DM18 → DM19 → DM20 phụ trách ghi chú và kết quả. Chỉ chạy song song khi tách được nơi ghi, đặc biệt `focus.tsx`, `session-context.tsx` và `tasks/index.tsx`. DM16 bàn giao kết nối chọn việc trong `focus.tsx` trước khi DM18 sửa route này. DM20 xác minh lại DM17 với dữ liệu do chính app vừa lưu.
- DM21 có thể kiểm tra độc lập chuyển động sau DM04–05. Để hoàn tất 05B cần dữ liệu DM14. DM22 hợp nhất nguồn mở chi tiết từ Vườn, kết quả và lịch sử. DM23 và DM24 dùng chung bộ lọc ngày. DM25 đối chiếu toàn bộ.
- Người điều phối xác nhận đầu vào, phạm vi và file giao từng lượt. Người triển khai tự kiểm, lập REPORT và chuyển READY_FOR_REVIEW. Reviewer độc lập kiểm tra ngay, yêu cầu sửa và kiểm lại nếu cần. Chỉ chuyển task khi PASS và anh đã giao tiếp hoặc đã ủy quyền cả đợt. Giữ thay đổi của người khác, chỉ commit phần được giao trên nhánh đang mở, không push.

## Global Constraints

- Không thay scoring M4, không tự tính lại điểm, ngày chấm, trần ngày, streak hay credit cây. Thống kê dùng `creditedSeconds`, tăng trưởng tháng dùng `growthDelta` đã lưu. Giữ cả trạng thái thiếu dữ liệu và số 0 thực.
- Thân và lá sinh từ dữ liệu, giữ seed tháng, phiên bản quy tắc, phân nhóm khi dày, chất lượng và loại việc lúc chấm. Mọi thành phần tương tác có đường dùng không phụ thuộc hoạt ảnh. Không dùng ảnh nguyên màn làm UI.
- Giữ các chức năng hiện có ngoài 27 khung, gồm phụ thuộc việc, trạng thái, chi tiết điểm, khôi phục phiên, đăng xuất lỗi, quay lại và trợ năng. Không bắt buộc người dùng có dự án hoặc nhánh Git.
- Trước khi viết mã Expo hoặc React Native, đọc tài liệu đúng SDK trong `AGENTS.md` của FE. Giữ cấu hình managed. Đọc `TEAM_ROLES.md`, `CONTEXT.md` và đặc tả cây trong workspace trước khi sửa phần liên quan.
- Mỗi task có mã bắt đầu bằng một ca kiểm thử tái hiện vấn đề, sau đó triển khai thay đổi nhỏ nhất, kiểm lại và review. Chỉ dùng mẫu có nhãn trong test hoặc bản thử riêng. Không ghi nội dung ghi chú, nhánh riêng tư hoặc token vào log và ảnh nghiệm thu.

## Review Focus

| Tình huống dễ hỏng | Điều phải chứng minh | Task |
|---|---|---|
| Mạng rớt sau khi BE đã kết thúc phiên | Kiểm tra lại đúng ID, không kết thúc hai lần, không mất nháp trong ứng dụng. | DM19–20 |
| Đổi tài khoản lúc phản hồi cũ vừa về | Ẩn việc, ghi chú, thời lượng và cây của người trước ngay cả khi request hoàn thành muộn. | DM05, DM14, DM17, DM18 |
| 320×568, bàn phím mở, chữ lớn, mã việc dài | Vẫn thấy trường lỗi, có thể lưu, hủy, thu gọn và tìm lại thông tin đầy đủ. | DM02, DM06, DM08, DM15 |
| Qua nửa đêm, qua tháng, tuần cắt hai tháng | Giữ nguyên ngày chấm, lựa chọn tháng, tổng tuần và phần dữ liệu chưa rõ. | DM10, DM12–13, DM22–24 |
| Nhiều lá, gió, giảm chuyển động, WebGL lỗi | Vùng chạm bám lá, có lối tra cứu thay thế và không mất phiên. | DM04, DM21, DM25 |

## Hồ sơ nghiệm thu

Mỗi đợt bàn giao ảnh thật đặt cạnh mã khung tương ứng, danh sách điều đã chạy, lỗi có mức độ, thiết bị đã thử và phần còn thiếu. Đợt cuối phải có đủ 27 đối chiếu, video một phiên và video chọn lá, kiểm tra hồi quy chức năng cũ, hợp đồng thật, web và native. Chưa có thiết bị hoặc thiếu dữ liệu để thử thì ghi rõ phần chưa xác minh. Kế hoạch này chưa chứng nhận các mốc đã đạt.
