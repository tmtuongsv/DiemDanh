# 📸 DiemDanh MVP – Hướng Dẫn Cài Đặt

Ứng dụng điểm danh bằng ảnh + GPS, chạy 100% trên Google Workspace.

## Cấu Trúc Dự Án

```
DiemDanh/
├── Ý tưởng.md          ← Tài liệu ý tưởng & thiết kế
└── src/
    ├── appsscript.json ← Manifest Apps Script
    ├── Config.gs       ← Cấu hình: ca học, GPS, tham số
    ├── TokenManager.gs ← Sinh & xác thực session token
    ├── DriveHandler.gs ← Quản lý folder Drive Ngày/Ca
    ├── ExifParser.gs   ← Đọc GPS & timestamp từ ảnh JPEG
    ├── GeoChecker.gs   ← Kiểm tra vị trí & phát hiện gian lận
    ├── SheetWriter.gs  ← Ghi kết quả vào Google Sheets
    ├── Notifier.gs     ← Gửi email thông báo
    ├── Code.gs         ← Entry point Web App + pipeline
    └── WebApp.html     ← Giao diện học sinh
```

## Cấu Trúc Google Drive (Tự Động Tạo)

```
DiemDanh/              ← Root folder (phải tạo thủ công)
└── 2026-03-23/
    ├── Ca1/           ← 07:00 – 09:30
    ├── Ca2/           ← 09:45 – 12:15
    ├── Ca3/           ← 12:45 – 15:15
    ├── Ca4/           ← 15:30 – 18:00
    └── Ca5/           ← 18:15 – 20:45
        └── HS001_ABC12345_20260323181500.jpg
```

---

## Các Bước Cài Đặt

### Bước 1 – Chuẩn Bị Google Workspace

1. Vào [Google Drive](https://drive.google.com) → Tạo folder tên **DiemDanh**
2. Copy **Folder ID** từ URL: `drive.google.com/drive/folders/**{FOLDER_ID}**`
3. Vào [Google Sheets](https://sheets.google.com) → Tạo Spreadsheet trống tên **DiemDanh**
4. Copy **Spreadsheet ID** từ URL: `docs.google.com/spreadsheets/d/**{SPREADSHEET_ID}**/edit`

### Bước 2 – Tạo Apps Script Project

1. Vào `script.google.com` → **New Project**
2. Đặt tên: **DiemDanh**
3. Copy toàn bộ nội dung các file `.gs` và `WebApp.html` từ thư mục `src/` vào Apps Script Editor:
   - Mỗi file `.gs` → một file code mới trong editor
   - `WebApp.html` → **File → New → HTML file**, đặt tên `WebApp`
   - Thay nội dung `appsscript.json`: **Project Settings → Show appsscript.json**

### Bước 3 – Cấu Hình Config.gs

Mở `Config.gs` trong Apps Script Editor, cập nhật 2 dòng:

```javascript
ROOT_FOLDER_ID: 'ID_FOLDER_DIEMDANH_TREN_DRIVE',  // từ Bước 1
SPREADSHEET_ID: 'ID_SPREADSHEET_DIEMDANH',          // từ Bước 1
```

Điều chỉnh tọa độ lớp học:
```javascript
CLASSES: {
  'LOP01': {
    tenLop: 'Lớp 10A1',
    gpsLat: 10.7769,   // ← Vĩ độ thực tế của lớp
    gpsLng: 106.7009,  // ← Kinh độ thực tế của lớp
    teacherEmail: 'giaovien@truong.edu.vn',
  },
},
```

> 💡 Tìm tọa độ: mở [Google Maps](https://maps.google.com) → click vào vị trí lớp → copy lat, lng

### Bước 4 – Khởi Tạo Lần Đầu

Trong Apps Script Editor:
1. Chọn function `initialSetup` → **Run**
2. Cấp quyền khi được hỏi (Drive, Sheets, Gmail)
3. Kiểm tra Google Sheets đã có 4 sheet: `DanhSachHocSinh`, `LichHoc`, `KetQuaDiemDanh`, `BaoCaoTongHop`

### Bước 5 – Nhập Danh Sách Học Sinh

Mở sheet `DanhSachHocSinh`, nhập theo cột:

| studentId | hoTen       | email                     | lopHoc |
|-----------|-------------|---------------------------|--------|
| HS001     | Nguyễn Văn A | a@gmail.com              | LOP01  |
| HS002     | Trần Thị B  | b@gmail.com              | LOP01  |

### Bước 6 – Deploy Web App

1. **Deploy → New deployment**
2. Type: **Web app**
3. Execute as: **User accessing the web app**
4. Who has access: **Anyone** (hoặc Only school members nếu dùng Google Workspace)
5. **Deploy** → Copy URL Web App
6. Chia sẻ URL này cho học sinh

---

## Luồng Sử Dụng

### Học Sinh
1. Mở link Web App → Nhập mã học sinh, chọn lớp & ca
2. Nhận **session token** (hết hạn sau 15 phút)
3. Chụp ảnh ngay trong app (bắt buộc có GPS)
4. Nhấn **Nộp Ảnh** → Nhận kết quả ngay lập tức

### Giáo Viên
1. Theo dõi sheet **KetQuaDiemDanh** real-time
2. Dòng màu đỏ = `SUSPECT` → Xem ảnh gốc qua link Drive
3. Nhận email tóm tắt sau mỗi buổi học

---

## Kiểm Tra Chức Năng

Chạy từng hàm test trong Apps Script Editor:

| Hàm | Mục đích |
|-----|----------|
| `tokenTest()` | Kiểm tra sinh/xác thực token |
| `parseFileNameTest()` | Kiểm tra parse tên file |
| `haversineTest()` | Kiểm tra công thức khoảng cách GPS |
| `checkTimeTest()` | Kiểm tra logic giờ các ca |
| `ensureSheets()` | Tạo lại 4 sheets (idempotent) |
| `integrationTest()` | Test toàn bộ pipeline getToken |

---

## Các Tham Số Có Thể Điều Chỉnh (Config.gs)

| Tham số | Mặc định | Ý nghĩa |
|---------|----------|---------|
| `CHECKIN_WINDOW_MIN` | 15 | Cửa sổ điểm danh đúng giờ (phút đầu ca) |
| `MAX_RADIUS_METER` | 150 | Bán kính GPS hợp lệ quanh lớp học |
| `TOKEN_EXPIRY_MIN` | 15 | Thời hạn token |
| `SUSPECT_THRESHOLD_METER` | 1000 | Ngưỡng chênh lệch GPS vs IP để flag |
