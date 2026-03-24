// ============================================================
// Code.gs – Entry point chính của DiemDanh MVP
// ============================================================
// Serves Web App + xử lý pipeline điểm danh
// ============================================================

/**
 * [Web App] Serve HTML
 */
function doGet(e) {
  // HTML mode: inject URL thật vào template
  const tpl = HtmlService.createTemplateFromFile('WebApp');
  tpl.execUrl = ScriptApp.getService().getUrl();
  return tpl.evaluate()
    .setTitle('DiemDanh – Điểm Danh Online')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * [Web App] API endpoint nhận request từ WebApp.html
 * Hỗ trợ action: getToken, uploadFile
 */
function doPost(e) {
  const output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);

  try {
    const params = JSON.parse(e.postData.contents);
    let result;

    switch (params.action) {
      case 'getToken':
        result = actionGetToken(params);
        break;
      case 'uploadFile':
        result = actionUploadFile(params, e);
        break;
      default:
        result = { success: false, message: 'Action không hợp lệ: ' + params.action };
    }

    output.setContent(JSON.stringify(result));
  } catch (err) {
    output.setContent(JSON.stringify({ success: false, message: err.message }));
  }

  return output;
}

/**
 * [Web App] Xử lý AJAX call từ giao diện qua google.script.run
 */
function handleClientAction(action, params) {
  try {
    let result;
    switch (action) {
      case 'getToken':
        result = actionGetToken(params);
        break;
      case 'uploadFile':
        result = actionUploadFile(params, null);
        break;
      default:
        result = { success: false, message: 'Action không hợp lệ: ' + action };
    }
    return JSON.stringify(result);
  } catch (err) {
    return JSON.stringify({ success: false, message: err.message });
  }
}

// ── Action: Sinh token cho học sinh ───────────────────────
/**
 * @param {{studentId:string, caId:string, lopId:string}} params
 */
function actionGetToken(params) {
  const { studentId, caId, lopId } = params;

  if (!studentId || !caId || !lopId)
    return { success: false, message: 'Thiếu thông tin: studentId, caId, lopId' };

  // Kiểm tra học sinh tồn tại
  const student = getStudentInfo(studentId);
  if (!student)
    return { success: false, message: `Không tìm thấy học sinh: ${studentId}` };

  // Kiểm tra đúng lớp
  if (student.lopHoc !== lopId)
    return { success: false, message: 'Học sinh không thuộc lớp này' };

  // Kiểm tra ca hợp lệ
  const ca = getCaConfig(caId);
  if (!ca)
    return { success: false, message: `Ca không tồn tại: ${caId}` };

  const today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const token = generateToken(studentId, caId, today);
  const fileName = buildFileName(studentId, token);

  return {
    success: true,
    token,
    fileName,
    caId,
    tenCa: ca.tenCa,
    ngayHoc: today,
    studentId,
    hoTen: student.hoTen,
    message: `Token sinh thành công, có hiệu lực trong ${CONFIG.TOKEN_EXPIRY_MIN} phút`,
  };
}

// ── Action: Xử lý file upload ─────────────────────────────
/**
 * @param {{studentId, caId, lopId, ngayHoc, fileName, clientIp}} params
 * @param {object} e  Apps Script event (chứa file blob nếu multipart)
 */
function actionUploadFile(params, e) {
  const { studentId, caId, lopId, ngayHoc, fileName, clientIp } = params;

  // Parse file từ base64 (client gửi base64-encoded JPEG)
  const base64Data = params.fileBase64;
  if (!base64Data)
    return { success: false, message: 'Không nhận được dữ liệu ảnh' };

  const blob = Utilities.newBlob(
    Utilities.base64Decode(base64Data),
    'image/jpeg',
    fileName || 'photo.jpg'
  );

  return processBlob(blob, { studentId, caId, lopId, ngayHoc, clientIp, fileName });
}

// ── Pipeline chính xử lý ảnh ─────────────────────────────
/**
 * Orchestrate toàn bộ luồng xác minh + ghi kết quả
 * @param {Blob} blob
 * @param {{studentId, caId, lopId, ngayHoc, clientIp, fileName}} meta
 * @return {{success:boolean, trangThai:string, message:string}}
 */
