# Focus · Thiết kế Dark Mode cho lập trình viên

**13/12/2026 · Anh đã duyệt hình ảnh và chọn Dark Mode làm giao diện chủ đạo.** [Kế hoạch và phân việc](../superpowers/plans/2026-12-13-focus-dark-mode.md) cùng các phương án A, B, C đã được duyệt. Đợt DM01–04 tập trung vào nền tối và đối chiếu cây trên Expo Web. Đường dẫn, lưu dữ liệu và hợp đồng API được cập nhật theo từng task.

## Trải nghiệm cần giữ

Mở app sau một ngày làm việc, người dùng thấy ngay mình đang sửa lỗi gì, đã làm đến đâu và nên thử bước nào tiếp theo. Một lần chạm để quay lại công việc. Trong phiên, đồng hồ và cây chiếm phần lớn màn hình. Sau phiên, người dùng thấy kết quả thực, có thể ghi một câu để lần sau làm tiếp. Vườn giữ ký ức của cả tháng. Thống kê giải thích thời gian nào đã được tính.

- Giữ tỷ trọng trải nghiệm đã chọn là 60% chăm cây và 40% hỗ trợ công việc lập trình. Cảnh bàn làm việc xuất hiện có chủ đích ở khởi đầu, Tập trung, kết quả và Vườn. Các màn nhập, tra cứu, đọc báo cáo dành diện tích cho chữ.
- Nền xanh đêm, chữ trắng dịu, xanh băng cho liên kết và mục đang chọn, nút chính xanh lam. Chỉ dùng hổ phách khi cần chú ý hoặc chọn lá. Dùng biểu tượng nét mảnh có nhãn. Chữ Be Vietnam Pro, số đồng hồ thẳng cột, phông đơn cách cho mã việc, nhánh Git và đường dẫn tệp.
- Mỗi màn có một hành động nổi bật. Dùng hàng, khoảng trắng và đường phân cách mảnh. Tránh nhiều thẻ lồng nhau, huy hiệu trùng nghĩa, dải màu phát sáng, câu động viên lặp lại và bảng điểm năng suất.
- Tranh đêm có cửa sổ nhìn ra phố, trăng xanh, đèn bàn ấm, bàn phím, máy tính, cốc và chậu đất nung viền kem. Thân dây nâu uốn quanh cọc, lá xanh dương có gân, chênh kích thước, sắc độ và góc mọc. Giữ đường đất và tỷ lệ chậu qua năm dáng. Dịch khung nhìn để cây non không lọt thỏm.
- Bốn tab theo thứ tự **Workspace · Tập trung · Vườn · Thống kê**. Avatar mở Hồ sơ. Màn con và bảng trượt quay lại đúng nguồn, giữ việc, tháng, vị trí và phiên đang chạy. Màn nhập ưu tiên bàn phím. Vườn mở tra cứu riêng, không đặt danh sách công việc dưới cây.

## Bản đối chiếu từng khung

Bộ chuẩn `Focus-Dem-9-bang.pdf` có 9 trang, mỗi trang 3 khung A trái, B giữa, C phải. Cột **Trang** chỉ thứ tự xem trong `Focus-Dem-27-khung.pdf`. Đây là 27 trạng thái, gồm cả bảng trượt và biến thể của cùng màn. Cột **Task** ghi một đầu mối nghiệm thu cho mỗi khung. Đường dẫn rút gọn theo `src/app`. Tên mới được mô tả trong từng task.

