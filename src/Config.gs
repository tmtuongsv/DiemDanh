// ============================================================
// Config.gs – Cấu hình toàn cục DiemDanh MVP
// ============================================================

const CONFIG = {
  // ── Google Drive & Sheets ─────────────────────────────────
  // Điền ID sau khi tạo thủ công trên Google Drive/Sheets
  ROOT_FOLDER_ID: '1lIk1T-WdmqvVwduW6sY3B8-cbJ6kGm5S',
  SPREADSHEET_ID: '1nwO-x8w7kuRd6RZ04ko-zUf6W6mKETns59Dm6l-mxIM',

  // ── Lớp học mẫu (thêm nhiều lớp nếu cần) ─────────────────
  CLASSES: {
    'LOP01': {
      tenLop: 'Lớp 10A1',
      gpsLat: 10.7769,   // Vĩ độ trung tâm lớp học
      gpsLng: 106.7009,  // Kinh độ trung tâm lớp học
      teacherEmail: 'giaovien@example.com',
    },
  },

  // ── 5 Ca học ─────────────────────────────────────────────
  // gioBatDau / gioKetThuc tính bằng phút kể từ 00:00
  CA_CONFIG: [
    { caId: 'Ca1', tenCa: 'Ca 1', gioBatDau:  7 * 60,       gioKetThuc:  9 * 60 + 30 },
    { caId: 'Ca2', tenCa: 'Ca 2', gioBatDau:  9 * 60 + 45,  gioKetThuc: 12 * 60 + 15 },
    { caId: 'Ca3', tenCa: 'Ca 3', gioBatDau: 12 * 60 + 45,  gioKetThuc: 15 * 60 + 15 },
    { caId: 'Ca4', tenCa: 'Ca 4', gioBatDau: 15 * 60 + 30,  gioKetThuc: 18 * 60       },
    { caId: 'Ca5', tenCa: 'Ca 5', gioBatDau: 18 * 60 + 15,  gioKetThuc: 20 * 60 + 45 },
  ],

  // ── Tham số điểm danh ─────────────────────────────────────
  CHECKIN_WINDOW_MIN: 15,     // Chỉ nhận ảnh trong 15 phút đầu ca
  MAX_RADIUS_METER:   150,    // Bán kính GPS hợp lệ (mét)
  TOKEN_EXPIRY_MIN:   15,     // Token hết hạn sau 15 phút
  SUSPECT_THRESHOLD_METER: 1000, // GPS EXIF vs IP lệch >1km → SUSPECT

  // ── Tên sheet ─────────────────────────────────────────────
  SHEET: {
    DANH_SACH:  'DanhSachHocSinh',
    LICH_HOC:   'LichHoc',
    KET_QUA:    'KetQuaDiemDanh',
    BAO_CAO:    'BaoCaoTongHop',
  },

  // ── Trạng thái điểm danh ──────────────────────────────────
  TRANG_THAI: {
    CO_MAT:  'CO_MAT',
    TRE:     'TRE',
    VANG:    'VANG',
    SUSPECT: 'SUSPECT',
    LOI:     'LOI',
  },
};

/**
 * Lấy config ca học theo caId (ví dụ: 'Ca1')
 * @param {string} caId
 * @return {object|null}
 */
function getCaConfig(caId) {
  return CONFIG.CA_CONFIG.find(ca => ca.caId === caId) || null;
}

/**
 * Lấy ca học hiện tại dựa vào giờ hiện tại (Asia/Ho_Chi_Minh)
 * @return {object|null} ca config hoặc null nếu ngoài giờ
 */
function getCurrentCa() {
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  return CONFIG.CA_CONFIG.find(ca =>
    minutesNow >= ca.gioBatDau &&
    minutesNow <= ca.gioKetThuc
  ) || null;
}
