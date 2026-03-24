// ============================================================
// GeoChecker.gs – Kiểm tra vị trí GPS và phát hiện bất thường
// ============================================================

/**
 * Tính khoảng cách giữa 2 tọa độ GPS bằng công thức Haversine
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 * @return {number} khoảng cách tính bằng mét
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Bán kính Trái Đất (mét)
  const toRad = deg => deg * Math.PI / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Kiểm tra xem tọa độ EXIF có hợp lệ với lớp học không
 * @param {number} exifLat
 * @param {number} exifLng
 * @param {string} lopId
 * @return {{ok: boolean, distanceMeter: number, reason: string}}
 */
function checkLocation(exifLat, exifLng, lopId) {
  if (exifLat === null || exifLng === null) {
    return { ok: false, distanceMeter: null, reason: 'Ảnh không có dữ liệu GPS' };
  }

  const lopConfig = CONFIG.CLASSES[lopId];
  if (!lopConfig) {
    return { ok: false, distanceMeter: null, reason: `Không tìm thấy lớp: ${lopId}` };
  }

  const dist = haversineDistance(exifLat, exifLng, lopConfig.gpsLat, lopConfig.gpsLng);

  if (dist <= CONFIG.MAX_RADIUS_METER) {
    return { ok: true, distanceMeter: Math.round(dist), reason: 'Trong bán kính hợp lệ' };
  }
  return {
    ok: false,
    distanceMeter: Math.round(dist),
    reason: `Ngoài bán kính ${CONFIG.MAX_RADIUS_METER}m (thực tế: ${Math.round(dist)}m)`,
  };
}

/**
 * So sánh GPS trong EXIF với IP geolocation để phát hiện giả mạo
 * @param {{lat:number, lng:number}} exifGps
 * @param {{lat:number, lng:number}|null} ipGps  (null nếu không lấy được)
 * @return {{suspect: boolean, diffMeter: number|null}}
 */
function detectSuspect(exifGps, ipGps) {
  if (!ipGps || exifGps.lat === null) {
    return { suspect: false, diffMeter: null }; // Không đủ dữ liệu → không flag
  }

  const diff = haversineDistance(exifGps.lat, exifGps.lng, ipGps.lat, ipGps.lng);
  return {
    suspect: diff > CONFIG.SUSPECT_THRESHOLD_METER,
    diffMeter: Math.round(diff),
  };
}

/**
 * Lấy vị trí ước lượng từ IP qua API ipapi.co (miễn phí)
 * Trả về null nếu không lấy được (timeout, ngoại tuyến…)
 * @param {string} ip  địa chỉ IP của client
 * @return {{lat:number, lng:number}|null}
 */
function getIpLocation(ip) {
  if (!ip) return null;
  try {
    const res = UrlFetchApp.fetch(`https://ipapi.co/${ip}/json/`, {
      muteHttpExceptions: true,
      deadline: 5,
    });
    if (res.getResponseCode() !== 200) return null;
    const data = JSON.parse(res.getContentText());
    if (data.latitude && data.longitude) {
      return { lat: parseFloat(data.latitude), lng: parseFloat(data.longitude) };
    }
  } catch (e) {
    Logger.log('getIpLocation error: ' + e.message);
  }
  return null;
}

/**
 * Kiểm tra DateTime trong EXIF có nằm trong cửa sổ điểm danh không
 * @param {string} exifDatetime  format 'YYYY:MM:DD HH:MM:SS'
 * @param {string} caId
 * @return {{ok: boolean, trangThai: string, reason: string}}
 */
function checkTime(exifDatetime, caId) {
  if (!exifDatetime) {
    return { ok: false, trangThai: CONFIG.TRANG_THAI.LOI, reason: 'Ảnh không có timestamp' };
  }

  // Parse 'YYYY:MM:DD HH:MM:SS'
  const parts = exifDatetime.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!parts) {
    return { ok: false, trangThai: CONFIG.TRANG_THAI.LOI, reason: 'Định dạng DateTime không hợp lệ' };
  }

  const photoMin = parseInt(parts[4], 10) * 60 + parseInt(parts[5], 10);
  const ca = getCaConfig(caId);
  if (!ca) {
    return { ok: false, trangThai: CONFIG.TRANG_THAI.LOI, reason: `Không có ca: ${caId}` };
  }

  const checkinDeadline = ca.gioBatDau + CONFIG.CHECKIN_WINDOW_MIN;

  if (photoMin < ca.gioBatDau) {
    return { ok: false, trangThai: CONFIG.TRANG_THAI.VANG, reason: 'Chụp ảnh trước giờ vào ca' };
  }
  if (photoMin > ca.gioKetThuc) {
    return { ok: false, trangThai: CONFIG.TRANG_THAI.VANG, reason: 'Chụp ảnh sau khi kết thúc ca' };
  }
  if (photoMin <= checkinDeadline) {
    return { ok: true, trangThai: CONFIG.TRANG_THAI.CO_MAT, reason: 'Đúng giờ' };
  }
  return { ok: true, trangThai: CONFIG.TRANG_THAI.TRE, reason: `Trễ ${photoMin - ca.gioBatDau} phút` };
}

// ── Unit tests ────────────────────────────────────────────
function haversineTest() {
  // Cùng điểm → 0m
  Logger.log('Same point: ' + haversineDistance(10.7769, 106.7009, 10.7769, 106.7009).toFixed(2) + 'm');
  // Hà Nội → HCM ≈ 1,137km
  const d = haversineDistance(21.0285, 105.8542, 10.7769, 106.7009);
  Logger.log('HN→HCM: ' + (d / 1000).toFixed(1) + 'km (kỳ vọng ~1137km)');
}

function checkTimeTest() {
  Logger.log(JSON.stringify(checkTime('2026:03:23 07:05:00', 'Ca1'))); // CO_MAT
  Logger.log(JSON.stringify(checkTime('2026:03:23 07:20:00', 'Ca1'))); // TRE
  Logger.log(JSON.stringify(checkTime('2026:03:23 06:59:00', 'Ca1'))); // VANG
}
