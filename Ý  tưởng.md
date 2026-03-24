# 📸 DiemDanh – Ứng Dụng Điểm Danh Bằng Ảnh & Định Vị

## 💡 Ý Tưởng Gốc

Tạo một app điểm danh bằng cách yêu cầu người học **chụp một tấm hình bằng phần mềm timestamp camera** sau đó **upload lên Google Drive**. Hệ thống sẽ so sánh **vị trí GPS** ghi trong ảnh với **tọa độ lớp học** để xác nhận điểm danh. Toàn bộ tận dụng hệ sinh thái Google.

---

## 🎯 Mục Tiêu

- Điểm danh **không cần phần cứng đặc biệt** (không RFID, không máy chấm công)
- Chống gian lận bằng **3 lớp xác minh**: timestamp, GPS, và ảnh thực tế
- Giáo viên / quản lý theo dõi **real-time** trên Google Sheets
- Chi phí gần như **bằng 0** nhờ tận dụng Google Workspace miễn phí

---

## 🔄 Luồng Hoạt Động

### Phía Người Học
1. Mở app → hệ thống sinh **mã phiên (session token)** duy nhất cho lần điểm danh này
2. Chụp ảnh bằng **Timestamp Camera** (ghi ngày giờ + tọa độ GPS lên ảnh)
3. App nhúng **session token** vào tên file trước khi upload
4. Upload ảnh lên **Google Drive** của lớp
5. Nhận thông báo xác nhận: ✅ Có mặt / ❌ Không hợp lệ / ⏰ Trễ

> **🔴 Phân tích lỗ hổng gian lận & biện pháp đối phó**
>
> | # | Hành vi gian lận | Khả năng | Biện pháp đối phó |
> |---|---|---|---|
> | 1 | Dùng lại ảnh cũ từ buổi trước | ⚠️ Cao | Session token duy nhất mỗi buổi; kiểm tra `DateTime` EXIF so với token |
> | 2 | Nhờ người khác chụp rồi gửi file | ⚠️ Cao | Ảnh phải chụp **trong app** (không cho phép chọn từ thư viện); token hết hạn sau 15 phút |
> | 3 | Chỉnh sửa GPS trong metadata EXIF | ⚠️ Trung bình | So sánh GPS trong EXIF với IP geolocation khi upload; flag bất thường để giáo viên xét |
> | 4 | Giả mạo vị trí GPS trên điện thoại (mock GPS) | ⚠️ Trung bình | Kết hợp kiểm tra network location (WiFi BSSID của lớp học) nếu có |
> | 5 | Upload từ máy tính (bỏ qua app) | 🟢 Thấp | Chỉ chấp nhận ảnh có metadata thiết bị di động; kiểm tra `Make`/`Model` trong EXIF |
> | 6 | Một token dùng cho nhiều người | 🟢 Thấp | Token gắn với `studentId`; mỗi học sinh chỉ dùng được 1 lần/buổi |

### Phía Hệ Thống
1. **Nhận file**: Google Apps Script trigger khi có file mới trên Drive
2. **Xác thực token**: Parse tên file → kiểm tra token hợp lệ, chưa dùng, chưa hết hạn
3. **Đọc EXIF**: Trích xuất `DateTime`, `GPSLatitude`, `GPSLongitude`, `Make`, `Model`
4. **Kiểm tra GPS**: Tính khoảng cách tới tọa độ lớp học → trong bán kính cho phép?
5. **Kiểm tra thời gian**: `DateTime` EXIF có nằm trong cửa sổ điểm danh không?
6. **Flag bất thường**: GPS EXIF khác IP location > 1km → đánh dấu `SUSPECT`
7. **Ghi kết quả** vào Google Sheets theo cấu trúc chuẩn (xem bên dưới)
8. **Gửi thông báo** kết quả về cho học sinh qua Gmail

#### 📊 Cấu Trúc File Kết Quả (Google Sheets)

**Sheet 1 – `DanhSachHocSinh`** (dữ liệu gốc, không sửa)

| Cột | Tên cột | Kiểu dữ liệu | Mô tả |
|---|---|---|---|
| A | `studentId` | Text | Mã học sinh (duy nhất) |
| B | `hoTen` | Text | Họ và tên |
| C | `email` | Email | Gmail của học sinh |
| D | `lopHoc` | Text | Mã lớp |

**Sheet 2 – `LichHoc`** (cấu hình lớp học)

| Cột | Tên cột | Kiểu dữ liệu | Mô tả |
|---|---|---|---|
| A | `lopId` | Text | Mã lớp |
| B | `tenLop` | Text | Tên lớp học |
| C | `gpsLat` | Number | Vĩ độ tọa độ lớp |
| D | `gpsLng` | Number | Kinh độ tọa độ lớp |
| E | `banKinhMet` | Number | Bán kính cho phép (mét) |
| F | `ngayHoc` | Date | Ngày buổi học |
| G | `gioBatDau` | Time | Giờ bắt đầu điểm danh |
| H | `gioKetThuc` | Time | Giờ đóng điểm danh |
| I | `sessionToken` | Text | Token sinh tự động |

**Sheet 3 – `KetQuaDiemDanh`** (log tự động, chỉ ghi thêm)

