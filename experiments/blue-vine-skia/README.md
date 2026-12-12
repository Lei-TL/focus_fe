# Dây leo bên cửa sổ

Thử nghiệm độc lập cho Focus. Cần Node.js 22.13 trở lên. Không có tuyến app, tài khoản, API hoặc kết nối Git. Mã công việc, nhánh, tệp, ghi chú, điểm và thời lượng đều là ví dụ.

## Chạy

Trong thư mục này, dùng `node serve.cjs`, sau đó mở [Góc lập trình](http://127.0.0.1:54886/?dev=1) hoặc [So sánh 5 dáng](http://127.0.0.1:54886/). Có thể đổi cổng qua biến môi trường PORT. Máy chủ chỉ nghe tại 127.0.0.1.

Bản ZIP có sẵn runtime CanvasKit 0.41.0 kèm giấy phép và bản sao nguyên trạng của vine-lsystem.ts. Trong workspace, máy chủ ưu tiên đọc trực tiếp ../../src/components/garden/vine-lsystem.ts và loại bỏ kiểu bằng stripTypeScriptTypes trong bộ nhớ. Tệp này cần có trong workspace hoặc được chép từ bản ZIP đến cạnh serve.cjs nếu checkout thiếu mã nguồn thử nghiệm đó. Máy chủ tìm CanvasKit trong runtime, node_modules cục bộ, ../../.codex_tmp/skia-web hoặc node_modules của FE. Có thể dùng thư mục runtime từ ZIP mà không cần cài thêm gì.

Chạy `node --test layout.test.cjs paint.test.cjs` để kiểm tra tính xác định, kích thước, điểm nối, chuyển động và trạng thái đứng yên.

## Dùng thử

- Chọn một nhánh Git minh họa để nhìn thấy nhóm lá của công việc. Chọn một lá hoặc một phiên để xem điểm, thời lượng. Ghi chú và việc làm tiếp theo thuộc cả nhánh. Màn này dùng cây trưởng thành.
- Màn so sánh dùng cùng tỷ lệ chậu và đường đất cho năm bộ dữ liệu có 2, 4, 7, 12 và 18 lá. Chọn từng dáng để phóng to. Chọn phiên bằng danh sách nếu lá nhỏ.
- Gió dừng khi ẩn trang. Nếu thiết bị yêu cầu giảm chuyển động, trang khởi động với gió tắt.

## Cách dựng

layout.js dùng buildVineGraph của vine-poc-1, uốn trục theo cọc và dàn cuống theo khoảng trống. paint.js vẽ cọc, thân và cuống theo đường cong. Gió làm nghiêng thân quanh gốc, cuống và phiến lá có pha riêng. render.js ghép các lớp bằng CanvasKit (Skia WebAssembly, WebGL hoặc CPU). Nền cửa sổ, chậu đất và sáu mẫu lá là tranh PNG tạo riêng cho bản thử. Hai mẫu lá non ưu tiên theo chất lượng, bốn dáng lá mở theo loại công việc. concept.png là bản phác chỉ hiện ở khung tham chiếu.

Đây là năm ảnh chụp trạng thái riêng, không nội suy một lịch sử phiên. Số lượng lá, ngưỡng chất lượng, độ cao và ghi chú không phải hợp đồng M4. Chưa kiểm tra trên React Native, chưa đưa vào app.