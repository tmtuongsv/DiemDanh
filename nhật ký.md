# 📓 Nhật Ký Dự Án DiemDanh

## Phiên làm việc: 23/03/2026 (21:00 – 23:46)

---

### ✅ Đã hoàn thành

#### 1. Ý tưởng & Thiết kế (`Ý tưởng.md`)
- Phân tích **6 kịch bản gian lận** trong luồng điểm danh, kèm biện pháp đối phó
- Thêm cơ chế **session token** vào luồng người học để chống reuse ảnh cũ
- Thiết kế **cấu trúc Google Sheets 4 sheet**:
  - `DanhSachHocSinh` – danh sách học sinh
  - `LichHoc` – cấu hình lớp + tọa độ + token phiên
  - `KetQuaDiemDanh` – log 14 cột tự động, cột `SUSPECT`
  - `BaoCaoTongHop` – pivot tỷ lệ đi học

#### 2. MVP Google Apps Script (`src/`)
Toàn bộ 10 file đã tạo:

| File | Trạng thái | Ghi chú |
|---|---|---|
| `appsscript.json` | ✅ Done | Manifest, quyền Drive/Sheets/Gmail |
| `Config.gs` | ✅ Done | 5 ca học, tọa độ lớp, tham số |
| `TokenManager.gs` | ✅ Done | Sinh/xác thực/dọn token |
| `DriveHandler.gs` | ✅ Done | Folder `YYYY-MM-DD/Ca1..Ca5/` |
| `ExifParser.gs` | ✅ Done | Parse EXIF binary JPEG thuần GAS |
| `GeoChecker.gs` | ✅ Done | Haversine, kiểm tra thời gian, IP check |
| `SheetWriter.gs` | ✅ Done | Ghi Sheets, highlight màu trạng thái |
| `Notifier.gs` | ✅ Done | Email học sinh & giáo viên |
| `Code.gs` | ✅ Done | Entry point Web App + pipeline |
| `WebApp.html` | ✅ Done | UI 3 bước: token → chụp → nộp |

#### 3. Tài liệu (`README.md`)
Hướng dẫn cài đặt đầy đủ 6 bước từ tạo Drive đến deploy Web App.

---

### 🔜 Việc cần làm tiếp

#### Ưu tiên cao
- [x] **Điền ID thực tế vào `Config.gs`**: Tạo folder Drive + Spreadsheet rồi copy ID vào 2 dòng `REPLACE_WITH_...`
- [x] **Deploy lần đầu**: Copy code vào script.google.com → chạy `initialSetup()` → cấp quyền
- [x] **Nhập danh sách học sinh** vào sheet `DanhSachHocSinh`
- [x] **Test thực tế**: Chụp 1 ảnh thật có GPS → upload → kiểm tra Sheets

#### Ưu tiên trung bình
- [x] **Xác minh ExifParser**: Test thực tế thành công (đã trích xuất được khoảng cách 2797m từ ảnh)
- [ ] **Điều chỉnh GPS lớp học** cho chính xác (dùng Google Maps lấy tọa độ thực tế nạp vào `Config.gs`)
- [ ] **Thêm nhiều lớp** vào `CONFIG.CLASSES` nếu cần triển khai nhiều lớp

#### Nâng cao (phase 2)
- [ ] Xác minh khuôn mặt bằng Google Cloud Vision API
- [ ] Dashboard báo cáo tỷ lệ đi học theo tuần/tháng
- [ ] Hỗ trợ nhiều trường, phân quyền admin

---

### 📁 Cấu trúc thư mục hiện tại

```
DiemDanh/
├── Ý tưởng.md
├── README.md
└── src/
    ├── appsscript.json
    ├── Config.gs
    ├── TokenManager.gs
    ├── DriveHandler.gs
    ├── ExifParser.gs
    ├── GeoChecker.gs
    ├── SheetWriter.gs
    ├── Notifier.gs
    ├── Code.gs
    └── WebApp.html
```

---

### 💡 Lưu ý kỹ thuật quan trọng

- **ExifParser** tự parse binary JPEG, không dùng thư viện ngoài → cần test kỹ với ảnh thực tế
- **Token** lưu trong `PropertiesService.getScriptProperties()` – bị giới hạn 500KB, đủ dùng cho ~1000 token/ngày
- **IP geolocation** qua `ipapi.co` có thể không chính xác trong tòa nhà → dùng làm tầng phụ, không block
- **GPS mock**: Android cho phép fake GPS qua Developer Options → cần kết hợp WiFi BSSID (phase 2)
- Khi deploy Web App: chọn **"Execute as: User accessing the web app"** để email gửi đúng tài khoản

---

*Nhật ký cập nhật lần cuối: 24/03/2026 17:25*