| Khung | Trang | Màn và vị trí đề xuất | Điều cần nhìn thấy hoặc làm được | Task |
|---|---:|---|---|---|
| 01A | 1 | `(auth)/welcome` | “Gieo mầm tập trung”, mầm cây bên cửa sổ, Tạo tài khoản và Đăng nhập. | DM06 |
| 01B | 3 | `(auth)/login` | Email từ đăng ký, nhập mật khẩu, lỗi cạnh trường, đường về đăng ký. | DM06 |
| 01C | 4 | `(tabs)/tasks/new` lần đầu | Tên, loại việc, thông tin dev tùy chọn, bước đầu “Tái hiện lỗi khi mất mạng.” rồi Chọn thời lượng. | DM15 |
| 02A | 5 | `(tabs)/tasks/index` | Sửa lỗi timeout, `Focus_BE`, `fix/timeout`, bước tiếp theo “Viết test cho lần kết nối lại.”, Tiếp tục · 50 phút, Tất cả công việc, thêm và avatar. | DM17 |
| 02B | 6 | `(tabs)/tasks/pick` | Tìm theo tên hoặc mã, lọc dự án, nhận ra việc hiện tại, chọn việc khác hoặc tạo mới. | DM16 |
| 02C | 7 | `(tabs)/tasks/[id]` | `FOC-125`, nhánh Git, `SessionService.cs`, ghi chú gần nhất, bước tiếp theo, sửa, bắt đầu và đóng việc. | DM16 |
| 03A | 9 | `(tabs)/focus` chuẩn bị | Việc, thời lượng và hành động Bắt đầu rõ ràng. Chọn lại việc mà vẫn giữ phút đã chọn. | DM07 |
| 03B | 11 | `(tabs)/focus` đang chạy | 32:18 đã trôi qua, mục tiêu 50 phút, nét đứt xanh trên cây, thu gọn, ghi nhanh, kết thúc, hủy. | DM08 |
| 03C | 12 | Bảng Ghi nhanh | 32:24 vẫn tăng. “Test đã chạy. Còn thiếu ca mất mạng hai lần.” Lưu và quay lại hoặc Lưu và thu gọn. | DM18 |
| 04A | 13 | Xác nhận kết thúc | “Đã đủ 50 phút” khi đạt mục tiêu. Kết thúc phiên vẫn để việc mở. Hủy phiên có xác nhận riêng. | DM19 |
| 04B | 14 | Kết quả | “Đã thêm một lá” khi hợp lệ. 50 phút, 46 phút được tính, cuống chờ, Đã làm, Bước tiếp theo, Chi tiết phiên, Xong, Xem trong Vườn. | DM20 |
| 04C | 15 | Workspace sau bàn giao | “Đã viết test kết nối lại.” và “Thêm ca mất mạng hai lần.” xuất hiện đúng việc sau mở lại app. | DM17 |
| 05A | 19 | `(tabs)/garden` | Cây tháng là trọng tâm, chuyển tháng, gió, chọn lá và Xem phiên tháng này. | DM21 |
| 05B | 20 | Vườn cận cảnh | Viền hổ phách, cuống nét đứt, “Lá sẽ lên nhánh khi đóng việc”, 12/12 · 14:00, tên việc, 46 phút được tính và Chi tiết phiên. | DM21 |
| 05C | 21 | `garden-sessions` | Đúng tháng và bộ lọc, hỗ trợ nhóm dày. Quay lại đúng lá và khung nhìn. | DM22 |
| 06A | 22 | `(tabs)/history` | Thống kê tuần, tổng và 7 ngày, chuyển tuần, mở phân bổ hoặc tất cả phiên. | DM24 |
| 06B | 23 | `stats-breakdown` | Thời gian theo loại việc và dự án, đọc được cả số và nhãn, giữ tuần. | DM24 |
| 06C | 24 | `session/[id]` | 14:00–14:50, 50 phút thực, 46 hiệu lực, 46 được tính, chất lượng 92%, giải thích cách tính, ghi chú và Xem trong Vườn. | DM22 |
| 07A | 16 | Workspace thu gọn | Thanh phiên đang chạy của **phiên kế tiếp**. Không cho bắt đầu trùng. | DM08 |
| 07B | 17 | Trở lại Tập trung | Cùng ID và mốc bắt đầu, 32:24 sang 32:25. | DM08 |
| 07C | 18 | `profile` | Avatar, tên, email, thời lượng, múi giờ, giao diện, giảm chuyển động, gió và đăng xuất. | DM05 |
| 08A | 2 | `(auth)/register` | Tên hiển thị, email, mật khẩu tối thiểu 12 ký tự, chuyển sang đăng nhập. | DM06 |
| 08B | 8 | `(tabs)/tasks/[id]/edit` | Sửa thông tin việc, dự án, mã, nhánh, tệp và bước tiếp theo. | DM15 |
| 08C | 10 | Bảng Thời lượng | 25, 50, 90 phút hoặc tùy chỉnh 15–90. Áp dụng chỉ đổi lựa chọn. | DM07 |
| 09A | 25 | Chờ xác nhận | Mất phản hồi khi kết thúc, giữ nháp, Kiểm tra lại, có đường về Workspace, tránh gửi lặp. | DM19 |
| 09B | 26 | Đã hủy | Lá úa và lý do đúng với dữ liệu đã xác nhận. Không cộng phút. | DM20 |
| 09C | 27 | Hợp lệ, 0 phút được tính | Phiên 25 phút vẫn có lá. Chỉ ghi “Đạt giới hạn ngày” khi máy chủ xác nhận nguyên nhân. | DM20 |

