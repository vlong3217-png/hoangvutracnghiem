import katex from 'katex';

// Bảng màu chữ nổi bật cho nút "A" trên thanh công cụ
// hex: màu chuẩn hiển thị trên nền tối (Phòng thi / Soạn thảo câu hỏi)
// lightHex: màu tương phản tự động khi hiển thị trên thẻ nền trắng (Trang Quản lý / Kết quả)
export const RICH_TEXT_COLORS = [
  { id: 'default', name: 'Mặc định', hex: '', lightHex: '' },
  { id: 'white', name: 'Trắng', hex: '#ffffff', lightHex: '#0f172a' },
  { id: 'yellow', name: 'Vàng', hex: '#facc15', lightHex: '#b45309' },
  { id: 'orange', name: 'Cam', hex: '#fb923c', lightHex: '#c2410c' },
  { id: 'red', name: 'Đỏ', hex: '#f87171', lightHex: '#dc2626' },
  { id: 'pink', name: 'Hồng', hex: '#f472b6', lightHex: '#be185d' },
  { id: 'purple', name: 'Tím', hex: '#c084fc', lightHex: '#7e22ce' },
  { id: 'blue', name: 'Xanh dương', hex: '#38bdf8', lightHex: '#0369a1' },
  { id: 'teal', name: 'Xanh ngọc', hex: '#2dd4bf', lightHex: '#0f766e' },
  { id: 'green', name: 'Xanh lá', hex: '#4ade80', lightHex: '#15803d' },
  { id: 'dark', name: 'Đen đậm', hex: '#0f172a', lightHex: '#0f172a' }
];

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderLatexToHtml(latex) {
  const clean = String(latex || '').trim();
  if (!clean) return '';
  try {
    return katex.renderToString(clean, {
      throwOnError: false,
      displayMode: false,
      strict: false
    });
  } catch {
    return escapeHtml(clean);
  }
}

export function parseCssColorToRgb(colorStr) {
  if (!colorStr) return null;
  const raw = String(colorStr).trim().toLowerCase();
  if (!raw) return null;

  const hex6 = raw.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  const hex3 = raw.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const [r, g, b] = hex3[1].split('').map(ch => parseInt(ch + ch, 16));
    return { r, g, b };
  }

  const rgbMatch = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return {
      r: Math.min(255, parseInt(rgbMatch[1], 10)),
      g: Math.min(255, parseInt(rgbMatch[2], 10)),
      b: Math.min(255, parseInt(rgbMatch[3], 10))
    };
  }

  return null;
}

