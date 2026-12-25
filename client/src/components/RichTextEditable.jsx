import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { toEditorRichHtml, toCanonicalRichHtml, serializeEditableDom } from '../utils/richText';

/**
 * Ô nhập văn bản định dạng trực tiếp (WYSIWYG contentEditable) dùng cho Câu hỏi, Giải thích và các khung Đáp án.
 * - Hiển thị trực tiếp In đậm, In nghiêng, Gạch chân, Gạch ngang, Chỉ số trên/dưới, Màu chữ và Công thức KaTeX.
 * - Dán từ Word/Web (Ctrl+V) luôn dán chữ thuần (không kéo theo font/nền rác), nhưng vẫn cho phép dán ảnh từ Clipboard.
 * - Hỗ trợ phím tắt Ctrl+B, Ctrl+I, Ctrl+U và nhấp trực tiếp vào công thức đã chèn để chỉnh sửa.
 */
const RichTextEditable = forwardRef(function RichTextEditable(
  {
    value = '',
    onChange,
    placeholder = '',
    singleLine = false,
    variant = 'dark', // 'dark' | 'light' (điều chỉnh màu placeholder)
    className = '',
    onActiveFocus,
    onSelectionStateChange,
    onEditFormulaNode,
    autoFocus = false,
    ...restProps
  },
  forwardedRef
) {
  const editorRef = useRef(null);
  const lastCanonicalRef = useRef(null);

  const syncToParent = () => {
    const el = editorRef.current;
    if (!el) return;
    const nextCanonical = serializeEditableDom(el);
    lastCanonicalRef.current = nextCanonical;
    if (onChange) {
      onChange(nextCanonical);
    }
    if (onSelectionStateChange) {
      onSelectionStateChange(el);
    }
  };

  useImperativeHandle(forwardedRef, () => ({
    getElement: () => editorRef.current,
    syncFromDom: syncToParent,
    focusEnd: () => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  }));

  // Đồng bộ giá trị từ props vào DOM khi khởi tạo hoặc khi value thay đổi từ bên ngoài (VD: đổi câu hỏi)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const incomingCanonical = toCanonicalRichHtml(value || '');
    if (lastCanonicalRef.current === incomingCanonical) {
      return;
    }

    lastCanonicalRef.current = incomingCanonical;
    el.innerHTML = incomingCanonical ? toEditorRichHtml(value || '') : '';
  }, [value]);

  useEffect(() => {
    if (autoFocus && editorRef.current) {
      editorRef.current.focus();
    }
  }, [autoFocus]);

  const handleFocus = () => {
    if (onActiveFocus && editorRef.current) {
      onActiveFocus(editorRef.current, syncToParent);
    }
    if (onSelectionStateChange && editorRef.current) {
      onSelectionStateChange(editorRef.current);
    }
  };

  const handleKeyDown = (e) => {
    if (singleLine && e.key === 'Enter') {
      e.preventDefault();
      return;
    }

    // Phím tắt Ctrl+B / Ctrl+I / Ctrl+U đồng bộ với thanh công cụ
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === 'b' || key === 'i' || key === 'u') {
        e.preventDefault();
        const cmd = key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline';
        document.execCommand(cmd, false, null);
        syncToParent();
      }
    }
  };

  const handlePaste = (e) => {
    const cb = e.clipboardData;
    if (cb) {
      // Kiểm tra nếu Clipboard chứa hình ảnh -> nhường cho trình lắng nghe Ctrl+V dán ảnh của QuestionEditor
      const items = cb.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.startsWith('image/')) {
            return;
          }
        }
      }
      const files = cb.files;
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          if (files[i].type && files[i].type.startsWith('image/')) {
            return;
          }
        }
      }
    }

    // Dán văn bản từ Word/Web: luôn chuyển về chữ thuần không kèm phông chữ/màu nền rác
    e.preventDefault();
    let plain = cb ? cb.getData('text/plain') : '';
    if (!plain) return;

    if (singleLine) {
      plain = plain.replace(/[\r\n]+/g, ' ');
    }

    document.execCommand('insertText', false, plain);
    syncToParent();
  };

  const handleClick = (e) => {
    const mathChip = e.target?.closest?.('[data-latex]');
    if (mathChip && editorRef.current && editorRef.current.contains(mathChip)) {
      e.preventDefault();
      e.stopPropagation();
      if (onActiveFocus) {
        onActiveFocus(editorRef.current, syncToParent);
      }
      if (onEditFormulaNode) {
        onEditFormulaNode(mathChip, editorRef.current, syncToParent);
      }
      return;
    }

    if (onSelectionStateChange && editorRef.current) {
      onSelectionStateChange(editorRef.current);
    }
  };

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={!singleLine}
      data-placeholder={placeholder}
      data-rt-variant={variant}
      onFocus={handleFocus}
      onInput={syncToParent}
      onBlur={() => {
        if (editorRef.current && serializeEditableDom(editorRef.current) === '') {
          editorRef.current.innerHTML = '';
        }
      }}
      onKeyDown={handleKeyDown}
      onKeyUp={() => onSelectionStateChange && editorRef.current && onSelectionStateChange(editorRef.current)}
      onMouseUp={() => onSelectionStateChange && editorRef.current && onSelectionStateChange(editorRef.current)}
      onPaste={handlePaste}
      onClick={handleClick}
      className={`rt-editable outline-none break-words ${singleLine ? 'whitespace-pre-wrap' : 'whitespace-pre-wrap'} ${className}`}
      {...restProps}
    />
  );
});

export default RichTextEditable;
