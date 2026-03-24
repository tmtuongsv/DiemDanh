// ============================================================
// DriveHandler.gs – Quản lý cấu trúc thư mục Drive & file
// ============================================================
// Cấu trúc: Root/YYYY-MM-DD/Ca1..Ca5/{studentId}_{token}_{ts}.jpg
// ============================================================

/**
 * Lấy hoặc tạo folder con theo tên trong folder cha
 * @param {Folder} parentFolder
 * @param {string} name
 * @return {Folder}
 */
function getOrCreateSubFolder(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

/**
 * Lấy/tạo folder ngày: Root/YYYY-MM-DD
 * @param {string} dateStr 'YYYY-MM-DD'
 * @return {Folder}
 */
function getDayFolder(dateStr) {
  const root = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);
  return getOrCreateSubFolder(root, dateStr);
}

/**
 * Lấy/tạo folder ca: Root/YYYY-MM-DD/CaX
 * @param {string} dateStr
 * @param {string} caId  'Ca1'..'Ca5'
 * @return {Folder}
 */
function getCaFolder(dateStr, caId) {
  const dayFolder = getDayFolder(dateStr);
  return getOrCreateSubFolder(dayFolder, caId);
}

/**
 * Parse tên file thành metadata
 * Format: {studentId}_{token}_{yyyyMMddHHmmss}.ext
 * Ví dụ: HS001_ABC12345_20260323181500.jpg
 * @param {string} fileName
 * @return {{studentId:string, token:string, tsStr:string, date:string, caId:string}|null}
 */
function parseFileName(fileName) {
  // Bỏ phần mở rộng
  const baseName = fileName.replace(/\.[^/.]+$/, '');
  const parts = baseName.split('_');

  if (parts.length < 3) return null;

  const studentId = parts[0];
  const token     = parts[1];
  const tsStr     = parts[2]; // yyyyMMddHHmmss

  if (!/^\d{14}$/.test(tsStr)) return null;

  // Parse timestamp từ tên file
  const year  = tsStr.slice(0, 4);
  const month = tsStr.slice(4, 6);
  const day   = tsStr.slice(6, 8);
  const hour  = parseInt(tsStr.slice(8, 10), 10);
  const min   = parseInt(tsStr.slice(10, 12), 10);
  const date  = `${year}-${month}-${day}`;

  // Xác định ca dựa vào giờ trong tên file
  const minutesOfDay = hour * 60 + min;
  const ca = CONFIG.CA_CONFIG.find(c =>
    minutesOfDay >= c.gioBatDau &&
    minutesOfDay <= c.gioKetThuc
  );

  return {
    studentId,
    token,
    tsStr,
    dateStr: date,
    caId: ca ? ca.caId : null,
    minutesOfDay,
  };
}

/**
 * Di chuyển file từ folder root vào đúng folder Ngày/Ca
 * Gọi sau khi xác minh thành công
 * @param {string} fileId
 * @param {string} dateStr
 * @param {string} caId
 */
function moveFileToCaFolder(fileId, dateStr, caId) {
  const file      = DriveApp.getFileById(fileId);
  const caFolder  = getCaFolder(dateStr, caId);
  const rootFolder = DriveApp.getFolderById(CONFIG.ROOT_FOLDER_ID);

  caFolder.addFile(file);
  rootFolder.removeFile(file); // xóa khỏi root
}

/**
 * Sinh tên file chuẩn để học sinh đặt khi upload
 * @param {string} studentId
 * @param {string} token
 * @return {string}  e.g. HS001_ABC12345_20260323181500.jpg
 */
function buildFileName(studentId, token) {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const ts = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}` +
             `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${studentId}_${token}_${ts}.jpg`;
}

// ── Unit test ──────────────────────────────────────────────
function parseFileNameTest() {
  const cases = [
    'HS001_ABC12345_20260323181500.jpg',  // Ca5 hợp lệ
    'HS002_XY_20260323.jpg',              // Sai format
    'HS003_DEF67890_20260323070100.jpg',  // Ca1
  ];
  cases.forEach(f => Logger.log(f + ' → ' + JSON.stringify(parseFileName(f))));
}
