import React, { useState, useEffect, useRef } from 'react';
import { X, Check } from 'lucide-react';
import { renderLatexToHtml } from '../utils/richText';

const FORMULA_TABS = [
  {
    id: 'algebra',
    label: 'Đại số & Căn thức',
    items: [
      { label: 'Phân số', preview: '\\frac{a}{b}', insert: '\\frac{a}{b}', select: 'a' },
      { label: 'Số mũ', preview: 'x^{n}', insert: 'x^{n}', select: 'n' },
      { label: 'Chỉ số dưới', preview: 'x_{n}', insert: 'x_{n}', select: 'n' },
      { label: 'Mũ & dưới', preview: 'x_{a}^{b}', insert: 'x_{a}^{b}', select: 'a' },
      { label: 'Căn bậc 2', preview: '\\sqrt{x}', insert: '\\sqrt{x}', select: 'x' },
      { label: 'Căn bậc n', preview: '\\sqrt[n]{x}', insert: '\\sqrt[n]{x}', select: 'x' },
      { label: 'Trị tuyệt đối', preview: '\\left| x \\right|', insert: '\\left| x \\right|', select: 'x' },
      { label: 'Ngoặc phân số', preview: '\\left( \\frac{a}{b} \\right)', insert: '\\left( \\frac{a}{b} \\right)', select: 'a' },
      { label: 'Hệ phương trình', preview: '\\begin{cases} x+y=2 \\\\ x-y=0 \\end{cases}', insert: '\\begin{cases} x + y = 2 \\\\ x - y = 0 \\end{cases}', select: 'x + y = 2' }
    ]
  },
  {
    id: 'calculus',
    label: 'Giải tích & Hình học',
    items: [
      { label: 'Giới hạn', preview: '\\lim_{x \\to \\infty}', insert: '\\lim_{x \\to \\infty} f(x)', select: 'f(x)' },
      { label: 'Tổng Sigma', preview: '\\sum_{i=1}^{n} x_i', insert: '\\sum_{i=1}^{n} x_i', select: 'x_i' },
      { label: 'Tích phân', preview: '\\int_{a}^{b} f(x)dx', insert: '\\int_{a}^{b} f(x)\\,dx', select: 'f(x)' },
      { label: 'Logarit', preview: '\\log_{a}{b}', insert: '\\log_{a}{b}', select: 'b' },
      { label: 'Vectơ', preview: '\\vec{AB}', insert: '\\vec{AB}', select: 'AB' },
      { label: 'Góc', preview: '\\widehat{ABC}', insert: '\\widehat{ABC} = 90^\\circ', select: 'ABC' },
      { label: 'Lượng giác', preview: '\\sin\\alpha', insert: '\\sin\\alpha + \\cos\\beta', select: '\\alpha' },
      { label: 'Ma trận 2×2', preview: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', insert: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', select: 'a' }
    ]
  },
  {
    id: 'chem_phys',
    label: 'Hóa học & Vật lý',
    items: [
      { label: 'Phân tử', preview: '\\text{H}_2\\text{SO}_4', insert: '\\text{H}_2\\text{SO}_4', select: 'H' },
      { label: 'Ion điện tích', preview: '\\text{Fe}^{3+}', insert: '\\text{Fe}^{3+}', select: '3+' },
      { label: 'Phản ứng nhiệt', preview: '\\xrightarrow{t^\\circ}', insert: 'A + B \\xrightarrow{t^\\circ} C', select: 't^\\circ' },
      { label: 'Thuận nghịch', preview: '\\rightleftharpoons', insert: 'A + B \\rightleftharpoons C + D', select: 'A + B' },
      { label: 'Kết tủa', preview: '\\downarrow', insert: '\\text{AgCl}\\downarrow', select: 'AgCl' },
      { label: 'Bay hơi', preview: '\\uparrow', insert: '\\text{H}_2\\uparrow', select: 'H' },
      { label: 'Đồng vị hạt nhân', preview: '{}^{A}_{Z}\\text{X}', insert: '{}^{A}_{Z}\\text{X}', select: 'A' },
      { label: 'Biến thiên', preview: '\\Delta H^\\circ', insert: '\\Delta H^\\circ = -286\\text{ kJ}', select: '-286' }
    ]
  },
  {
    id: 'symbols',
    label: 'Ký hiệu nhanh',
    items: [
      { label: 'Pi', preview: '\\pi', insert: '\\pi' },
      { label: 'Alpha', preview: '\\alpha', insert: '\\alpha' },
      { label: 'Beta', preview: '\\beta', insert: '\\beta' },
      { label: 'Delta', preview: '\\Delta', insert: '\\Delta' },
      { label: 'Omega', preview: '\\Omega', insert: '\\Omega' },
      { label: 'Vô cực', preview: '\\infty', insert: '\\infty' },
      { label: 'Cộng trừ', preview: '\\pm', insert: '\\pm' },
      { label: 'Nhân / Chia', preview: '\\times \\div', insert: '\\times ' },
      { label: 'Bất đẳng thức', preview: '\\leq \\geq \\neq', insert: '\\leq ' },
      { label: 'Xấp xỉ', preview: '\\approx', insert: '\\approx ' },
      { label: 'Thuộc tập hợp', preview: '\\in \\subset', insert: '\\in ' },
      { label: 'Suy ra / Tương đương', preview: '\\Rightarrow \\Leftrightarrow', insert: '\\Leftrightarrow ' }
    ]
  }
];

