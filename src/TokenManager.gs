// ============================================================
// TokenManager.gs – Quản lý session token điểm danh
// ============================================================
// Tên file ảnh format: {studentId}_{token}_{yyyyMMddHHmmss}.jpg
// Token = 8 ký tự base36, gắn với studentId + caId + ngày
// Lưu trạng thái token đã dùng trong PropertiesService (Script scope)
// ============================================================

/**
 * Sinh session token mới cho 1 học sinh / ca / ngày
 * @param {string} studentId
 * @param {string} caId  e.g. 'Ca1'
 * @param {string} dateStr 'YYYY-MM-DD'
 * @return {string} token 8 ký tự
 */
function generateToken(studentId, caId, dateStr) {
  const raw = `${studentId}|${caId}|${dateStr}|${Date.now()}`;
  const hash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    raw,
    Utilities.Charset.UTF_8
  );
  // Lấy 4 byte đầu → số nguyên → base36 → pad 8 ký tự
  const num = ((hash[0] & 0xFF) << 24) | ((hash[1] & 0xFF) << 16) |
              ((hash[2] & 0xFF) << 8)  |  (hash[3] & 0xFF);
  const token = Math.abs(num).toString(36).toUpperCase().padStart(8, '0').slice(0, 8);

  // Lưu metadata token vào PropertiesService
  const props = PropertiesService.getScriptProperties();
  const meta = {
    studentId,
    caId,
    dateStr,
    createdAt: Date.now(),
    used: false,
  };
  props.setProperty(`TOKEN_${token}`, JSON.stringify(meta));

  return token;
}

/**
 * Xác thực token: còn hạn, chưa dùng, đúng chủ
 * @param {string} token
 * @param {string} studentId
 * @param {string} caId
 * @return {{valid: boolean, reason: string}}
 */
function validateToken(token, studentId, caId) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(`TOKEN_${token}`);

  if (!raw) return { valid: false, reason: 'Token không tồn tại' };

  const meta = JSON.parse(raw);

  if (meta.used) return { valid: false, reason: 'Token đã được sử dụng' };

  const ageMin = (Date.now() - meta.createdAt) / 60000;
  if (ageMin > CONFIG.TOKEN_EXPIRY_MIN)
    return { valid: false, reason: `Token hết hạn (${Math.round(ageMin)} phút)` };

  if (meta.studentId !== studentId)
    return { valid: false, reason: 'Token không thuộc học sinh này' };

  if (meta.caId !== caId)
    return { valid: false, reason: `Token dành cho ${meta.caId}, không phải ${caId}` };

  return { valid: true, reason: 'OK' };
}

/**
 * Đánh dấu token đã dùng (gọi sau khi xử lý thành công)
 * @param {string} token
 */
function markTokenUsed(token) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(`TOKEN_${token}`);
  if (!raw) return;
  const meta = JSON.parse(raw);
  meta.used = true;
  meta.usedAt = Date.now();
  props.setProperty(`TOKEN_${token}`, JSON.stringify(meta));
}

/**
 * Dọn dẹp token cũ hơn 24 giờ (gọi bằng time-based trigger hàng ngày)
 */
function cleanupExpiredTokens() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties();
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;

  Object.keys(allProps).forEach(key => {
    if (!key.startsWith('TOKEN_')) return;
    try {
      const meta = JSON.parse(allProps[key]);
      if (meta.createdAt < cutoff) props.deleteProperty(key);
    } catch (e) {
      props.deleteProperty(key);
    }
  });
}

// ── Unit test ──────────────────────────────────────────────
function tokenTest() {
  const token = generateToken('HS001', 'Ca1', '2026-03-23');
  Logger.log('Token sinh ra: ' + token);

  let res = validateToken(token, 'HS001', 'Ca1');
  Logger.log('Lần 1 (phải hợp lệ): ' + JSON.stringify(res));

  markTokenUsed(token);

  res = validateToken(token, 'HS001', 'Ca1');
  Logger.log('Lần 2 (phải lỗi đã dùng): ' + JSON.stringify(res));
}
