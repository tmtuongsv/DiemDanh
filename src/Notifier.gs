// ============================================================
// Notifier.gs – Gửi thông báo email cho học sinh và giáo viên
// ============================================================

const EMOJI = {
  CO_MAT:  '✅',
  TRE:     '⏰',
  VANG:    '❌',
  SUSPECT: '⚠️',
  LOI:     '🔴',
};

/**
 * Gửi email xác nhận kết quả điểm danh đến học sinh
 * @param {string} email
 * @param {string} hoTen
 * @param {string} trangThai
 * @param {string} caId
 * @param {string} ngayHoc  'YYYY-MM-DD'
 * @param {string} ghiChu
 */
function sendStudentResult(email, hoTen, trangThai, caId, ngayHoc, ghiChu) {
  if (!email) return;

  const ca   = getCaConfig(caId);
  const icon = EMOJI[trangThai] || '📋';
  const tenCa = ca ? ca.tenCa : caId;

  const subject = `${icon} Điểm danh ${tenCa} ngày ${ngayHoc} – ${trangThai}`;

  const body = `
Chào ${hoTen || 'bạn'},

Kết quả điểm danh của bạn:

  📅 Ngày:      ${ngayHoc}
  🕐 Ca học:    ${tenCa} (${ca ? minutesToTime(ca.gioBatDau) + ' – ' + minutesToTime(ca.gioKetThuc) : ''})
  📊 Trạng thái: ${icon} ${trangThai}
  📝 Ghi chú:   ${ghiChu || 'Không có'}

${trangThai === 'SUSPECT' ? '⚠️ Ảnh điểm danh của bạn đang được giáo viên xem xét do có dấu hiệu bất thường.' : ''}
${trangThai === 'CO_MAT' ? '🎉 Bạn đã điểm danh thành công!' : ''}

---
DiemDanh System – Tự động gửi, không cần trả lời.
`.trim();

  GmailApp.sendEmail(email, subject, body, { name: 'DiemDanh System' });
}

/**
 * Gửi email tóm tắt sau buổi học đến giáo viên
 * @param {string} teacherEmail
 * @param {string} lopId
 * @param {string} caId
 * @param {string} ngayHoc
 * @param {{coMat:number, tre:number, vang:number, suspect:number, total:number}} stats
 */
function sendTeacherSummary(teacherEmail, lopId, caId, ngayHoc, stats) {
  if (!teacherEmail) return;

  const ca    = getCaConfig(caId);
  const tenCa = ca ? ca.tenCa : caId;

  const subject = `📋 Tóm tắt điểm danh ${lopId} – ${tenCa} ngày ${ngayHoc}`;

  const body = `
Kính gửi Thầy/Cô,

Dưới đây là kết quả điểm danh tự động:

  📅 Ngày:           ${ngayHoc}
  🏫 Lớp:            ${lopId}
  🕐 Ca học:         ${tenCa}
  👥 Tổng học sinh:  ${stats.total}

  ✅ Có mặt đúng giờ: ${stats.coMat}
  ⏰ Đi trễ:          ${stats.tre}
  ❌ Vắng:            ${stats.vang}
  ⚠️  Cần xem xét:    ${stats.suspect}

${stats.suspect > 0 ? '⚠️ Vui lòng kiểm tra các mục SUSPECT trong Google Sheets (đánh dấu màu đỏ).' : ''}

Xem chi tiết: https://docs.google.com/spreadsheets/d/${CONFIG.SPREADSHEET_ID}

---
DiemDanh System – Tự động gửi, không cần trả lời.
`.trim();

  GmailApp.sendEmail(teacherEmail, subject, body, { name: 'DiemDanh System' });
}

/**
 * Chuyển phút từ 00:00 → chuỗi HH:MM
 * @param {number} minutes
 * @return {string}
 */
function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}
