// ============================================================
// ExifParser.gs – Đọc metadata EXIF từ file ảnh JPEG
// ============================================================
// Tự parse binary JPEG, không dùng thư viện bên ngoài.
// Trích xuất: GPSLatitude, GPSLongitude, DateTime, Make, Model
// ============================================================

/**
 * Đọc EXIF từ Blob JPEG, trả về object metadata
 * @param {Blob} blob
 * @return {{lat:number|null, lng:number|null, datetime:string|null, make:string|null, model:string|null, error:string|null}}
 */
function extractExif(blob) {
  const result = { lat: null, lng: null, datetime: null, make: null, model: null, error: null };

  try {
    const bytes = blob.getBytes();
    const view  = new DataView_(bytes);

    // Kiểm tra SOI marker (FF D8)
    if (view.getUint16(0) !== 0xFFD8) {
      result.error = 'Không phải file JPEG hợp lệ';
      return result;
    }

    // Tìm APP1 segment chứa EXIF (FF E1)
    let offset = 2;
    while (offset < bytes.length - 4) {
      const marker = view.getUint16(offset);
      const length = view.getUint16(offset + 2);

      if (marker === 0xFFE1) {
        // Kiểm tra chữ ký "Exif\0\0"
        const exifHeader = view.getString(offset + 4, 6);
        if (exifHeader === 'Exif\x00\x00') {
          parseIfd(view, offset + 10, result);
        }
        break;
      }

      if (marker === 0xFFDA) break; // SOS – hết header
      offset += 2 + length;
    }
  } catch (e) {
    result.error = 'Lỗi parse EXIF: ' + e.message;
  }

  return result;
}

/** Giả lập DataView trên mảng byte của Apps Script */
function DataView_(bytes) {
  this.bytes = bytes;

  this.getUint8 = function(offset) {
    return this.bytes[offset] & 0xFF;
  };
  this.getUint16 = function(offset, le) {
    if (le) return (this.getUint8(offset + 1) << 8) | this.getUint8(offset);
    return (this.getUint8(offset) << 8) | this.getUint8(offset + 1);
  };
  this.getUint32 = function(offset, le) {
    const b = [0,1,2,3].map(i => this.getUint8(offset + i));
    if (le) return ((b[3]<<24)|(b[2]<<16)|(b[1]<<8)|b[0]) >>> 0;
    return ((b[0]<<24)|(b[1]<<16)|(b[2]<<8)|b[3]) >>> 0;
  };
  this.getInt32 = function(offset, le) {
    const u = this.getUint32(offset, le);
    return u > 0x7FFFFFFF ? u - 0x100000000 : u;
  };
  this.getString = function(offset, length) {
    return String.fromCharCode(...this.bytes.slice(offset, offset + length));
  };
}

/** Parse IFD entry và điền vào result */
function parseIfd(view, tiffStart, result) {
  // Kiểm tra byte order: 'II' (little endian) hoặc 'MM' (big endian)
  const byteOrder = view.getString(tiffStart, 2);
  const le = (byteOrder === 'II');

  // Offset tới IFD0
  const ifd0Offset = tiffStart + view.getUint32(tiffStart + 4, le);
  const entryCount = view.getUint16(ifd0Offset, le);

  let gpsIfdOffset = null;
  let exifIfdOffset = null;

  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifd0Offset + 2 + i * 12;
    const tag   = view.getUint16(entryOffset, le);
    const type  = view.getUint16(entryOffset + 2, le);
    const count = view.getUint32(entryOffset + 4, le);
    const valOff = entryOffset + 8;

    switch (tag) {
      case 0x010F: // Make
        result.make = readAscii(view, tiffStart, type, count, valOff, le);
        break;
      case 0x0110: // Model
        result.model = readAscii(view, tiffStart, type, count, valOff, le);
        break;
      case 0x0132: // DateTime
        result.datetime = readAscii(view, tiffStart, type, count, valOff, le);
        break;
      case 0x8825: // GPSInfo IFD pointer
        gpsIfdOffset = tiffStart + view.getUint32(valOff, le);
        break;
      case 0x8769: // Exif IFD pointer (dự phòng lấy DateTimeOriginal)
        exifIfdOffset = tiffStart + view.getUint32(valOff, le);
        break;
    }
  }

  // Parse GPS Sub-IFD
  if (gpsIfdOffset) {
    const gpsCnt = view.getUint16(gpsIfdOffset, le);
    let latRef = 'N', lngRef = 'E', lat = null, lng = null;
    for (let i = 0; i < gpsCnt; i++) {
      const e = gpsIfdOffset + 2 + i * 12;
      const tag  = view.getUint16(e, le);
      const type = view.getUint16(e + 2, le);
      const cnt  = view.getUint32(e + 4, le);
      const vo   = e + 8;
      switch (tag) {
        case 1: latRef = view.getString(tiffStart + view.getUint32(vo, le), 1); break;
        case 2: lat = readRational3(view, tiffStart + view.getUint32(vo, le), le); break;
        case 3: lngRef = view.getString(tiffStart + view.getUint32(vo, le), 1); break;
        case 4: lng = readRational3(view, tiffStart + view.getUint32(vo, le), le); break;
      }
    }
    if (lat !== null) result.lat = latRef === 'S' ? -lat : lat;
    if (lng !== null) result.lng = lngRef === 'W' ? -lng : lng;
  }

  // Lấy DateTimeOriginal từ Exif IFD nếu chưa có
  if (exifIfdOffset && !result.datetime) {
    const cnt = view.getUint16(exifIfdOffset, le);
    for (let i = 0; i < cnt; i++) {
      const e = exifIfdOffset + 2 + i * 12;
      const tag  = view.getUint16(e, le);
      const type = view.getUint16(e + 2, le);
      const count = view.getUint32(e + 4, le);
      if (tag === 0x9003) { // DateTimeOriginal
        result.datetime = readAscii(view, tiffStart, type, count, e + 8, le);
      }
    }
  }
}

/** Đọc chuỗi ASCII từ EXIF */
function readAscii(view, tiffStart, type, count, valOff, le) {
  if (type !== 2) return null;
  const offset = count <= 4 ? valOff : tiffStart + view.getUint32(valOff, le);
  let str = '';
  for (let i = 0; i < count - 1; i++) str += String.fromCharCode(view.getUint8(offset + i));
  return str.trim();
}

/** Đọc 3 rational GPS (độ, phút, giây) → decimal */
function readRational3(view, offset, le) {
  const deg = view.getUint32(offset, le) / view.getUint32(offset + 4, le);
  const min = view.getUint32(offset + 8, le) / view.getUint32(offset + 12, le);
  const sec = view.getUint32(offset + 16, le) / view.getUint32(offset + 20, le);
  return deg + min / 60 + sec / 3600;
}

// ── Unit test (cần file JPEG thực tế) ────────────────────
function exifTest() {
  // Thay FILE_ID bằng ID một ảnh JPEG thực tế trên Drive
  const FILE_ID = 'REPLACE_WITH_TEST_JPEG_FILE_ID';
  const blob = DriveApp.getFileById(FILE_ID).getBlob();
  const exif = extractExif(blob);
  Logger.log('EXIF result: ' + JSON.stringify(exif));
}