## Dữ liệu dùng để so hình

Một phiên minh họa thuộc việc `FOC-125` diễn ra ngày 12/12/2026. Ngày chấm do máy chủ lưu quyết định tháng. Bộ số 50 / 46 / 46 phút và 92% là bốn trường tách biệt. Không tính ngược chất lượng từ thời lượng. Tuần 07–13/12/2026 có 30 + 45 + 40 + 35 + 40 + 70 + 0 = **260 phút**. Thứ Bảy gồm 46 + 24 phút. Phân theo loại có Coding 120, Debugging 70, CodeReview 40, Testing 30. Theo dự án có Focus_BE 180 và Focus_FE 80. Hai cách cộng đều phải ra 260. Dùng dữ liệu này cho kiểm thử và đối chiếu hình. Giao diện thật lấy dữ liệu của tài khoản đang đăng nhập.

## Ranh giới hình ảnh và dữ liệu

| Người dùng thấy | Nguồn xác nhận | Khi còn thiếu thông tin |
|---|---|---|
| Lá tạm viền xanh | Thời gian của phiên đang chạy | Biến mất khi rời trạng thái chạy, không tăng số lá. |
| Lá thật có cuống chờ | Phiên hợp lệ và vị trí `pending` | Phân biệt với Chờ xác nhận kết quả qua mạng. |
| Lá trên nhánh | Vị trí `branch` của tháng phiên diễn ra | Đóng việc gắn nhánh ở các tháng có phiên. Mở lại giữ nhánh cũ. |
| Lá non, lá trưởng thành | Loại việc và chất lượng được lưu tại lúc chấm | Dữ liệu cũ thiếu trường dùng trạng thái chưa xác định. Không tự gán điểm thấp. |
| Phiên hủy, không hợp lệ, chưa chấm | Trạng thái phiên, trạng thái chấm và trạng thái cây riêng biệt | Không tự suy lý do timeout, điểm, giới hạn ngày hoặc thời gian bằng 0. |
| Cây tháng | Seed, phiên bản, ngày chấm, tổng `growthDelta` và snapshot từ máy chủ | Giữ chỉ báo dữ liệu một phần, quá giới hạn và quy tắc chưa hỗ trợ. |

## Nhận diện đúng bộ tranh

Đối chiếu 12 ký tự đầu SHA-256 của các PNG gốc trong `Focus-Dem-PNG.zip`. Hình dùng cho so sánh. Thành phần giao diện, chữ, cây và vùng chạm phải dựng thật.

| PNG gốc | SHA-256 rút gọn |
|---|---|
| 01-Khoi-dau.png | 91DF26198FAF |
| 02-Workspace.png | 858AB869D9C8 |
| 03-Focus.png | F4B40BD9C343 |
| 04-Ban-giao.png | 916071E21727 |
| 05-Vuon.png | 9A9A3D2EEB28 |
| 06-Thong-ke.png | B1A9E318059F |
| 07-Thiet-lap.png | E174F1981131 |
| 08-Thao-tac.png | 975F404176A7 |
| 09-Trang-thai.png | 4C52A176CF02 |
