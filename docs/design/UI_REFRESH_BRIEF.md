# Focus — UI Refresh Brief (2026-10-28)

Mục tiêu: nâng giao diện từ bản flat đơn giản sang trải nghiệm mobile hiện đại, giàu chất liệu nhưng vẫn calm và dễ đọc. Đây là brief triển khai, không thay thế hành vi nghiệp vụ hiện có.

## 1. Hướng thẩm mỹ

**Forest Journal / Organic Biophilic** — nhật ký tập trung trong một khu vườn:
- Nền kem ấm, xanh rừng sâu, điểm nhấn hổ phách và rêu.
- Card bo tròn lớn, viền mảnh, bóng mềm; gradient chỉ dùng cho hero/illustration.
- Hình khối hữu cơ (blob, lá, vòng cung), icon line Ionicons, không emoji.
- Typography editorial: tiêu đề lớn, tracking âm nhẹ; nhãn nhỏ uppercase.
- Motion nhẹ: press scale/opacity 120–180ms; không animation vô hạn.

Tham chiếu Figma Community:
- FocusIQ — Clean Focus Timer & Productivity App: https://www.figma.com/community/file/1578302254482488141/focusiq-clean-focus-timer-and-productivity-app-ui-ux-design
- Pawmodoro — Pomodoro Timer App: https://www.figma.com/community/file/1662471698343785398/pawmodoro-pomodoro-timer-app
- Habit Tracker App (modern minimalist): https://www.figma.com/community/file/1538527126738931995/habit-tracker-app
- LIFESTYLE+ — Lifestyle and Habit Tracking App: https://www.figma.com/community/file/1368279501281562909/lifestyle-lifestyle-and-habit-tracking-app

Chỉ tham khảo bố cục/nhịp điệu; không copy asset hay nội dung.

## 2. Design tokens

### Màu
| Token | Giá trị | Dùng cho |
|---|---|---|
| background | `#F7F2E8` | nền toàn app |
| backgroundDeep | `#EFE7D7` | vùng nền phụ |
| surface | `#FFFDF8` | card, input |
| surfaceMuted | `#F2EBDD` | card phụ, skeleton |
| primary | `#2E5A43` | CTA, tab active, ring |
| primaryDeep | `#1F3D2E` | gradient đậm, heading |
| primarySoft | `#E3EBDD` | chip/card nhấn |
| accent | `#D9822B` | điểm nhấn, overtime, streak |
| accentSoft | `#F8E7D2` | nền badge accent |
| moss | `#7E9B6A` | lá, biểu đồ |
| sky | `#A8C6C1` | illustration |
| text | `#1E2A22` | chữ chính |
| muted | `#64705F` | chữ phụ (≥4.5:1 trên nền kem) |
| border | `#E5DCCB` | viền card/input |
| danger | `#B3452F` | lỗi, hủy |
| dangerSoft | `#F7E4DE` | nền lỗi |
| white | `#FFFFFF` | chữ trên nền đậm |

Gradient:
- Hero chính: `#1F3D2E → #3F6B50`.
- Hero vườn: `#EAF2E6 → #FBF4E4`.
- Nhấn ấm: `#F6E8CF → #F7F2E8`.

### Typography
Be Vietnam Pro (hỗ trợ tiếng Việt), các weight 400/500/600/700/800.
- Display 34/40, tracking -0.8
- H1 28/34, tracking -0.4
- H2 22/28
- H3 17/22
- Body 15/22
- Small 13/18
- Caption 11/14, uppercase, tracking 1.4

Số timer/score dùng `fontVariant: ['tabular-nums']`.

### Spacing / radius / shadow
- Spacing: 4, 8, 12, 16, 20, 24, 32, 40.
- Radius: 12, 16, 20, 24, 32, pill 999.
- Shadow card: `rgba(46, 90, 67, 0.08)`, y 8, blur 24, elevation 2.
- Touch target tối thiểu 44×44; chip cao ≥ 38 trong hàng cuộn.

## 3. Component dùng chung

- `Screen`: safe area, header (eyebrow, title, subtitle, back, action), nền blob trang trí, ScrollView padding 20, gap 16.
- `Card`: `tone` (surface/primary/primarySoft/accentSoft), padding, radius 24, border, shadow.
- `PrimaryButton`, `SecondaryButton`, `GhostButton`: icon + label, loading, disabled.
- `Chip`: selected = nền primary + chữ trắng; unselected = surface + viền; optional icon.
- `SectionHeader`: title + action link.
- `IconBadge`: ô vuông bo 14, nền tone, icon Ionicons.
- `StatTile`: số lớn + nhãn + icon.
- `EmptyState`: minh hoạ/icon + tiêu đề + mô tả + CTA.
- `ProgressRing`: react-native-svg, size/stroke/progress/tone, children ở giữa.
- `TreeIllustration`: react-native-svg, cảnh vườn đồi + cây, gradient, không Skia.
- `Avatar`: vòng tròn chữ cái đầu.
- `PressableScale`: press scale 0.98 + opacity, dùng cho card/CTA.

