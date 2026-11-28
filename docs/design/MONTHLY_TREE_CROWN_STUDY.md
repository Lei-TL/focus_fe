# Dáng cây tháng

![Phác thảo cây lam với thân nâu cong và khoảng trời giữa hai chạc](MONTHLY_TREE_CROWN_STUDY.png)

Hình trên là phác thảo mỹ thuật. Mắt có thể lần theo một đường từ gốc, qua chạc nâu lớn đến cuống lá ở ngọn. Cành thấp bên trái ngắn, ngọn bên phải vươn cao, khoảng trời nằm giữa hai chạc. Khi thu nhỏ hình, ba đặc điểm đó vẫn còn rõ.

## Đưa dáng cây vào Skia

- Cho các đoạn thân của L-System đi theo một đường cong chung. Nhánh bắt đầu tại một điểm trên đường đó và thuôn nhỏ dần. Chừa một đoạn gỗ nhìn thấy giữa các chùm lá. Với cây ít phiên, chính đường thân và nhánh tạo nên hình cây.
- Gắn gốc cuống vào cành rồi chọn hướng phiến lá theo tiếp tuyến, cho lá có độ nghiêng và rủ khác nhau. Cành mang lá thật và đường đỡ vùng chờ đều có điểm nối. Màu xanh xám và dấu đồng hồ nhận diện vùng chờ. Nhánh gỗ của Work Item tuân theo quy tắc đóng việc trong đặc tả cây tháng.
- Dáng lá lấy theo loại công việc lưu tại lúc chấm phiên. Lá chất lượng thấp nhỏ, sáng và non hơn. Lá trưởng thành lớn, màu lam sâu hơn. Bóng và gân lá đủ nhẹ để mắt vẫn thấy rõ tín hiệu chất lượng. Phiên hủy giữ dấu lá úa.

## Cách đối chiếu

Render trước và sau trên cùng seed, tháng, danh sách phiên và chiều rộng. Xem hình ở cỡ điện thoại trước khi phóng lớn. Theo đường gỗ từ gốc tới ngọn, kiểm chỗ cuống gặp cành và khoảng trời giữa hai chạc. Đặt hai lá cùng loại ở điểm thấp và cao cạnh nhau để kiểm độ non, kích thước và sắc độ. Kiểm lại cả cây ít lá và vùng chờ. Số lá trang trí trong phác thảo không quy định số phiên của cây.