export default function FormulaModal({ isOpen, initialLatex = '', isEditing = false, onConfirm, onClose }) {
  const [activeTab, setActiveTab] = useState('algebra');
  const [latex, setLatex] = useState(initialLatex || '');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setLatex(initialLatex || '');
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 30);
    }
  }, [isOpen, initialLatex]);

  if (!isOpen) return null;

  const handleInsertSnippet = (item) => {
    const el = inputRef.current;
    const snippet = item.insert;
    if (!el) {
      setLatex(prev => (prev ? `${prev} ${snippet}` : snippet));
      return;
    }

    const start = el.selectionStart ?? latex.length;
    const end = el.selectionEnd ?? latex.length;
    const before = latex.slice(0, start);
    const after = latex.slice(end);
    const nextLatex = before + snippet + after;
    setLatex(nextLatex);

    setTimeout(() => {
      el.focus();
      if (item.select) {
        const subIdx = snippet.indexOf(item.select);
        if (subIdx !== -1) {
          el.setSelectionRange(start + subIdx, start + subIdx + item.select.length);
          return;
        }
      }
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    }, 10);
  };

  const currentTabObj = FORMULA_TABS.find(t => t.id === activeTab) || FORMULA_TABS[0];
  const previewHtml = latex.trim() ? renderLatexToHtml(latex) : '';

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-purple-100 text-[#78398e] font-serif italic font-bold text-sm flex items-center justify-center border border-purple-200">
              f(x)
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isEditing ? 'Chỉnh sửa công thức Toán / Hóa học' : 'Chèn công thức Toán / Hóa học'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Bấm chọn mẫu công thức bên dưới hoặc gõ trực tiếp biểu thức LaTeX
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Tabs chọn nhóm mẫu */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-slate-100">
            {FORMULA_TABS.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#78398e] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Lưới các nút mẫu trực quan */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {currentTabObj.items.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleInsertSnippet(item)}
                className="p-2.5 rounded-xl border border-slate-200 hover:border-[#d82a7a] hover:bg-pink-50/30 bg-white flex flex-col items-center justify-center gap-1 transition-all cursor-pointer group min-h-[68px] shadow-2xs"
              >
                <div
                  className="text-slate-900 text-sm overflow-x-auto max-w-full"
                  dangerouslySetInnerHTML={{ __html: renderLatexToHtml(item.preview) }}
                />
                <span className="text-[10px] font-semibold text-slate-500 group-hover:text-[#d82a7a]">
                  {item.label}
                </span>
              </button>
            ))}
          </div>

          {/* Ô nhập biểu thức LaTeX */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Biểu thức công thức (LaTeX):
            </label>
            <textarea
              ref={inputRef}
              rows={2}
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (latex.trim()) {
                    onConfirm(latex.trim());
                  }
                }
              }}
              placeholder="Ví dụ: \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} hoặc \text{H}_2\text{SO}_4"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#d82a7a] focus:outline-none font-mono text-xs sm:text-sm text-slate-800 bg-slate-50/50 resize-none"
            />
          </div>

          {/* Khung xem trước trực quan thời gian thực */}
          <div className="rounded-xl border border-purple-200 bg-[#2d0e2b] p-4 min-h-[76px] flex flex-col items-center justify-center text-center">
            <span className="text-[10px] uppercase tracking-wider font-bold text-purple-300/70 mb-1.5">
              Xem trước hiển thị trên khung câu hỏi
            </span>
            {previewHtml ? (
              <div
                className="text-white text-lg sm:text-xl overflow-x-auto max-w-full py-1"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <span className="text-xs text-white/35 italic">
                Chọn một mẫu công thức ở trên để xem trước ngay tại đây...
              </span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!latex.trim()}
            onClick={() => latex.trim() && onConfirm(latex.trim())}
            className="px-4 py-2 rounded-xl bg-[#d82a7a] hover:bg-[#c2226b] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEditing ? 'Cập nhật công thức' : 'Chèn công thức'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
