import {
  getVjuAdminFormTemplate,
  type VjuAdminFormInput,
  type VjuAdminFormTemplateKey,
} from "@/utils/export/vju-admin-forms";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function packStoredZip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;

    const local = new Uint8Array(30 + nameBytes.length + size);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true); // store
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(file.data, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + eocd.length);
  let pos = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function paragraph(text: string, opts: { bold?: boolean; center?: boolean; sizePt?: number } = {}): string {
  const jc = opts.center ? `<w:jc w:val="center"/>` : "";
  const bold = opts.bold ? "<w:b/>" : "";
  const sz = opts.sizePt ? `<w:sz w:val="${opts.sizePt * 2}"/><w:szCs w:val="${opts.sizePt * 2}"/>` : "";
  return `<w:p><w:pPr>${jc}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>${bold}${sz}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function formatDateLine(raw?: Date | string): string {
  const d = raw instanceof Date ? raw : raw ? new Date(raw) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  const dd = String(valid.getDate()).padStart(2, "0");
  const mm = String(valid.getMonth() + 1).padStart(2, "0");
  return `Hà Nội, ngày ${dd} tháng ${mm} năm ${valid.getFullYear()}`;
}

export function buildVjuAdminFormDocxBytes(
  templateKey: VjuAdminFormTemplateKey,
  input: VjuAdminFormInput
): Uint8Array {
  const tpl = getVjuAdminFormTemplate(templateKey);
  const clubLabel = input.clubCode ? `${input.clubName} (${input.clubCode})` : input.clubName;
  const timeRange = [input.startTime, input.endTime].filter(Boolean).join(" → ") || "Chưa xác định";
  const participants = input.expectedParticipants != null && String(input.expectedParticipants).trim()
    ? `${input.expectedParticipants} sinh viên / người tham dự`
    : "Chưa cập nhật";
  const requester = [input.requesterName, input.requesterStudentCode ? `MSSV: ${input.requesterStudentCode}` : "", input.requesterEmail]
    .filter(Boolean)
    .join(" · ") || "Ban Chủ nhiệm CLB";

  const bodyXml = [
    paragraph("ĐẠI HỌC QUỐC GIA HÀ NỘI — TRƯỜNG ĐẠI HỌC VIỆT NHẬT (VJU)", { bold: true, center: true, sizePt: 11 }),
    paragraph("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM — Độc lập - Tự do - Hạnh phúc", { bold: true, center: true, sizePt: 11 }),
    paragraph(`${tpl.code} · ${formatDateLine(input.issuedDate)}`, { center: true, sizePt: 10 }),
    paragraph(""),
    paragraph(tpl.title.toUpperCase(), { bold: true, center: true, sizePt: 14 }),
    paragraph(`Kính gửi: ${tpl.recipient}`, { bold: true, sizePt: 11 }),
    paragraph(""),
    paragraph("I. THÔNG TIN ĐƠN VỊ & NGƯỜI ĐỀ NGHỊ", { bold: true, sizePt: 12 }),
    paragraph(`• Câu lạc bộ / Đơn vị: ${clubLabel}`, { sizePt: 11 }),
    paragraph(`• Ban chuyên môn phụ trách: ${input.departmentName || "Ban Tổ chức CLB"}`, { sizePt: 11 }),
    paragraph(`• Đại diện liên hệ: ${requester}`, { sizePt: 11 }),
    paragraph(""),
    paragraph("II. NỘI DUNG CHI TIẾT SỰ KIỆN / ĐỀ XUẤT", { bold: true, sizePt: 12 }),
    paragraph(`• Tên hoạt động / sự kiện: ${input.eventTitle}`, { sizePt: 11 }),
    paragraph(`• Thời gian tổ chức: ${timeRange}`, { sizePt: 11 }),
    paragraph(`• Địa điểm / Phòng đề xuất: ${input.location || "Cơ sở Mỹ Đình / Hòa Lạc - VJU"}`, { sizePt: 11 }),
    paragraph(`• Quy mô dự kiến: ${participants}`, { sizePt: 11 }),
    paragraph(`• Mô tả nội dung: ${input.description || tpl.summary}`, { sizePt: 11 }),
    paragraph(""),
    paragraph("III. CAM KẾT & XÁC NHẬN PHÊ DUYỆT", { bold: true, sizePt: 12 }),
    paragraph(
      `Ban Chủ nhiệm ${clubLabel} cam kết tổ chức hoạt động đúng nội dung đăng ký, bảo đảm an toàn, giữ gìn cơ sở vật chất và gửi báo cáo tổng kết kèm danh sách điểm danh cho Đoàn Thanh niên & Phòng CTSV sau khi kết thúc.`,
      { sizePt: 11 }
    ),
    paragraph(""),
    paragraph("ĐẠI DIỆN CÂU LẠC BỘ          |          XÁC NHẬN ĐOÀN THANH NIÊN VJU          |          PHÒNG CTSV / BGH", { bold: true, center: true, sizePt: 10 }),
    paragraph("(Ký, ghi rõ họ tên)                                    (Ký, ghi rõ họ tên)                                        (Ký, đóng dấu)", { center: true, sizePt: 10 }),
  ].join("");

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `</Types>`;

  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}<w:sectPr/></w:body></w:document>`;

  const enc = new TextEncoder();
  return packStoredZip([
    { name: "[Content_Types].xml", data: enc.encode(contentTypes) },
    { name: "_rels/.rels", data: enc.encode(rels) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
  ]);
}

export function buildVjuAdminFormDocxFileName(
  templateKey: VjuAdminFormTemplateKey,
  eventTitle: string
): string {
  const tpl = getVjuAdminFormTemplate(templateKey);
  const slug = eventTitle
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "su-kien";
  return `${tpl.code}_${slug}.docx`;
}

export function buildVjuAdminFormDocxFile(
  templateKey: VjuAdminFormTemplateKey,
  input: VjuAdminFormInput
): File {
  const bytes = buildVjuAdminFormDocxBytes(templateKey, input);
  const fileName = buildVjuAdminFormDocxFileName(templateKey, input.eventTitle);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy.buffer], fileName, { type: DOCX_MIME });
}