| Cột | Tên cột | Kiểu dữ liệu | Mô tả |
|---|---|---|---|
| A | `timestamp` | DateTime | Thời điểm hệ thống xử lý |
| B | `studentId` | Text | Mã học sinh |
| C | `lopId` | Text | Mã lớp |
| D | `ngayHoc` | Date | Ngày buổi học |
| E | `trangThai` | Enum | `CO_MAT` / `TRE` / `VANG` / `SUSPECT` |
| F | `gpsExif_Lat` | Number | GPS ghi trong ảnh (lat) |
| G | `gpsExif_Lng` | Number | GPS ghi trong ảnh (lng) |
| H | `gpsIp_Lat` | Number | GPS ước tính từ IP khi upload |
| I | `gpsIp_Lng` | Number | GPS ước tính từ IP khi upload |
| J | `khoangCachMet` | Number | Khoảng cách tính được (m) |
| K | `thoiGianChup` | DateTime | DateTime trong EXIF ảnh |
| L | `tenFile` | Text | Tên file ảnh trên Drive |
| M | `driveFileId` | Text | ID file trên Google Drive |
| N | `ghiChu` | Text | Lý do flag / ghi chú thủ công |

**Sheet 4 – `BaoCaoTongHop`** (pivot tự động từ Sheet 3)

Bảng tổng hợp theo học sinh × buổi học, hiển thị tỷ lệ đi học, số buổi vắng, số lần bị flag.

### Phía Giáo Viên
- Xem **Sheet 3** `KetQuaDiemDanh` real-time với filter theo ngày / lớp
- Các dòng `SUSPECT` được **highlight đỏ** tự động
- Nhận email tóm tắt sau mỗi buổi (tổng có mặt / vắng / nghi ngờ)
- Nhấp link Drive trong Sheets để xem ảnh gốc khi cần xác minh

---

## 🏗️ Kiến Trúc Kỹ Thuật

### Hệ Sinh Thái Google Sử Dụng
| Dịch Vụ | Vai Trò |
|---|---|
| **Google Drive** | Lưu trữ ảnh điểm danh |
| **Google Sheets** | Bảng điểm danh, báo cáo |
| **Google Apps Script** | Backend xử lý logic chính (miễn phí) |
| **Google Forms** | Đăng ký lớp học, nhập tọa độ lớp |
| **Gmail / Google Chat** | Thông báo kết quả |
| **Google Workspace** | Quản lý tài khoản người dùng (tùy chọn) |

### Ứng Dụng Bên Thứ Ba
| Công Cụ | Vai Trò |
|---|---|
| **Timestamp Camera** (iOS/Android) | Chụp ảnh có ghi thời gian + GPS |
| **App DiemDanh** (PWA/Mobile) | Giao diện người dùng, trigger upload |

---

## 🛡️ Cơ Chế Chống Gian Lận

1. **Timestamp trên ảnh**: Khó chỉnh sửa nếu dùng app uy tín + kiểm tra metadata EXIF
2. **GPS trong ảnh**: Phải có mặt tại vị trí thực tế của lớp (bán kính ±50–200m)
3. **Cửa sổ thời gian**: Chỉ chấp nhận ảnh trong 10–15 phút đầu buổi học
4. **Tên file ngẫu nhiên + hash**: Tránh tái sử dụng ảnh cũ
5. **Xem xét ảnh thủ công**: Giáo viên có thể xem lại bất kỳ ảnh nào nghi ngờ

---

## 🚀 Các Giai Đoạn Phát Triển

### Giai Đoạn 1 – MVP (2–4 tuần)
- [ ] Cấu hình Google Drive folder theo cấu trúc lớp/buổi học
- [ ] Google Apps Script đọc metadata EXIF từ ảnh upload
- [ ] Ghi kết quả điểm danh vào Google Sheets
- [ ] Hướng dẫn học sinh upload thủ công qua link Drive

### Giai Đoạn 2 – App Đơn Giản (4–8 tuần)
- [ ] PWA (Progressive Web App) cho học sinh: đăng nhập Google, chụp & upload 1 chạm
- [ ] Giao diện giáo viên xem điểm danh real-time
- [ ] Thông báo kết quả tự động qua Gmail

### Giai Đoạn 3 – Nâng Cao (tuỳ chọn)
- [ ] Xác minh khuôn mặt bằng **Google Cloud Vision API**
- [ ] Dashboard phân tích tỷ lệ đi học, báo cáo theo tuần/tháng
- [ ] Tích hợp với hệ thống quản lý học sinh hiện có (LMS)
- [ ] Hỗ trợ điểm danh ngoại tuyến (offline-first)

---

## ✅ Ưu Điểm

- **Không cần đầu tư hạ tầng**: Chạy 100% trên Google Workspace
- **Dễ triển khai**: Giáo viên và học sinh đã quen với Google
- **Minh bạch**: Ảnh lưu trữ dễ tra cứu, xác minh khi tranh chấp
- **Mở rộng linh hoạt**: Thêm lớp, thêm trường dễ dàng

## ⚠️ Hạn Chế & Rủi Ro

- GPS có thể sai lệch trong nhà / tòa nhà cao tầng (cần hiệu chỉnh bán kính)
- Học sinh cần có smartphone và internet để điểm danh
- Ảnh có thể bị chỉnh sửa metadata bởi người dùng kỹ thuật cao (cần xem thêm cơ chế hash)
- Cần hướng dẫn ban đầu cho giáo viên thiết lập Google Drive + Sheets

---

## 📌 Bước Tiếp Theo

1. Xác định đối tượng người dùng cụ thể (trường phổ thông, đại học, trung tâm…)
2. Thử nghiệm MVP với 1 lớp học pilot
3. Thu thập phản hồi và điều chỉnh bán kính GPS phù hợp
4. Viết tài liệu hướng dẫn giáo viên và học sinh