## 4. Điều hướng

- Tab bar 5 mục, icon Ionicons; item active có nền `primarySoft` bo 12 sau icon; nhãn 11/14 đậm.
- Chiều cao tab = 62 + safe-area bottom; paddingBottom = inset; sửa lỗi nhãn bị cắt trên web.
- Nền tab `surface`, viền trên `border`, bóng nhẹ.

## 5. Màn hình

### Auth (login/register)
- Nền kem + blob lá mờ; brand mark lá + chữ Focus.
- Tiêu đề lớn: "Trở lại vườn tập trung" / "Bắt đầu khu vườn của bạn".
- Form card: label hiển thị rõ, input cao 52 có icon, focus viền primary; CTA full width; link chuyển màn.
- Giữ testID và luồng hiện tại.

### Công việc
- Header: eyebrow "KHÔNG GIAN CỦA BẠN", title "Công việc", subtitle số việc.
- Hero gradient xanh rừng: câu hỏi truyền cảm hứng + số việc đang mở + minh hoạ lá; không bịa số liệu.
- Bộ lọc trong card: Trạng thái và Loại; chip cuộn ngang, có icon cho loại.
- Danh sách: card có icon loại, title 2 dòng, pill trạng thái, deadline có icon; nhấn mở chi tiết.
- FAB "+ Tạo việc" nổi trên tab bar; giữ testID `tasks-create`.
- Empty/loading/error dùng EmptyState/card, không dùng chữ dev.

### Tập trung
- Idle: hero "Sẵn sàng cho một phiên?"; danh sách việc đang mở dạng card chọn (radio), item chọn có viền primary; panel thời lượng + CTA lớn.
- Active: hero gradient đậm, ProgressRing 260/stroke 12, timer 56 tabular; tên việc; "Đã trôi · Dự kiến"; badge overtime accent.
- Nút Hoàn thành (primary) và Hủy phiên (danger outline); link chi tiết dạng pill.
- Result: dấu check lớn, thời gian ghi nhận, trạng thái, nút chi tiết/phiên mới; bỏ ghi chú grossSeconds kỹ thuật.
- Missing/checking/recovery: EmptyState/card gọn, giữ testID.
- **Bỏ hoàn toàn block "Bằng chứng phiên" và các testID `focus-app-state`, `session-event-*`**; cập nhật test tương ứng, không weaken test hành vi khác.

### Lịch sử
- API danh sách phiên chưa có; giữ dữ liệu mẫu nhưng mở rộng 5–6 phiên, gắn nhãn nhỏ "Dữ liệu minh hoạ".
- Hero tuần này: 3 stat tile + bar chart 7 ngày (View thuần).
- Nhóm theo ngày; card phiên có ProgressRing điểm, pill trạng thái, thời lượng, tên việc.
- Không dùng cảnh báo đỏ "Đang chờ BE…".

### Vườn
- Hero gradient trời vườn + TreeIllustration SVG (thay Skia), badge tháng/streak.
- 3 StatTile; lưới tháng 7×5 với chấm lá theo mức; card thành tích.
- Nhãn "Dữ liệu minh hoạ"; không hard-code trần trụi 9/82/4 mà đặt trong ngữ cảnh.

### Hồ sơ
- Hero avatar chữ cái đầu, tên, email, pill vai trò.
- Card thông tin: múi giờ, phiên mặc định, vai trò; icon.
- Card ứng dụng: phiên bản; nút Đăng xuất danger có icon; giữ testID `profile-logout`.

### Work item detail / form / session detail
- Detail: header back + sửa; hero type/status; info grid; mô tả; trạng thái; start session; phụ thuộc; xoá.
- Form: header back + title; label rõ; input focus; chip; CTA; giữ testID.
- Session detail: hero trạng thái + thời gian; card mốc thời gian; bỏ các dòng kỹ thuật không cần thiết, giữ dữ liệu cần thiết.

## 6. Kỹ thuật

- Cài: `react-native-svg`, `expo-linear-gradient`, `@expo-google-fonts/be-vietnam-pro` bằng `npx expo install`.
- Load font ở root bằng `useFonts`; lỗi font thì fallback system, không chặn app.
- Bọc `SafeAreaProvider`; bỏ `SafeAreaView` deprecated của react-native.
- Bỏ `@shopify/react-native-skia` sau khi thay bằng SVG.
- Không đổi API, auth, session logic, contract; chỉ UI + style + component + test cập nhật cho phần UI bị bỏ.
- Không commit/stage/push.
- Kiểm chứng: `npx tsc --noEmit`, `npx expo lint`, `npx jest --runInBand`, `npx expo export --platform web`.
