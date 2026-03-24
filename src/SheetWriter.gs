// ============================================================
// SheetWriter.gs – Ghi kết quả điểm danh vào Google Sheets
// ============================================================

const HEADER = {
  DANH_SACH: ['studentId', 'hoTen', 'email', 'lopHoc'],
  LICH_HOC:  ['lopId', 'tenLop', 'gpsLat', 'gpsLng', 'banKinhMet', 'ngayHoc', 'gioBatDau', 'gioKetThuc', 'sessionToken'],
  KET_QUA:   [
    'timestamp', 'studentId', 'lopId', 'ngayHoc', 'caId', 'trangThai',
    'gpsExif_Lat', 'gpsExif_Lng', 'gpsIp_Lat', 'gpsIp_Lng',
    'khoangCachMet', 'thoiGianChup', 'tenFile', 'driveFileId', 'ghiChu',
  ],
  BAO_CAO: ['studentId', 'hoTen', 'tongBuoi', 'coMat', 'tre', 'vang', 'suspect', 'tiLe%'],
};

/**
 * Lấy Google Spreadsheet, tạo sheets nếu chưa có
 * @return {Spreadsheet}
 */
function getSpreadsheet() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

/**
 * Lấy sheet theo tên, tạo mới nếu chưa có và thêm header
 * @param {Spreadsheet} ss
 * @param {string} sheetName
 * @param {string[]} headers
 * @return {Sheet}
 */
function getOrCreateSheet(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    // Thêm header row
    sheet.appendRow(headers);
    // Format header: bold, freeze row 1
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#4A86E8')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    // Auto-resize cột
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

/**
 * Khởi tạo tất cả 4 sheets trong Spreadsheet
 * Chạy 1 lần khi setup lần đầu
 */
function ensureSheets() {
  const ss = getSpreadsheet();
  getOrCreateSheet(ss, CONFIG.SHEET.DANH_SACH, HEADER.DANH_SACH);
  getOrCreateSheet(ss, CONFIG.SHEET.LICH_HOC,  HEADER.LICH_HOC);
  getOrCreateSheet(ss, CONFIG.SHEET.KET_QUA,   HEADER.KET_QUA);
  getOrCreateSheet(ss, CONFIG.SHEET.BAO_CAO,   HEADER.BAO_CAO);
  Logger.log('✅ Đã khởi tạo 4 sheets thành công');
}

/**
 * Ghi 1 kết quả điểm danh vào sheet KetQuaDiemDanh
 * @param {{
 *   studentId, lopId, ngayHoc, caId, trangThai,
 *   gpsExifLat, gpsExifLng, gpsIpLat, gpsIpLng,
 *   khoangCachMet, thoiGianChup, tenFile, driveFileId, ghiChu
 * }} data
 * @return {number} row index vừa ghi
 */
function appendResult(data) {
  const ss    = getSpreadsheet();
  const sheet = getOrCreateSheet(ss, CONFIG.SHEET.KET_QUA, HEADER.KET_QUA);

  const row = [
    new Date(),                // timestamp
    data.studentId,
    data.lopId,
    data.ngayHoc,
    data.caId,
    data.trangThai,
    data.gpsExifLat ?? '',
    data.gpsExifLng ?? '',
    data.gpsIpLat   ?? '',
    data.gpsIpLng   ?? '',
    data.khoangCachMet ?? '',
    data.thoiGianChup ?? '',
    data.tenFile,
    data.driveFileId,
    data.ghiChu ?? '',
  ];

  sheet.appendRow(row);
  const rowIndex = sheet.getLastRow();

  // Highlight màu theo trạng thái
  const statusCell = sheet.getRange(rowIndex, 6); // cột trangThai
  const colors = {
    [CONFIG.TRANG_THAI.CO_MAT]:  '#D9EAD3', // xanh nhạt
    [CONFIG.TRANG_THAI.TRE]:     '#FFF2CC', // vàng nhạt
    [CONFIG.TRANG_THAI.VANG]:    '#F4CCCC', // đỏ nhạt
    [CONFIG.TRANG_THAI.SUSPECT]: '#FF0000', // đỏ đậm
    [CONFIG.TRANG_THAI.LOI]:     '#D9D9D9', // xám
  };
  const bgColor = colors[data.trangThai] || '#FFFFFF';
  sheet.getRange(rowIndex, 1, 1, HEADER.KET_QUA.length).setBackground(bgColor);

  // Link đến file Drive trong cột tenFile
  if (data.driveFileId) {
    const driveUrl = `https://drive.google.com/file/d/${data.driveFileId}/view`;
    sheet.getRange(rowIndex, 13).setFormula(
      `=HYPERLINK("${driveUrl}","${data.tenFile}")`
    );
  }

  return rowIndex;
}

/**
 * Tra cứu thông tin học sinh từ sheet DanhSachHocSinh
 * @param {string} studentId
 * @return {{hoTen:string, email:string, lopHoc:string}|null}
 */
function getStudentInfo(studentId) {
  const ss    = getSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET.DANH_SACH);
  if (!sheet) return null;

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === studentId) {
      return { hoTen: data[i][1], email: data[i][2], lopHoc: data[i][3] };
    }
  }
  return null;
}
