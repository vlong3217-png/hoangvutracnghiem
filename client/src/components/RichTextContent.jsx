import React, { useMemo } from 'react';
import { toDisplayRichHtml } from '../utils/richText';

/**
 * Hiển thị nội dung văn bản đã định dạng (Đậm, Nghiêng, Gạch chân, Gạch ngang, Mũ, Chỉ số dưới, Màu chữ, Công thức KaTeX)
 * đồng thời tương thích tự động với các ký hiệu Markdown cũ (**đậm**, *nghiêng*, ~~gạch~~).
 *
 * @param {string} text - Nội dung HTML định dạng hoặc văn bản thường
 * @param {'dark' | 'light'} variant - 'dark' cho nền tối/màu đậm (Phòng thi), 'light' cho nền trắng (Quản lý, Kết quả, thẻ trắng)
 * @param {string} as - Thẻ bao ngoài ('span' | 'div' | 'h2' | 'h3' | 'p')
 * @param {string} className - Class Tailwind tùy chỉnh
 */
export default function RichTextContent({
  text,
  variant = 'light',
  as: Tag = 'span',
  className = ''
}) {
  const html = useMemo(() => {
    if (text === null || text === undefined || text === '') return '';
    return toDisplayRichHtml(text, variant);
  }, [text, variant]);

  if (!html) return null;

  return (
    <Tag
      className={`rt-content ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