export function rgbToHex({ r, g, b }) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getRelativeLuminance({ r, g, b }) {
  const chan = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

/**
 * Điều chỉnh màu chữ khi hiển thị trên nền trắng sáng (Quản lý câu hỏi, Kết quả, thẻ trắng)
 * để các màu quá sáng như Trắng, Vàng sáng vẫn rõ nét và giữ đúng sắc thái màu.
 */
export function adaptColorForLightBg(colorStr) {
  if (!colorStr) return '';
  const rgb = parseCssColorToRgb(colorStr);
  if (!rgb) return '';

  const normalizedHex = rgbToHex(rgb).toLowerCase();
  const preset = RICH_TEXT_COLORS.find(c => c.hex && c.hex.toLowerCase() === normalizedHex);
  if (preset) {
    return preset.lightHex || normalizedHex;
  }

  const lum = getRelativeLuminance(rgb);
  // Màu trắng hoặc gần trắng -> chuyển sang xám đen đậm dễ đọc trên nền trắng
  if (lum > 0.86) {
    return '#0f172a';
  }
  // Màu pastel / sáng chói -> làm đậm cùng tông màu để đảm bảo độ tương phản
  if (lum > 0.42) {
    const factor = 0.52;
    return rgbToHex({
      r: rgb.r * factor,
      g: rgb.g * factor,
      b: rgb.b * factor
    });
  }

  return normalizedHex;
}

export function normalizeColorValue(colorStr) {
  if (!colorStr) return '';
  const rgb = parseCssColorToRgb(colorStr);
  if (rgb) return rgbToHex(rgb).toLowerCase();
  const clean = String(colorStr).trim();
  if (/^#[0-9a-fA-F]{3,6}$/.test(clean)) return clean.toLowerCase();
  return '';
}

// Cho phép các thẻ định dạng hợp lệ, tự động escape dấu "<" rời rạc (ví dụ "x < 5") để không mất chữ
const ALLOWED_TAG_REGEX = /<(\/?(?:b|strong|i|em|u|s|strike|del|sup|sub|br|span|font|div|p))(\s[^<>]*)?>/gi;

function protectStrayAngleBrackets(raw) {
  let result = '';
  let lastIdx = 0;
  const str = String(raw || '');
  ALLOWED_TAG_REGEX.lastIndex = 0;
  let match;

  while ((match = ALLOWED_TAG_REGEX.exec(str)) !== null) {
    const before = str.slice(lastIdx, match.index);
    result += before.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    result += match[0];
    lastIdx = match.index + match[0].length;
  }
  result += str.slice(lastIdx).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return result;
}

// Chuyển đổi cú pháp Markdown cũ (**đậm**, *nghiêng*, ~~gạch ngang~~) trên text thuần thành HTML định dạng thật
function convertLegacyMarkdownInText(plainText) {
  if (!plainText) return '';
  let escaped = escapeHtml(plainText);

  // **in đậm**
  escaped = escaped.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  // ~~gạch ngang~~
  escaped = escaped.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  // *in nghiêng* (không ăn vào **)
  escaped = escaped.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<i>$2</i>');
  // Xuống dòng \n -> <br>
  escaped = escaped.replace(/\r?\n/g, '<br>');

  return escaped;
}

function renderNodeToHtml(node, options = {}) {
  const {
    mode = 'display', // 'display' | 'canonical' | 'editor'
    variant = 'dark'  // 'dark' | 'light'
  } = options;

  if (node.nodeType === 3) {
    // Text node
    return convertLegacyMarkdownInText(node.nodeValue || '');
  }

  if (node.nodeType !== 1) {
    return '';
  }

  const el = node;
  const tag = el.tagName.toUpperCase();

  // Khối công thức Toán / Hóa học (data-latex)
  if (el.hasAttribute && el.hasAttribute('data-latex')) {
    const latex = (el.getAttribute('data-latex') || el.textContent || '').trim();
    if (!latex) return '';
    const escapedLatex = escapeHtml(latex);

    if (mode === 'canonical') {
      return `<span data-latex="${escapedLatex}">${escapedLatex}</span>`;
    }

    const katexHtml = renderLatexToHtml(latex);
    if (mode === 'editor') {
      return `<span class="rt-math rt-math-editable" contenteditable="false" data-latex="${escapedLatex}" title="Nhấp để sửa công thức">${katexHtml}</span>`;
    }

    return `<span class="rt-math" data-latex="${escapedLatex}">${katexHtml}</span>`;
  }

  if (tag === 'BR') {
    return '<br>';
  }

  let childrenHtml = '';
  const childNodes = Array.from(el.childNodes || []);
  for (let i = 0; i < childNodes.length; i++) {
    childrenHtml += renderNodeToHtml(childNodes[i], options);
  }

  if (tag === 'B' || tag === 'STRONG') {
    return childrenHtml ? `<b>${childrenHtml}</b>` : '';
  }
  if (tag === 'I' || tag === 'EM') {
    return childrenHtml ? `<i>${childrenHtml}</i>` : '';
  }
  if (tag === 'U') {
    return childrenHtml ? `<u>${childrenHtml}</u>` : '';
  }
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') {
    return childrenHtml ? `<s>${childrenHtml}</s>` : '';
  }
  if (tag === 'SUP') {
    return childrenHtml ? `<sup>${childrenHtml}</sup>` : '';
  }
  if (tag === 'SUB') {
    return childrenHtml ? `<sub>${childrenHtml}</sub>` : '';
  }

  if (tag === 'SPAN' || tag === 'FONT') {
    if (!childrenHtml) return '';

    let wrapped = childrenHtml;
    const style = el.style || {};
    const fontWeight = String(style.fontWeight || '').toLowerCase();
    const fontStyle = String(style.fontStyle || '').toLowerCase();
    const textDeco = String(style.textDecoration || style.textDecorationLine || '').toLowerCase();
    const vAlign = String(style.verticalAlign || '').toLowerCase();

    if (vAlign === 'super') wrapped = `<sup>${wrapped}</sup>`;
    if (vAlign === 'sub') wrapped = `<sub>${wrapped}</sub>`;
    if (textDeco.includes('line-through')) wrapped = `<s>${wrapped}</s>`;
    if (textDeco.includes('underline')) wrapped = `<u>${wrapped}</u>`;
    if (fontStyle === 'italic') wrapped = `<i>${wrapped}</i>`;
    if (fontWeight === 'bold' || parseInt(fontWeight, 10) >= 600) wrapped = `<b>${wrapped}</b>`;

    const rawColor = style.color || (el.getAttribute && el.getAttribute('color')) || '';
    const normColor = normalizeColorValue(rawColor);
    if (normColor) {
      const finalColor = (mode === 'display' && variant === 'light')
        ? adaptColorForLightBg(normColor)
        : normColor;
      if (finalColor) {
        wrapped = `<span style="color:${finalColor}">${wrapped}</span>`;
      }
    }

    return wrapped;
  }

  if (tag === 'DIV' || tag === 'P') {
    // Trong contentEditable, Enter đôi khi tạo <div><br></div> hoặc <div>dòng mới</div>
    if (childrenHtml === '<br>') {
      return '<br>';
    }
    const prev = el.previousSibling;
    const needsLeadingBr = Boolean(prev) && !(prev.nodeType === 1 && prev.tagName.toUpperCase() === 'BR');
    return `${needsLeadingBr ? '<br>' : ''}${childrenHtml}`;
  }

  return childrenHtml;
}

function parseAndTransform(input, options) {
  if (input === null || input === undefined) return '';
  const raw = String(input);
  if (!raw) return '';

  if (typeof DOMParser === 'undefined') {
    return convertLegacyMarkdownInText(raw);
  }

  const protectedHtml = protectStrayAngleBrackets(raw);
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${protectedHtml}</div>`, 'text/html');
  const container = doc.body.firstChild;
  if (!container) return '';

  let out = '';
  const children = Array.from(container.childNodes || []);
  for (let i = 0; i < children.length; i++) {
    out += renderNodeToHtml(children[i], options);
  }

  // Xóa <br> thừa ở cuối cùng nếu có
  out = out.replace(/(?:<br>\s*)+$/i, '');
  return out;
}

/**
 * Chuẩn hóa chuỗi đầu vào sang HTML gọn sạch để lưu vào state / CSDL
 */
export function toCanonicalRichHtml(input) {
  return parseAndTransform(input, { mode: 'canonical', variant: 'dark' });
}

/**
 * Chuyển sang HTML hiển thị ở giao diện người học / quản lý / kết quả (kèm KaTeX & tương phản màu)
 */
export function toDisplayRichHtml(input, variant = 'dark') {
  return parseAndTransform(input, { mode: 'display', variant });
}

/**
 * Chuyển sang HTML nạp vào khung contentEditable trong QuestionEditor
 */
export function toEditorRichHtml(input) {
  return parseAndTransform(input, { mode: 'editor', variant: 'dark' });
}

/**
 * Đọc trực tiếp DOM của ô contentEditable thành chuỗi HTML chuẩn để lưu state
 */
export function serializeEditableDom(rootEl) {
  if (!rootEl) return '';

  // Kiểm tra nhanh nếu ô hoàn toàn trống (chỉ chứa khoảng trắng hoặc <br> rỗng của trình duyệt)
  const hasFormula = Boolean(rootEl.querySelector && rootEl.querySelector('[data-latex]'));
  const rawText = (rootEl.textContent || '').replace(/\u200B/g, '');
  if (!hasFormula && rawText.length === 0) {
    return '';
  }

  let out = '';
  const children = Array.from(rootEl.childNodes || []);
  for (let i = 0; i < children.length; i++) {
    out += renderNodeToHtml(children[i], { mode: 'canonical', variant: 'dark' });
  }

  // Loại bỏ ký tự zero-width space hỗ trợ đặt con trỏ sau công thức & <br> rỗng cuối dòng
  out = out.replace(/\u200B/g, '').replace(/(?:<br>\s*)+$/i, '');
  return out;
}

/**
 * Rút trích văn bản thuần (giữ lại biểu thức LaTeX bên trong [data-latex])
 * Dùng cho: kiểm tra rỗng, tính độ dài đáp án tự động dàn dọc, phát hiện trùng câu hỏi, chấm điểm kéo thả.
 */
export function stripRichText(input) {
  if (input === null || input === undefined) return '';
  const raw = String(input);
  if (!raw) return '';

  // Bỏ ký hiệu markdown cũ
  const unmarkdown = (s) =>
    s
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/~~([^~\n]+)~~/g, '$1')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2');

  if (typeof DOMParser === 'undefined') {
    return unmarkdown(raw).replace(/<[^>]+>/g, '').trim();
  }

  const protectedHtml = protectStrayAngleBrackets(raw);
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${protectedHtml}</div>`, 'text/html');
  const container = doc.body.firstChild;
  if (!container) return '';

  const extractText = (node) => {
    if (node.nodeType === 3) {
      return unmarkdown(node.nodeValue || '');
    }
    if (node.nodeType !== 1) return '';
    const el = node;
    const tag = el.tagName.toUpperCase();
    if (el.hasAttribute && el.hasAttribute('data-latex')) {
      return el.getAttribute('data-latex') || el.textContent || '';
    }
    if (tag === 'BR') return '\n';
    let acc = '';
    Array.from(el.childNodes || []).forEach(child => {
      acc += extractText(child);
    });
    if (tag === 'DIV' || tag === 'P') {
      const prev = el.previousSibling;
      if (prev) return `\n${acc}`;
    }
    return acc;
  };

  return extractText(container)
    .replace(/\u200B/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();
}

/**
 * Chuẩn hóa văn bản để đối chiếu đáp án kéo thả / phân loại cột chính xác dù có định dạng chữ đậm, màu sắc hay công thức
 */
export function normalizeComparableText(input) {
  return stripRichText(input)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