function processBlob(blob, meta) {
  const { studentId, caId, lopId, ngayHoc, clientIp, fileName } = meta;

  // 1. Parse tên file lấy token
  const parsed = parseFileName(fileName);
  if (!parsed)
    return { success: false, trangThai: CONFIG.TRANG_THAI.LOI, message: 'Tên file không đúng format' };

  const { token } = parsed;

  // 2. Xác thực token
  const tokenCheck = validateToken(token, studentId, caId);
  if (!tokenCheck.valid)
    return { success: false, trangThai: CONFIG.TRANG_THAI.LOI, message: tokenCheck.reason };

  // 3. Đọc EXIF
  const exif = extractExif(blob);
  if (exif.error) Logger.log('EXIF warning: ' + exif.error);

  // 4. Kiểm tra thời gian
  const timeCheck = checkTime(exif.datetime, caId);

  // 5. Kiểm tra GPS
  const locCheck = checkLocation(exif.lat, exif.lng, lopId);

  // 6. So sánh GPS vs IP
  const ipGps   = getIpLocation(clientIp);
  const suspectCheck = detectSuspect({ lat: exif.lat, lng: exif.lng }, ipGps);

  // 7. Xác định trạng thái cuối
  let trangThai = timeCheck.trangThai;
  let ghiChu    = timeCheck.reason;

  if (!locCheck.ok) {
    trangThai = CONFIG.TRANG_THAI.VANG;
    ghiChu    = locCheck.reason;
  }

  if (suspectCheck.suspect) {
    trangThai = CONFIG.TRANG_THAI.SUSPECT;
    ghiChu   += ` | GPS vs IP lệch ${suspectCheck.diffMeter}m`;
  }

  // 8. Upload ảnh lên Drive → đúng folder Ngày/Ca
  const caFolder = getCaFolder(ngayHoc, caId);
  const uploadedFile = caFolder.createFile(blob);
  const driveFileId  = uploadedFile.getId();

  // 9. Đánh dấu token đã dùng
  markTokenUsed(token);

  // 10. Ghi kết quả vào Sheets
  appendResult({
    studentId, lopId, ngayHoc, caId, trangThai,
    gpsExifLat:    exif.lat,
    gpsExifLng:    exif.lng,
    gpsIpLat:      ipGps?.lat ?? null,
    gpsIpLng:      ipGps?.lng ?? null,
    khoangCachMet: locCheck.distanceMeter,
    thoiGianChup:  exif.datetime,
    tenFile:       fileName,
    driveFileId,
    ghiChu,
  });

  // 11. Thông báo học sinh
  const student = getStudentInfo(studentId);
  if (student?.email) {
    sendStudentResult(student.email, student.hoTen, trangThai, caId, ngayHoc, ghiChu);
  }

  return {
    success: true,
    trangThai,
    message: ghiChu,
    driveFileId,
  };
}

// ── Setup & Triggers ──────────────────────────────────────

/**
 * Chạy 1 lần khi setup lần đầu:
 * - Tạo 4 Sheets
 * - Tạo time-based trigger dọn token hàng ngày
 */
function initialSetup() {
  ensureSheets();

  // Trigger dọn token lúc 3:00 sáng mỗi ngày
  ScriptApp.newTrigger('cleanupExpiredTokens')
    .timeBased()
    .atHour(3)
    .everyDays(1)
    .create();

  Logger.log('✅ Setup hoàn tất!');
}

/**
 * Test toàn bộ pipeline với dữ liệu giả
 */
function debugReadLogs() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET.KET_QUA);
  const data = sheet.getDataRange().getValues();
  Logger.log('Total rows: ' + data.length);
  if (data.length > 1) {
    Logger.log('Last row: ' + JSON.stringify(data[data.length - 1]));
  }
}

function integrationTest() {
  // Sinh token
  const tokenRes = actionGetToken({ studentId: 'HS001', caId: 'Ca1', lopId: 'LOP01' });
  Logger.log('Token response: ' + JSON.stringify(tokenRes));
}
