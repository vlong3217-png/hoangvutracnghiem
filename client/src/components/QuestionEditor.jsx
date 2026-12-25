import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Lightbulb,
  Clock,
  Check,
  Save,
  Trash2,
  Image as ImageIcon,
  Video,
  Plus,
  Columns,
  Rows,
  CheckCircle2,
  CheckSquare,
  Eye,
  Layers,
  GripHorizontal,
  Edit3,
  Sparkles,
  Upload,
  Link as LinkIcon,
  X,
  Palette,
  Loader2,
  AlertCircle,
  GripVertical,
  RemoveFormatting
} from 'lucide-react';

import {
  shouldUseVerticalLayout,
  resolveQuestionVerticalLayout
} from '../utils/questionLayout';
import { normalizeSentences } from '../utils/dragDrop';
import {
  RICH_TEXT_COLORS,
  renderLatexToHtml,
  stripRichText,
  normalizeColorValue,
  normalizeComparableText
} from '../utils/richText';
import RichTextEditable from './RichTextEditable';
import FormulaModal from './FormulaModal';

// Màu sắc các cột phân loại (đồng bộ hoàn toàn với giao diện bài làm sinh viên: Xanh dương, Xanh màu lá...)
export const CATEGORY_STYLES = [
  { header: 'bg-[#1e6f9f]', border: 'border-[#1e6f9f]', text: 'text-sky-300', name: 'Xanh dương' },
  { header: 'bg-[#149184]', border: 'border-[#149184]', text: 'text-emerald-300', name: 'Xanh màu lá' },
  { header: 'bg-[#d97706]', border: 'border-[#d97706]', text: 'text-amber-300', name: 'Cam' },
  { header: 'bg-[#7c3aed]', border: 'border-[#7c3aed]', text: 'text-purple-300', name: 'Tím' },
  { header: 'bg-[#be185d]', border: 'border-[#be185d]', text: 'text-pink-300', name: 'Hồng' }
];

// Danh sách các dạng câu hỏi hiện có trong hệ thống
const QUESTION_TYPES = [
  {
    id: 'single',
    name: 'Chọn 1 đáp án',
    tag: 'Phổ biến nhất',
    badgeColor: 'bg-emerald-100 text-emerald-800',
    icon: CheckCircle2,
    iconColor: 'bg-teal-600 text-white',
    desc: 'Câu hỏi trắc nghiệm truyền thống gồm các phương án A, B, C, D (chỉ 1 đáp án đúng).'
  },
  {
    id: 'multiple',
    name: 'Chọn nhiều đáp án',
    tag: 'Nâng cao',
    badgeColor: 'bg-blue-100 text-blue-800',
    icon: CheckSquare,
    iconColor: 'bg-blue-600 text-white',
    desc: 'Cho phép người học chọn 2 hoặc nhiều phương án đúng cùng lúc.'
  },
  {
    id: 'true_false_multi',
    name: 'Đoạn văn',
    tag: 'Đọc hiểu & Phân tích',
    badgeColor: 'bg-purple-100 text-purple-800',
    icon: Eye,
    iconColor: 'bg-purple-600 text-white',
    desc: 'Đoạn văn ngữ cảnh đi kèm các ý câu hỏi con theo dạng Đúng/Sai hoặc Điền vào chỗ trống.'
  },
  {
    id: 'categorize',
    name: 'Phân loại cột',
    tag: 'Tương tác trực quan',
    badgeColor: 'bg-amber-100 text-amber-800',
    icon: Layers,
    iconColor: 'bg-amber-600 text-white',
    desc: 'Kéo thả hoặc phân loại các mục dữ liệu vào các nhóm/cột tương ứng.'
  },
  {
    id: 'drag_drop',
    name: 'Ghép nối',
    tag: 'Tương tác trực quan',
    badgeColor: 'bg-rose-100 text-rose-800',
    icon: GripHorizontal,
    iconColor: 'bg-rose-600 text-white',
    desc: 'Kéo thả các từ khóa hoặc ô định nghĩa vào đúng vị trí khuyết trong câu hoặc bảng.'
  },
  {
    id: 'short_answer',
    name: 'Trả lời ngắn',
    tag: 'Tư duy',
    badgeColor: 'bg-indigo-100 text-indigo-800',
    icon: Edit3,
    iconColor: 'bg-indigo-600 text-white',
    desc: 'Người học tự gõ câu trả lời ngắn vào ô nhập. Hệ thống tự động so khớp từ khóa.'
  },
  {
    id: 'essay',
    name: 'Tự luận',
    tag: 'Tích hợp Gemini AI',
    badgeColor: 'bg-pink-100 text-pink-800',
    icon: Sparkles,
    iconColor: 'bg-pink-600 text-white',
    desc: 'Người học làm bài tự luận. Gemini AI tự động chấm theo dàn ý và barem điểm.'
  }
];

// Danh sách các tùy chọn thời gian
const TIME_OPTIONS = [
  { value: 5, label: '5 giây' },
  { value: 10, label: '10 giây' },
  { value: 20, label: '20 giây' },
  { value: 30, label: '30 giây' },
  { value: 45, label: '45 giây' },
  { value: 60, label: '1 phút (60s)' },
  { value: 90, label: '1.5 phút (90s)' },
  { value: 120, label: '2 phút' },
  { value: 180, label: '3 phút' },
  { value: 300, label: '5 phút' },
  { value: 900, label: '15 phút' }
];

// Danh sách các tùy chọn điểm số
const POINT_OPTIONS = [
  { value: 0, label: '0 điểm (Không tính điểm)' },
  { value: 1, label: '1 điểm' },
  { value: 2, label: '2 điểm' },
  { value: 3, label: '3 điểm' },
  { value: 4, label: '4 điểm' },
  { value: 5, label: '5 điểm' },
  { value: 10, label: '10 điểm' },
  { value: 20, label: '20 điểm' }
];

// Các ký hiệu toán học & khoa học
const MATH_SYMBOLS = [
  '∑', '∫', '∂', '√', 'π', '∞', '±', '×', '÷', '=', '≠', '≈', '≤', '≥',
  '²', '³', 'ⁿ', '½', '¼', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'ω',
  'Δ', 'Ω', '°', '→', '⇔', '∈', '∉', '⊂', '∪', '∩', '∅'
];

export default function QuestionEditor({ question, onSave, onCancel }) {
  // 1. Phân loại dạng câu hỏi ban đầu
  const initialType = question.type
    ? (question.type === 'true_false' ? 'true_false_multi' : question.type)
    : (Array.isArray(question.correctAnswer) ? 'multiple' : 'single');

  const [questionType, setQuestionType] = useState(initialType);
  const [timeLimit, setTimeLimit] = useState(question.timeLimit || 30);
  const [points, setPoints] = useState(question.points !== undefined ? question.points : 1);
  const [questionText, setQuestionText] = useState(question.question || '');
  const [explanation, setExplanation] = useState(question.explanation || '');
  const [showExplanationInput, setShowExplanationInput] = useState(!!question.explanation);
  const [imageUrl, setImageUrl] = useState(question.image || '');
  const [videoUrl, setVideoUrl] = useState(question.video || '');

  // Trạng thái mở menu dropdowns
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);
  const [isPointsDropdownOpen, setIsPointsDropdownOpen] = useState(false);
  const [isSymbolPickerOpen, setIsSymbolPickerOpen] = useState(false);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const [isFormulaModalOpen, setIsFormulaModalOpen] = useState(false);
  const [formulaModalInitial, setFormulaModalInitial] = useState('');
  const [isEditingFormula, setIsEditingFormula] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Trạng thái thanh công cụ định dạng trực tiếp (WYSIWYG)
  const [currentSwatchColor, setCurrentSwatchColor] = useState('#facc15');
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    superscript: false,
    subscript: false
  });

  // Modal thêm ảnh cho từng đáp án
  const [optionImageTargetIdx, setOptionImageTargetIdx] = useState(null);

  // Toast thông báo dán ảnh thành công
  const [pasteToast, setPasteToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  const showToast = (message) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setPasteToast(message);
    toastTimeoutRef.current = setTimeout(() => {
      setPasteToast(null);
    }, 3200);
  };

  const optionImageTargetIdxRef = useRef(optionImageTargetIdx);
  useEffect(() => {
    optionImageTargetIdxRef.current = optionImageTargetIdx;
  }, [optionImageTargetIdx]);

  // Ref cho ô soạn thảo câu hỏi chính và theo dõi khung đang đặt con trỏ (Câu hỏi, Giải thích, Đáp án...)
  const questionInputRef = useRef(null);
  const activeEditableElRef = useRef(null);
  const savedRangeRef = useRef(null);
  const editingMathNodeRef = useRef(null);

  // 4 thẻ đáp án màu sắc đặc trưng Quizizz/Wordwall
  const defaultColors = [
    { bg: 'bg-[#2b6cb0]', border: 'border-[#23588f]' },
    { bg: 'bg-[#2c9688]', border: 'border-[#22796e]' },
    { bg: 'bg-[#eaa023]', border: 'border-[#be7e15]' },
    { bg: 'bg-[#d24a61]', border: 'border-[#aa364a]' },
    { bg: 'bg-[#7c3aed]', border: 'border-[#6229c7]' },
    { bg: 'bg-[#059669]', border: 'border-[#047857]' }
  ];

  // Khởi tạo các phương án lựa chọn
  const initialOptions = question.options && question.options.length > 0
    ? question.options.map(opt => ({ id: opt.id, text: opt.text, image: opt.image || '' }))
    : [
      { id: 'A', text: '', image: '' },
      { id: 'B', text: '', image: '' },
      { id: 'C', text: '', image: '' },
      { id: 'D', text: '', image: '' }
    ];

  const [options, setOptions] = useState(initialOptions);

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  // Danh sách ID đáp án đúng
  const initialCorrect = Array.isArray(question.correctAnswer)
    ? question.correctAnswer
    : question.correctAnswer
      ? [question.correctAnswer]
      : ['B'];

  const [correctAnswers, setCorrectAnswers] = useState(initialCorrect);
  const [isMultiCorrect, setIsMultiCorrect] = useState(
    Array.isArray(question.correctAnswer) || initialType === 'multiple'
  );
  const [hasManualLayoutOverride, setHasManualLayoutOverride] = useState(
    typeof question.isVerticalLayout === 'boolean' || Boolean(question.layout)
  );
  const [isVerticalLayout, setIsVerticalLayout] = useState(() =>
    resolveQuestionVerticalLayout({
      ...question,
      options: initialOptions
    })
  );

  // Trạng thái cho dạng Đoạn văn (true_false_multi: gồm các ý Đúng/Sai hoặc Điền vào chỗ trống)
  const [tfParts, setTfParts] = useState(() => {
    if (question.parts && question.parts.length > 0) {
      return question.parts.map((p, idx) => ({
        id: p.id || String.fromCharCode(65 + idx),
        type: p.type || (p.correctAnswer !== undefined && p.correctAnswer !== '' ? 'fill_blank' : 'true_false'),
        text: p.text || '',
        isCorrect: p.isCorrect !== undefined ? Boolean(p.isCorrect) : true,
        correctAnswer: p.correctAnswer || ''
      }));
    }
    return [
      { id: 'A', type: 'true_false', text: 'Mệnh đề 1', isCorrect: true, correctAnswer: '' },
      { id: 'B', type: 'true_false', text: 'Mệnh đề 2', isCorrect: false, correctAnswer: '' },
      { id: 'C', type: 'fill_blank', text: 'Chỗ trống cần điền...', isCorrect: true, correctAnswer: '' },
      { id: 'D', type: 'true_false', text: 'Mệnh đề 4', isCorrect: false, correctAnswer: '' }
    ];
  });

  // Trạng thái cho dạng Điền từ / Trả lời ngắn (short_answer)
  const [shortAnswer, setShortAnswer] = useState(
    typeof question.correctAnswer === 'string' ? question.correctAnswer : ''
  );

  // Trạng thái cho dạng Tự luận (essay)
  const [sampleAnswer, setSampleAnswer] = useState(question.sampleAnswer || '');
  const [criteria, setCriteria] = useState(
    question.criteria || 'Tiêu chí chấm điểm: Tính chính xác (4đ), Lập luận (3đ), Cấu trúc (3đ)'
  );

  // Trạng thái cho dạng Phân loại vào cột (categorize)
  const [categories, setCategories] = useState(
    question.categories && question.categories.length > 0
      ? question.categories
      : [
        { id: 'cat1', name: 'Nhóm 1' },
        { id: 'cat2', name: 'Nhóm 2' }
      ]
  );
  const [categoryItems, setCategoryItems] = useState(() => {
    if (Array.isArray(question.items)) {
      return question.items
        .filter(it => it.categoryId && it.categoryId !== 'distractor' && !it.isDistractor)
        .map((it, idx) => ({
          id: it.id || `item-${idx}`,
          text: it.text || it.name || `Mục ${idx + 1}`,
          categoryId: it.categoryId
        }));
    }
    return [
      { id: 'item1', text: 'Mục A', categoryId: 'cat1' },
      { id: 'item2', text: 'Mục B', categoryId: 'cat2' }
    ];
  });
  const [distractorItems, setDistractorItems] = useState(() => {
    if (Array.isArray(question.distractors) && question.distractors.length > 0) {
      return question.distractors.map((d, idx) =>
        typeof d === 'string' ? { id: `dist-${idx}`, text: d } : { id: d.id || `dist-${idx}`, text: d.text || d.name || String(d) }
      );
    }
    if (Array.isArray(question.items)) {
      return question.items
        .filter(it => it.isDistractor || !it.categoryId || it.categoryId === 'distractor')
        .map((it, idx) => ({ id: it.id || `dist-${idx}`, text: it.text || it.name || `Nhiễu ${idx + 1}` }));
    }
    return [];
  });

  const handleAddCategory = () => {
    if (categories.length >= 5) {
      alert('Tối đa 5 nhóm phân loại!');
      return;
    }
    const nextIdx = categories.length + 1;
    const newCat = { id: `cat-${Date.now()}`, name: `Nhóm ${nextIdx}` };
    setCategories([...categories, newCat]);
  };

  const handleRemoveCategory = (catId) => {
    if (categories.length <= 2) {
      alert('Cần có ít nhất 2 nhóm phân loại!');
      return;
    }
    setCategories(categories.filter(c => c.id !== catId));
    setCategoryItems(categoryItems.filter(it => it.categoryId !== catId));
  };

  const handleAddItemToCategory = (catId) => {
    setCategoryItems(prev => [
      ...prev,
      { id: `item-${Date.now()}`, text: '', categoryId: catId }
    ]);
  };

  const handleRemoveCategoryItem = (itemId) => {
    setCategoryItems(prev => prev.filter(it => it.id !== itemId));
  };

  const handleUpdateCategoryItem = (itemId, newText) => {
    setCategoryItems(prev => prev.map(it => it.id === itemId ? { ...it, text: newText } : it));
  };

  const handleAddDistractorCategorize = () => {
    setDistractorItems(prev => [
      ...prev,
      { id: `dist-${Date.now()}`, text: '' }
    ]);
  };

  const handleRemoveDistractorCategorize = (distId) => {
    setDistractorItems(prev => prev.filter(d => d.id !== distId));
  };

  const handleUpdateDistractorCategorize = (distId, newText) => {
    setDistractorItems(prev => prev.map(d => d.id === distId ? { ...d, text: newText } : d));
  };

  // Trạng thái cho dạng Kéo thả khớp câu / Ghép nối (drag_drop)
  const initialSentences = question.sentences && question.sentences.length > 0
    ? normalizeSentences(question.sentences)
    : [
      { id: 1, prefix: 'Khái niệm 1 là ', correctWord: 'A', suffix: '' },
      { id: 2, prefix: 'Khái niệm 2 là ', correctWord: 'B', suffix: '' }
    ];
  const [sentences, setSentences] = useState(initialSentences);

  // Chỉ trích xuất riêng các từ gây nhiễu để hiển thị ở khung bên dưới (giống Phân loại vào cột)
  const [dragDistractors, setDragDistractors] = useState(() => {
    const remainingCorrect = initialSentences
      .map(s => String(s.correctWord || '').trim())
      .filter(Boolean);

    const rawList = Array.isArray(question.draggableItems) && question.draggableItems.length > 0
      ? question.draggableItems
      : (initialType === 'drag_drop' && Array.isArray(question.distractors) ? question.distractors : []);

    const extracted = [];
    rawList.forEach((item, idx) => {
      const text = String(typeof item === 'object' && item !== null ? (item.text || '') : (item || '')).trim();
      if (!text) return;
      const isExplicitDist = typeof item === 'object' && item !== null && item.isDistractor;
      if (!isExplicitDist) {
        const matchIdx = remainingCorrect.findIndex(cw => normalizeComparableText(cw) === normalizeComparableText(text));
        if (matchIdx !== -1) {
          remainingCorrect.splice(matchIdx, 1);
          return;
        }
      }
      extracted.push({
        id: (typeof item === 'object' && item?.id) ? item.id : `drag-dist-${idx}-${Date.now()}`,
        text
      });
    });

    return extracted;
  });

  const handleAddSentence = () => {
    const nextNum = sentences.length + 1;
    const uniqueId = `s-${Date.now()}-${nextNum}`;
    const defaultWord = `Từ khóa ${nextNum}`;
    const newSent = { id: uniqueId, prefix: `Mệnh đề ${nextNum} là `, correctWord: defaultWord, suffix: '' };
    setSentences([...sentences, newSent]);
  };

  const handleRemoveSentence = (idx) => {
    setSentences(sentences.filter((_, i) => i !== idx));
  };

  const handleSentenceChange = (idx, field, value) => {
    const updated = [...sentences];
    updated[idx] = { ...updated[idx], [field]: value };
    setSentences(updated);
  };

  const handleAddDragDistractor = () => {
    setDragDistractors(prev => [
      ...prev,
      { id: `drag-dist-${Date.now()}`, text: '' }
    ]);
  };

  const handleUpdateDragDistractor = (distId, newText) => {
    setDragDistractors(prev => prev.map(d => d.id === distId ? { ...d, text: newText } : d));
  };

  const handleRemoveDragDistractor = (distId) => {
    setDragDistractors(prev => prev.filter(d => d.id !== distId));
  };

  // Chuyển đổi dạng câu hỏi
  const handleSelectQuestionType = (typeId) => {
    setQuestionType(typeId);
    setIsTypeDropdownOpen(false);

    if (typeId === 'single') {
      setIsMultiCorrect(false);
      if (correctAnswers.length > 1) {
        setCorrectAnswers([correctAnswers[0]]);
      }
    } else if (typeId === 'multiple') {
      setIsMultiCorrect(true);
      if (correctAnswers.length === 1 && options.length > 1) {
        setCorrectAnswers([correctAnswers[0], options[1].id]);
      }
    } else if (typeId === 'drag_drop') {
      if (!sentences || sentences.length === 0) {
        setSentences([
          { id: 1, prefix: 'Khái niệm 1 là ', correctWord: 'A', suffix: '' },
          { id: 2, prefix: 'Khái niệm 2 là ', correctWord: 'B', suffix: '' }
        ]);
      }
    }
  };

  // Theo dõi trạng thái định dạng tại vị trí con trỏ để tô sáng nút trên thanh công cụ
  const refreshToolbarState = (hostEl = activeEditableElRef.current) => {
    if (typeof document === 'undefined') return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const anchorNode = range.commonAncestorContainer;
      const detectedHost = (anchorNode?.nodeType === 1 ? anchorNode : anchorNode?.parentElement)?.closest?.('.rt-editable');
      if (detectedHost) {
        activeEditableElRef.current = detectedHost;
        savedRangeRef.current = range.cloneRange();
        hostEl = detectedHost;
      }
    }

    if (!hostEl) return;

    try {
      setActiveFormats({
        bold: Boolean(document.queryCommandState('bold')),
        italic: Boolean(document.queryCommandState('italic')),
        underline: Boolean(document.queryCommandState('underline')),
        strikeThrough: Boolean(document.queryCommandState('strikeThrough')),
        superscript: Boolean(document.queryCommandState('superscript')),
        subscript: Boolean(document.queryCommandState('subscript'))
      });

      if (sel && sel.anchorNode) {
        let cur = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        while (cur && cur !== hostEl && hostEl.contains(cur)) {
          const inlineColor = cur.style?.color || cur.getAttribute?.('color');
          const norm = normalizeColorValue(inlineColor);
          if (norm) {
            setCurrentSwatchColor(norm);
            break;
          }
          cur = cur.parentElement;
        }
      }
    } catch {
      // Ignore queryCommandState exceptions in unsupported contexts
    }
  };

  useEffect(() => {
    const onSelChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const node = sel.anchorNode;
      const host = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.rt-editable');
      if (host) {
        refreshToolbarState(host);
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, []);

  // Đảm bảo luôn có 1 ô soạn thảo đang nhận con trỏ (mặc định về ô Câu hỏi chính nếu chưa chọn ô nào)
  const ensureActiveEditableSelection = () => {
    let host = activeEditableElRef.current;
    if (!host || !document.body.contains(host)) {
      questionInputRef.current?.focusEnd?.();
      host = questionInputRef.current?.getElement?.() || null;
      activeEditableElRef.current = host;
    }
    if (!host) return null;

    const sel = window.getSelection();
    const isSelInsideHost = sel && sel.rangeCount > 0 && host.contains(sel.getRangeAt(0).commonAncestorContainer);

    if (!isSelInsideHost) {
      host.focus();
      if (savedRangeRef.current && host.contains(savedRangeRef.current.commonAncestorContainer)) {
        sel?.removeAllRanges();
        sel?.addRange(savedRangeRef.current);
      } else {
        const endRange = document.createRange();
        endRange.selectNodeContents(host);
        endRange.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(endRange);
        savedRangeRef.current = endRange.cloneRange();
      }
    }

    return host;
  };

  const notifyHostInput = (host) => {
    if (!host) return;
    host.dispatchEvent(new Event('input', { bubbles: true }));
    refreshToolbarState(host);
  };

  const handleEditableFocus = (hostEl) => {
    activeEditableElRef.current = hostEl;
    refreshToolbarState(hostEl);
  };

  const handleEditFormulaNode = (mathChipEl, hostEl) => {
    activeEditableElRef.current = hostEl;
    editingMathNodeRef.current = mathChipEl;
    setFormulaModalInitial(mathChipEl.getAttribute('data-latex') || '');
    setIsEditingFormula(true);
    setIsFormulaModalOpen(true);
    setIsColorPickerOpen(false);
    setIsSymbolPickerOpen(false);
  };

  // Chèn hoặc cập nhật khối công thức KaTeX trực tiếp vào ô đang soạn thảo
  const handleConfirmFormula = (latex) => {
    const cleanLatex = String(latex || '').trim();
    if (!cleanLatex) return;

    const chip = document.createElement('span');
    chip.className = 'rt-math rt-math-editable';
    chip.setAttribute('contenteditable', 'false');
    chip.setAttribute('data-latex', cleanLatex);
    chip.setAttribute('title', 'Nhấp để sửa công thức');
    chip.innerHTML = renderLatexToHtml(cleanLatex);

    // Trường hợp sửa lại công thức đã có sẵn trong ô
    if (editingMathNodeRef.current && activeEditableElRef.current?.contains(editingMathNodeRef.current)) {
      const host = activeEditableElRef.current;
      const oldNode = editingMathNodeRef.current;
      oldNode.replaceWith(chip);
      editingMathNodeRef.current = null;
      setIsFormulaModalOpen(false);
      setIsEditingFormula(false);

      host.focus();
      const range = document.createRange();
      range.setStartAfter(chip);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      savedRangeRef.current = range.cloneRange();
      notifyHostInput(host);
      return;
    }

    // Trường hợp chèn công thức mới tại vị trí con trỏ
    setIsFormulaModalOpen(false);
    setIsEditingFormula(false);
    const host = ensureActiveEditableSelection();
    if (!host) return;

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const trailingSpace = document.createTextNode(' ');
      range.insertNode(trailingSpace);
      range.insertNode(chip);

      const nextRange = document.createRange();
      nextRange.setStartAfter(trailingSpace);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    } else {
      host.appendChild(chip);
      host.appendChild(document.createTextNode(' '));
    }

    notifyHostInput(host);
  };

  // Áp dụng định dạng văn bản trực tiếp (WYSIWYG) lên bất kỳ khung Câu hỏi / Đáp án / Giải thích nào đang focus
  const applyFormatting = (formatType, extraData = '') => {
    if (formatType === 'openFormula') {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const node = sel.anchorNode;
        const detectedHost = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.rt-editable');
        if (detectedHost) {
          activeEditableElRef.current = detectedHost;
          savedRangeRef.current = sel.getRangeAt(0).cloneRange();
        }
      }
      editingMathNodeRef.current = null;
      setFormulaModalInitial('');
      setIsEditingFormula(false);
      setIsFormulaModalOpen(true);
      setIsColorPickerOpen(false);
      setIsSymbolPickerOpen(false);
      return;
    }

    const host = ensureActiveEditableSelection();
    if (!host) return;

    try {
      document.execCommand('styleWithCSS', false, false);
    } catch {}

    switch (formatType) {
      case 'bold':
        document.execCommand('bold', false, null);
        break;
      case 'italic':
        document.execCommand('italic', false, null);
        break;
      case 'underline':
        document.execCommand('underline', false, null);
        break;
      case 'strikethrough':
        document.execCommand('strikeThrough', false, null);
        break;
      case 'superscript':
        if (document.queryCommandState('subscript')) {
          document.execCommand('subscript', false, null);
        }
        document.execCommand('superscript', false, null);
        break;
      case 'subscript':
        if (document.queryCommandState('superscript')) {
          document.execCommand('superscript', false, null);
        }
        document.execCommand('subscript', false, null);
        break;
      case 'color': {
        if (extraData) {
          setCurrentSwatchColor(extraData);
          document.execCommand('foreColor', false, extraData);
        } else {
          // Đặt lại màu chữ mặc định mà vẫn giữ nguyên các định dạng Đậm / Nghiêng / Mũ khác
          document.execCommand('foreColor', false, '#010203');
          const sentinels = host.querySelectorAll('font[color="#010203"], span[style*="1, 2, 3"], span[style*="#010203"]');
          sentinels.forEach(el => {
            el.removeAttribute('color');
            if (el.style) el.style.color = '';
          });
        }
        break;
      }
      case 'symbol':
        if (extraData) {
          document.execCommand('insertText', false, extraData);
        }
        break;
      case 'clear':
        document.execCommand('removeFormat', false, null);
        if (document.queryCommandState('superscript')) {
          document.execCommand('superscript', false, null);
        }
        if (document.queryCommandState('subscript')) {
          document.execCommand('subscript', false, null);
        }
        break;
      default:
        break;
    }

    notifyHostInput(host);
  };

  // Toggle Nhiều đáp án đúng ở footer
  const handleToggleMultiCorrect = () => {
    const nextVal = !isMultiCorrect;
    setIsMultiCorrect(nextVal);
    if (nextVal) {
      setQuestionType('multiple');
      if (correctAnswers.length === 1 && options.length > 1) {
        setCorrectAnswers([correctAnswers[0], options[1].id]);
      }
    } else {
      setQuestionType('single');
      if (correctAnswers.length > 1) {
        setCorrectAnswers([correctAnswers[0]]);
      }
    }
  };

  const handleOptionTextChange = (idx, text) => {
    const updated = [...options];
    updated[idx].text = text;
    setOptions(updated);
    if (!hasManualLayoutOverride) {
      setIsVerticalLayout(shouldUseVerticalLayout(updated));
    }
  };

  const handleToggleOptionCorrect = (optId) => {
    if (isMultiCorrect) {
      if (correctAnswers.includes(optId)) {
        if (correctAnswers.length > 1) {
          setCorrectAnswers(correctAnswers.filter(id => id !== optId));
        }
      } else {
        setCorrectAnswers([...correctAnswers, optId]);
      }
    } else {
      setCorrectAnswers([optId]);
    }
  };

  const handleDeleteOption = (idx) => {
    if (options.length <= 2) {
      alert("Câu hỏi cần ít nhất 2 phương án trả lời!");
      return;
    }
    const removedId = options[idx].id;
    const updated = options.filter((_, i) => i !== idx);
    setOptions(updated);
    if (!hasManualLayoutOverride) {
      setIsVerticalLayout(shouldUseVerticalLayout(updated));
    }
    if (correctAnswers.includes(removedId)) {
      setCorrectAnswers([updated[0].id]);
    }
  };

  const handleAddOption = () => {
    if (options.length >= 6) {
      alert("Tối đa 6 phương án trả lời!");
      return;
    }
    const nextLetter = String.fromCharCode(65 + options.length);
    const updated = [...options, { id: nextLetter, text: '', image: '' }];
    setOptions(updated);
    if (!hasManualLayoutOverride) {
      setIsVerticalLayout(shouldUseVerticalLayout(updated));
    }
  };

  // Helper xử lý tệp ảnh (từ upload, dán Clipboard Ctrl+V hoặc kéo thả)
  const processImageFile = (file, targetIdx = null) => {
    if (!file || !file.type.startsWith('image/')) {
      alert("Vui lòng chọn hoặc dán một tệp hình ảnh hợp lệ!");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl === 'string') {
        if (targetIdx !== null) {
          const currentOpts = optionsRef.current;
          const updated = [...currentOpts];
          if (updated[targetIdx]) {
            updated[targetIdx].image = dataUrl;
            setOptions(updated);
            setOptionImageTargetIdx(null);
            showToast(`📸 Đã dán ảnh cho Lựa chọn ${updated[targetIdx]?.id || ''}!`);
          }
        } else {
          setImageUrl(dataUrl);
          setIsImageModalOpen(false);
          showToast("📸 Đã dán ảnh minh họa cho câu hỏi từ bộ nhớ tạm (Ctrl + V)!");
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Trích xuất file ảnh từ Clipboard event (hỗ trợ Ctrl+V ảnh chụp màn hình, ảnh copy từ web, file ảnh)
  const extractImageFromClipboard = (e) => {
    if (!e.clipboardData) return null;

    // 1. Kiểm tra clipboardData.items (hỗ trợ ảnh chụp màn hình, Snipping Tool, PrtScn, Copy image từ trình duyệt)
    const items = e.clipboardData.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) return file;
        }
      }
    }

    // 2. Kiểm tra clipboardData.files (khi người dùng copy tệp ảnh từ File Explorer)
    const files = e.clipboardData.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.type && file.type.startsWith('image/')) {
          return file;
        }
      }
    }

    return null;
  };

  // Xử lý tải ảnh từ máy tính (FileReader sang base64 data URL)
  const handleUploadLocalImage = (e, targetIdx = null) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImageFile(file, targetIdx);
  };

  // Kéo thả ảnh trực tiếp vào khung câu hỏi
  const handleDropQuestionImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = Array.from(files).find(f => f.type && f.type.startsWith('image/'));
      if (file) {
        processImageFile(file, null);
      }
    }
  };

  // Lắng nghe sự kiện paste ảnh từ Clipboard (Ctrl + V) trên toàn giao diện
  useEffect(() => {
    const handleGlobalPaste = (e) => {
      const imageFile = extractImageFromClipboard(e);
      if (!imageFile) {
        // Không có ảnh trong clipboard -> để sự kiện paste văn bản bình thường
        return;
      }

      // Có ảnh trong clipboard -> Chặn dán ký tự thừa vào ô nhập
      e.preventDefault();
      e.stopPropagation();

      // Xác định mục tiêu gán ảnh:
      // A. Nếu đang mở modal chèn ảnh cho 1 đáp án cụ thể
      if (optionImageTargetIdxRef.current !== null) {
        processImageFile(imageFile, optionImageTargetIdxRef.current);
        return;
      }

      // B. Nếu con trỏ chuột đang focus ở 1 ô nhập đáp án
      const activeEl = document.activeElement;
      const optHost = activeEl?.closest?.('[data-option-idx]');
      if (optHost) {
        const optIdx = parseInt(optHost.getAttribute('data-option-idx'), 10);
        if (!isNaN(optIdx) && optIdx >= 0) {
          processImageFile(imageFile, optIdx);
          return;
        }
      }

      // C. Mặc định: Gán ảnh cho câu hỏi hiện tại
      processImageFile(imageFile, null);
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, []);

  // Lưu câu hỏi
  const handleSave = async () => {
    if (!stripRichText(questionText).trim()) {
      alert("Vui lòng nhập nội dung câu hỏi!");
      return;
    }

    setIsSaving(true);
    try {
      const updatedQuestion = {
        ...question,
        question: questionText,
        type: questionType,
        timeLimit: Number(timeLimit) || 30,
        points: Number(points) || 1,
        explanation: explanation,
        image: imageUrl || undefined,
        video: videoUrl || undefined
      };

      if (questionType === 'single') {
        updatedQuestion.options = options;
        updatedQuestion.correctAnswer = correctAnswers[0] || options[0]?.id || 'A';
        updatedQuestion.isVerticalLayout = Boolean(isVerticalLayout);
        updatedQuestion.layout = isVerticalLayout ? 'vertical' : 'horizontal';
      } else if (questionType === 'multiple') {
        updatedQuestion.options = options;
        updatedQuestion.correctAnswer = correctAnswers;
        updatedQuestion.isVerticalLayout = Boolean(isVerticalLayout);
        updatedQuestion.layout = isVerticalLayout ? 'vertical' : 'horizontal';
      } else if (questionType === 'true_false_multi') {
        updatedQuestion.parts = tfParts;
      } else if (questionType === 'short_answer') {
        updatedQuestion.correctAnswer = shortAnswer;
      } else if (questionType === 'essay') {
        updatedQuestion.sampleAnswer = sampleAnswer;
        updatedQuestion.criteria = criteria;
        updatedQuestion.maxScore = points || 10;
      } else if (questionType === 'categorize') {
        updatedQuestion.categories = categories;
        const validCategoryItems = categoryItems.filter(it => stripRichText(it.text).trim());
        const validDistractors = distractorItems.filter(d => stripRichText(d.text).trim());
        const allItems = [
          ...validCategoryItems.map(it => ({ id: it.id, text: String(it.text || '').trim(), categoryId: it.categoryId })),
          ...validDistractors.map(d => ({ id: d.id, text: String(d.text || '').trim(), categoryId: null, isDistractor: true }))
        ];
        updatedQuestion.items = allItems;
        updatedQuestion.distractors = validDistractors.map(d => String(d.text || '').trim());
      } else if (questionType === 'drag_drop') {
        updatedQuestion.sentences = normalizeSentences(sentences);
        const validCorrectWords = sentences
          .map(s => String(s.correctWord || '').trim())
          .filter(w => stripRichText(w).trim());
        const validDistractorWords = dragDistractors
          .map(d => String(d.text || '').trim())
          .filter(w => stripRichText(w).trim());
        updatedQuestion.draggableItems = [...validCorrectWords, ...validDistractorWords];
        updatedQuestion.distractors = validDistractorWords;
      }

      await onSave(updatedQuestion);
    } catch (err) {
      alert("Lỗi khi lưu câu hỏi: " + (err.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // Lấy thông tin dạng câu hỏi hiện tại
  const currentTypeInfo = QUESTION_TYPES.find(t => t.id === questionType) || QUESTION_TYPES[0];
  const CurrentTypeIcon = currentTypeInfo.icon;

  return (
    <div className="flex-1 bg-white min-h-[calc(100vh-64px)] flex flex-col antialiased select-none">

      {/* 1. TOP HEADER TOOLBAR */}
      <div className="h-14 border-b border-slate-200 px-2.5 sm:px-4 flex items-center justify-between bg-white shrink-0 relative z-30 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Nút quay lại < */}
          <button
            onClick={onCancel}
            title="Quay lại danh sách câu hỏi"
            className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* NÚT DROPDOWN CÁC DẠNG CÂU HỎI HIỆN TẠI CỦA HỆ THỐNG */}
          <div className="relative min-w-0">
            <button
              onClick={() => {
                setIsTypeDropdownOpen(prev => !prev);
                setIsTimeDropdownOpen(false);
                setIsPointsDropdownOpen(false);
                setIsSymbolPickerOpen(false);
              }}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-400 text-xs font-semibold text-slate-700 bg-white transition-all shadow-2xs hover:bg-slate-50 cursor-pointer max-w-[140px] xs:max-w-[200px] sm:max-w-none"
            >
              <span className={`w-4 h-4 rounded-sm ${currentTypeInfo.iconColor} flex items-center justify-center text-[10px] font-bold shrink-0`}>
                <CurrentTypeIcon className="w-3 h-3" />
              </span>
              <span className="truncate">{currentTypeInfo.name}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isTypeDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Menu Popover danh sách dạng câu hỏi */}
            {isTypeDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsTypeDropdownOpen(false)}
                />
                <div className="absolute top-full left-0 mt-1.5 w-64 sm:w-72 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 max-h-[85vh] overflow-y-auto">
                  <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Các dạng câu hỏi
                  </div>
                  {QUESTION_TYPES.map((t) => {
                    const TypeIcon = t.icon;
                    const isSelected = t.id === questionType;

                    return (
                      <button
                        key={t.id}
                        onClick={() => handleSelectQuestionType(t.id)}
                        className={`w-full px-3 py-2 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${isSelected ? 'bg-purple-50/80 text-purple-950' : 'hover:bg-slate-50 text-slate-800'
                          }`}
                      >
                        <div className={`w-6 h-6 rounded-md ${t.iconColor} flex items-center justify-center shrink-0 shadow-2xs`}>
                          <TypeIcon className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex-1 text-xs font-semibold truncate">{t.name}</span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-purple-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* CÁC NÚT BÊN PHẢI: Thời gian, Điểm, Hủy, Lưu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* DROPDOWN CHỌN THỜI GIAN */}
          <div className="relative">
            <button
              onClick={() => {
                setIsTimeDropdownOpen(prev => !prev);
                setIsTypeDropdownOpen(false);
                setIsPointsDropdownOpen(false);
                setIsSymbolPickerOpen(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-400 text-xs font-semibold text-slate-700 bg-white shadow-2xs transition-all hover:bg-slate-50 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="hidden sm:inline">{timeLimit >= 60 ? `${timeLimit / 60} phút` : `${timeLimit} giây`}</span>
              <span className="sm:hidden">{timeLimit >= 60 ? `${timeLimit / 60}m` : `${timeLimit}s`}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {isTimeDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsTimeDropdownOpen(false)} />
                <div className="absolute top-full right-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Thời gian làm bài
                  </div>
                  {TIME_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        setTimeLimit(opt.value);
                        setIsTimeDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${timeLimit === opt.value ? 'bg-purple-50 text-purple-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <span>{opt.label}</span>
                      {timeLimit === opt.value && <Check className="w-3.5 h-3.5 text-purple-600" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* DROPDOWN CHỌN ĐIỂM SỐ */}
          <div className="relative">
            <button
              onClick={() => {
                setIsPointsDropdownOpen(prev => !prev);
                setIsTypeDropdownOpen(false);
                setIsTimeDropdownOpen(false);
                setIsSymbolPickerOpen(false);
              }}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-slate-300 hover:border-slate-400 text-xs font-semibold text-slate-700 bg-white shadow-2xs transition-all hover:bg-slate-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="hidden sm:inline">{points} điểm</span>
              <span className="sm:hidden">{points}đ</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {isPointsDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsPointsDropdownOpen(false)} />
                <div className="absolute top-full right-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Thang điểm câu hỏi
                  </div>
                  {POINT_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        setPoints(opt.value);
                        setIsPointsDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${points === opt.value ? 'bg-purple-50 text-purple-700 font-bold' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                    >
                      <span>{opt.label}</span>
                      {points === opt.value && <Check className="w-3.5 h-3.5 text-purple-600" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Nút Hủy (Ẩn trên mobile vì đã có ArrowLeft) */}
          <button
            onClick={onCancel}
            className="hidden sm:inline-block px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Hủy
          </button>

          {/* Nút LƯU MÀU TÍM */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-3 sm:px-5 py-1.5 bg-[#78398e] hover:bg-[#632977] disabled:opacity-75 text-white text-xs font-bold rounded-lg flex items-center gap-1 sm:gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Lưu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. THANH FORMAT FONT CHỮ TRỰC TIẾP (A [Màu chữ], B, I, U, S, X¹, X₁, ∑, f(x), Tx [Xóa định dạng]) */}
      <div className="h-10 border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between bg-white text-xs text-slate-700 shrink-0 relative z-20">
        <div className="flex items-center gap-2 sm:gap-3 font-serif text-sm overflow-x-auto sm:overflow-visible scrollbar-none py-1">
          {/* Nút A: Chọn màu chữ */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setIsColorPickerOpen(prev => !prev);
                setIsSymbolPickerOpen(false);
                setIsTypeDropdownOpen(false);
                setIsTimeDropdownOpen(false);
                setIsPointsDropdownOpen(false);
              }}
              title="Chọn màu chữ"
              className={`w-7 h-7 rounded flex flex-col items-center justify-center font-sans font-extrabold text-slate-800 transition-colors cursor-pointer ${
                isColorPickerOpen ? 'bg-purple-100 text-purple-800' : 'hover:bg-slate-100'
              }`}
            >
              <span className="text-xs leading-none">A</span>
              <span
                className="w-4 h-1 rounded-full mt-0.5 border border-black/15"
                style={{ backgroundColor: currentSwatchColor || '#facc15' }}
              />
            </button>

            {isColorPickerOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsColorPickerOpen(false)} />
                <div className="absolute top-full left-0 mt-2 w-60 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Màu chữ hiển thị
                  </div>
                  <div className="grid grid-cols-5 gap-2 mb-2.5">
                    {RICH_TEXT_COLORS.filter(c => c.hex).map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          applyFormatting('color', col.hex);
                          setIsColorPickerOpen(false);
                        }}
                        title={col.name}
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-transform hover:scale-110 cursor-pointer shadow-2xs ${
                          currentSwatchColor?.toLowerCase() === col.hex.toLowerCase()
                            ? 'ring-2 ring-[#d82a7a] border-white'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: col.hex }}
                      >
                        {currentSwatchColor?.toLowerCase() === col.hex.toLowerCase() && (
                          <Check className={`w-3.5 h-3.5 stroke-[3] ${col.id === 'white' || col.id === 'yellow' ? 'text-slate-900' : 'text-white'}`} />
                        )}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyFormatting('color', '');
                      setIsColorPickerOpen(false);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    Đặt lại màu mặc định
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Nút B: In đậm */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('bold')}
            title="In đậm (Ctrl + B)"
            className={`w-7 h-7 rounded flex items-center justify-center font-bold transition-colors cursor-pointer ${
              activeFormats.bold ? 'bg-purple-100 text-purple-800 ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            B
          </button>

          {/* Nút I: In nghiêng */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('italic')}
            title="In nghiêng (Ctrl + I)"
            className={`w-7 h-7 rounded flex items-center justify-center italic transition-colors cursor-pointer ${
              activeFormats.italic ? 'bg-purple-100 text-purple-800 ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            I
          </button>

          {/* Nút U: Gạch chân */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('underline')}
            title="Gạch chân (Ctrl + U)"
            className={`w-7 h-7 rounded flex items-center justify-center underline transition-colors cursor-pointer ${
              activeFormats.underline ? 'bg-purple-100 text-purple-800 ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            U
          </button>

          {/* Nút S: Gạch ngang */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('strikethrough')}
            title="Gạch ngang chữ"
            className={`w-7 h-7 rounded flex items-center justify-center line-through transition-colors cursor-pointer ${
              activeFormats.strikeThrough ? 'bg-purple-100 text-purple-800 ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            S
          </button>

          {/* Nút X¹: Chỉ số trên (Superscript) */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('superscript')}
            title="Chỉ số trên / Số mũ (Bôi đen hoặc bấm rồi gõ)"
            className={`w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer ${
              activeFormats.superscript ? 'bg-purple-100 text-purple-800 font-bold ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            X¹
          </button>

          {/* Nút X₁: Chỉ số dưới (Subscript) */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('subscript')}
            title="Chỉ số dưới (Bôi đen hoặc bấm rồi gõ)"
            className={`w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer ${
              activeFormats.subscript ? 'bg-purple-100 text-purple-800 font-bold ring-1 ring-purple-300' : 'hover:bg-slate-100 text-slate-900'
            }`}
          >
            X₁
          </button>

          {/* Nút ∑: Ký hiệu toán học */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setIsSymbolPickerOpen(prev => !prev);
                setIsColorPickerOpen(false);
                setIsTypeDropdownOpen(false);
                setIsTimeDropdownOpen(false);
                setIsPointsDropdownOpen(false);
              }}
              title="Bảng ký hiệu toán học & khoa học"
              className={`w-7 h-7 rounded flex items-center justify-center text-slate-900 transition-colors cursor-pointer ${
                isSymbolPickerOpen ? 'bg-purple-100 text-purple-700 font-bold' : 'hover:bg-slate-100'
              }`}
            >
              Σ
            </button>

            {isSymbolPickerOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsSymbolPickerOpen(false)} />
                <div className="absolute top-full left-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Ký hiệu toán học & khoa học
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {MATH_SYMBOLS.map((sym, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          applyFormatting('symbol', sym);
                          setIsSymbolPickerOpen(false);
                        }}
                        className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-purple-50 hover:border-purple-300 text-slate-800 text-base font-semibold flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Nút f(x): Hộp thoại công thức Toán / Hóa học trực quan */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('openFormula')}
            title="Chèn công thức Toán / Hóa học trực quan"
            className="px-2 h-7 rounded hover:bg-slate-100 flex items-center justify-center italic text-slate-900 transition-colors cursor-pointer font-serif"
          >
            f(x)
          </button>

          <div className="w-px h-4 bg-slate-200 mx-0.5 shrink-0" />

          {/* Nút Tx: Xóa toàn bộ định dạng của vùng chữ đang chọn */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormatting('clear')}
            title="Xóa định dạng (Đưa về chữ mặc định)"
            className="w-7 h-7 rounded hover:bg-slate-100 flex items-center justify-center text-slate-600 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Ô nhập giải thích (Nếu được mở) */}
      {showExplanationInput && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
          <RichTextEditable
            singleLine
            variant="amber"
            value={explanation}
            onChange={setExplanation}
            onActiveFocus={handleEditableFocus}
            onSelectionStateChange={refreshToolbarState}
            onEditFormulaNode={handleEditFormulaNode}
            placeholder="Nhập lời giải thích hoặc gợi ý cho đáp án..."
            className="flex-1 bg-transparent text-xs text-amber-950 outline-none"
          />
          <button
            onClick={() => setShowExplanationInput(false)}
            className="text-amber-500 hover:text-amber-800 text-xs px-2 py-0.5 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3. KHÔNG GIAN SOẠN THẢO CHÍNH - TÔNG MÀU TÍM ĐEN HUYỀN BÍ */}
      <div className="flex-1 bg-[#471842] p-3 sm:p-6 lg:p-8 flex flex-col justify-between overflow-y-auto">

        {/* VÙNG NHẬP CÂU HỎI */}
        <div
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={handleDropQuestionImage}
          className="relative bg-[#2d0e2b] border-2 border-[#64245f] rounded-2xl p-4 pt-12 sm:p-8 sm:pt-12 mb-4 sm:mb-6 min-h-[160px] sm:min-h-[220px] flex flex-col justify-center items-center shadow-lg group"
        >

          {/* CÁC NÚT MEDIA GÓC TRÊN BÊN TRÁI: ẢNH VÀ VIDEO (ĐÃ BỎ NÚT GHI ÂM) */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-2 z-10">
            {/* Nút Thêm Hình ảnh */}
            <button
              type="button"
              onClick={() => setIsImageModalOpen(true)}
              title="Thêm hình ảnh cho câu hỏi (Bấm hoặc nhấn Ctrl + V để dán ảnh)"
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors relative cursor-pointer ${imageUrl ? 'bg-amber-500 text-slate-900' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
            >
              <ImageIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="absolute -top-1 -right-1 text-[9px] text-amber-400">⚡</span>
            </button>

            {/* Nút Thêm Video */}
            <button
              type="button"
              onClick={() => setIsVideoModalOpen(true)}
              title="Thêm video minh họa (YouTube / MP4)"
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${videoUrl ? 'bg-rose-500 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
            >
              <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {imageUrl || videoUrl ? (
            /* Trên điện thoại: xếp dọc (ảnh/video ở trên, câu hỏi ở dưới); trên máy tính: 2 cột (ảnh/video bên trái, câu hỏi bên phải) */
            <div className="w-full flex flex-col md:flex-row items-center gap-4 md:gap-6">
              {/* Ô bên trái: Hình ảnh / Video minh họa */}
              <div className="w-full md:w-[38%] lg:w-[34%] flex flex-col items-center justify-center gap-3 shrink-0">
                {imageUrl && (
                  <div className="relative group/img">
                    <img
                      src={imageUrl}
                      alt="Question Media"
                      className="max-h-40 sm:max-h-56 md:max-h-64 rounded-lg border border-white/20 object-contain shadow-md bg-black/20"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      title="Xóa hình ảnh"
                      className="absolute -top-2 -right-2 w-6 h-6 bg-rose-600 hover:bg-rose-700 rounded-full text-white text-xs flex items-center justify-center shadow-md transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {videoUrl && (
                  <div className="relative group/video w-full flex justify-center">
                    <div className="w-64 sm:w-72 md:w-full md:max-w-sm aspect-video bg-black/40 rounded-lg overflow-hidden border border-white/20 flex items-center justify-center">
                      {videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be') ? (
                        <iframe
                          src={videoUrl.replace('watch?v=', 'embed/')}
                          title="Video preview"
                          className="w-full h-full"
                          allowFullScreen
                        />
                      ) : (
                        <video src={videoUrl} controls className="w-full h-full object-cover" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setVideoUrl('')}
                      title="Xóa video"
                      className="absolute -top-2 -right-2 w-6 h-6 bg-rose-600 hover:bg-rose-700 rounded-full text-white text-xs flex items-center justify-center shadow-md transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Ô bên phải: Nội dung câu hỏi */}
              <div className="w-full md:flex-1 flex items-center justify-center min-w-0">
                <RichTextEditable
                  ref={questionInputRef}
                  value={questionText}
                  onChange={setQuestionText}
                  onActiveFocus={handleEditableFocus}
                  onSelectionStateChange={refreshToolbarState}
                  onEditFormulaNode={handleEditFormulaNode}
                  placeholder="Nhập nội dung câu hỏi tại đây..."
                  className="w-full min-h-[120px] flex flex-col justify-center text-center bg-transparent text-white text-base sm:text-xl md:text-2xl font-normal outline-none leading-relaxed"
                />
              </div>
            </div>
          ) : (
            /* Khi không có ảnh/video: ô nhập câu hỏi rộng rãi chính giữa màn hình */
            <RichTextEditable
              ref={questionInputRef}
              value={questionText}
              onChange={setQuestionText}
              onActiveFocus={handleEditableFocus}
              onSelectionStateChange={refreshToolbarState}
              onEditFormulaNode={handleEditFormulaNode}
              placeholder="Nhập nội dung câu hỏi tại đây..."
              className="w-full min-h-[110px] px-2 sm:px-6 text-center bg-transparent text-white text-base sm:text-xl md:text-2xl font-normal outline-none leading-relaxed"
            />
          )}
        </div>

        {/* 4. KHU VỰC ĐÁP ÁN THEO TỪNG DẠNG CÂU HỎI */}

        {/* DẠNG 1 & 2: TRẮC NGHIỆM 1 HOẶC NHIỀU ĐÁP ÁN (single / multiple) */}
        {(questionType === 'single' || questionType === 'multiple') && (
          <div className={`grid gap-3 sm:gap-4 mb-4 sm:mb-6 ${isVerticalLayout
            ? 'grid-cols-1 w-full'
            : options.length <= 4
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}>
            {options.map((opt, idx) => {
              const color = defaultColors[idx % defaultColors.length];
              const isCorrect = correctAnswers.includes(opt.id);

              return (
                <div
                  key={opt.id}
                  onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const files = e.dataTransfer?.files;
                    if (files && files.length > 0) {
                      const file = Array.from(files).find(f => f.type && f.type.startsWith('image/'));
                      if (file) {
                        processImageFile(file, idx);
                      }
                    }
                  }}
                  className={`${color.bg} border-2 ${color.border} rounded-2xl p-3 sm:p-4 ${isVerticalLayout ? 'min-h-[84px]' : 'min-h-[130px] sm:min-h-[170px]'
                    } flex flex-col justify-between text-white relative shadow-md transition-all`}
                >
                  {/* Thanh action góc trên thẻ: Icon Xóa, Icon Ảnh + Icon Dấu Tích Chọn Đúng */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 opacity-80 hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleDeleteOption(idx)}
                        title="Xóa phương án này"
                        className="w-6 h-6 rounded-md bg-black/20 hover:bg-black/40 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-white/80" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOptionImageTargetIdx(idx)}
                        title="Chèn ảnh cho phương án này"
                        className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${opt.image ? 'bg-amber-400 text-slate-900' : 'bg-black/20 hover:bg-black/40 text-white/80'
                          }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Nút tích đánh dấu ĐÁP ÁN ĐÚNG ✓ (Vuông cho Nhiều đáp án, Tròn cho 1 đáp án) */}
                    <button
                      type="button"
                      onClick={() => handleToggleOptionCorrect(opt.id)}
                      title={isCorrect ? "Đây là đáp án đúng" : "Nhấp để chọn làm đáp án đúng"}
                      className={`w-7 h-7 ${questionType === 'multiple' ? 'rounded-lg' : 'rounded-full'} flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer ${isCorrect
                        ? 'bg-emerald-500 text-white'
                        : 'bg-black/20 text-white/40 hover:bg-black/40 hover:text-white'
                        }`}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>
                  </div>

                  {/* Ảnh đính kèm phương án nếu có */}
                  {opt.image && (
                    <div className="relative mt-2 max-h-20 flex justify-center group/optimg">
                      <img src={opt.image} alt="Option Illustration" className="max-h-20 rounded border border-white/20 object-contain shadow-xs" />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...options];
                          updated[idx].image = '';
                          setOptions(updated);
                        }}
                        className="absolute -top-1 right-2 w-4 h-4 bg-rose-600 rounded-full text-white text-[10px] flex items-center justify-center opacity-0 group-hover/optimg:opacity-100 transition-opacity"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Nội dung câu trả lời chính giữa thẻ */}
                  <div className="my-auto py-1.5">
                    <RichTextEditable
                      data-option-idx={idx}
                      value={opt.text}
                      onChange={(val) => handleOptionTextChange(idx, val)}
                      onActiveFocus={handleEditableFocus}
                      onSelectionStateChange={refreshToolbarState}
                      onEditFormulaNode={handleEditFormulaNode}
                      placeholder={`Đáp án ${idx + 1}`}
                      className={`w-full min-h-[44px] bg-transparent text-center text-white font-normal outline-none leading-snug ${isVerticalLayout
                        ? 'text-sm sm:text-base'
                        : 'text-base md:text-lg'
                        }`}
                    />
                  </div>

                  {/* Chân thẻ hiển thị nhãn A, B, C, D */}
                  <div className="text-[11px] font-semibold text-white/60 text-right">
                    Lựa chọn {opt.id}
                  </div>
                </div>
              );
            })}

            {/* Nút thêm phương án mới */}
            {options.length < 6 && (
              <button
                type="button"
                onClick={handleAddOption}
                className={`border-2 border-dashed border-white/20 hover:border-white/50 rounded-2xl p-4 ${isVerticalLayout ? 'min-h-[64px] flex-row gap-2' : 'min-h-[170px] flex-col'
                  } flex items-center justify-center text-white/60 hover:text-white transition-all bg-white/5 hover:bg-white/10 cursor-pointer`}
              >
                <Plus className={isVerticalLayout ? 'w-5 h-5' : 'w-8 h-8 mb-1'} />
                <span className="text-xs font-bold">Thêm đáp án</span>
              </button>
            )}
          </div>
        )}

        {/* DẠNG 3: ĐOẠN VĂN (true_false_multi: gồm các ý Đúng/Sai hoặc Điền vào chỗ trống) */}
        {questionType === 'true_false_multi' && (
          <div className="bg-[#240520] border-2 border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-6 mb-6 text-white space-y-5 shadow-2xl">
            {/* Header thanh công cụ */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-xs font-bold text-purple-300 uppercase tracking-wider block">
                  Thiết lập các ý theo đoạn văn
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextId = String.fromCharCode(65 + tfParts.length);
                    setTfParts([...tfParts, { id: nextId, type: 'true_false', text: `Mệnh đề ${tfParts.length + 1}`, isCorrect: true, correctAnswer: '' }]);
                  }}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm ý Đúng/Sai</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextId = String.fromCharCode(65 + tfParts.length);
                    setTfParts([...tfParts, { id: nextId, type: 'fill_blank', text: `Ý ${tfParts.length + 1} (chỗ trống)...`, isCorrect: true, correctAnswer: '' }]);
                  }}
                  className="px-3 py-1.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm ý Điền từ</span>
                </button>
              </div>
            </div>

            {/* Chuyển đổi nhanh toàn bộ */}
            <div className="flex items-center justify-between text-xs bg-white/5 p-2 sm:px-3 rounded-xl border border-white/10">
              <span className="text-white/60 font-semibold">Chuyển đổi nhanh tất cả ({tfParts.length} ý):</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTfParts(tfParts.map(p => ({ ...p, type: 'true_false' })));
                  }}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-purple-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Tất cả Đúng/Sai
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTfParts(tfParts.map(p => ({ ...p, type: 'fill_blank' })));
                  }}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-pink-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Tất cả Điền từ
                </button>
              </div>
            </div>

            {/* Danh sách các ý con */}
            <div className="space-y-3">
              {tfParts.map((part, pIdx) => {
                const isFillBlank = part.type === 'fill_blank';

                return (
                  <div key={part.id || pIdx} className="bg-black/30 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3 transition-all">
                    {/* Header từng ý: ID + Switch loại Đúng/Sai hoặc Điền từ + Xóa */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-purple-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-sm">
                          {part.id}
                        </span>
                        <span className="font-bold text-slate-200">Ý {part.id}</span>
                      </div>

                      {/* Nút chọn loại câu hỏi cho ý này */}
                      <div className="flex items-center bg-black/40 p-0.5 rounded-lg border border-white/10 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...tfParts];
                            updated[pIdx].type = 'true_false';
                            setTfParts(updated);
                          }}
                          className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${!isFillBlank ? 'bg-purple-600 text-white shadow-xs font-bold' : 'text-white/50 hover:text-white'
                            }`}
                        >
                          Đúng / Sai
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...tfParts];
                            updated[pIdx].type = 'fill_blank';
                            setTfParts(updated);
                          }}
                          className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${isFillBlank ? 'bg-[#d82a7a] text-white shadow-xs font-bold' : 'text-white/50 hover:text-white'
                            }`}
                        >
                          Điền vào chỗ trống
                        </button>
                      </div>

                      {tfParts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setTfParts(tfParts.filter((_, i) => i !== pIdx))}
                          className="w-7 h-7 rounded-lg text-white/40 hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                          title="Xóa ý này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Nội dung câu hỏi của ý */}
                    <div>
                      <RichTextEditable
                        singleLine
                        value={part.text}
                        onChange={(val) => {
                          const updated = [...tfParts];
                          updated[pIdx] = { ...updated[pIdx], text: val };
                          setTfParts(updated);
                        }}
                        onActiveFocus={handleEditableFocus}
                        onSelectionStateChange={refreshToolbarState}
                        onEditFormulaNode={handleEditFormulaNode}
                        placeholder={isFillBlank ? `Nhập câu văn chứa chỗ trống cho ý ${part.id}... (VD: Năm thành lập Đảng là...)` : `Nhập nội dung mệnh đề nhận định cho ý ${part.id}...`}
                        className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/20 border border-white/20 focus:border-purple-400 rounded-xl px-3.5 py-2 text-white font-normal text-xs sm:text-sm outline-none transition-all"
                      />
                    </div>

                    {/* Khu vực thiết lập đáp án đúng */}
                    {!isFillBlank ? (
                      /* DẠNG ĐÚNG / SAI */
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[11px] text-white/60 font-semibold">Đáp án đúng:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...tfParts];
                              updated[pIdx].isCorrect = true;
                              setTfParts(updated);
                            }}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${part.isCorrect
                              ? 'bg-emerald-500 text-white shadow-md ring-2 ring-emerald-400/50'
                              : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>ĐÚNG</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...tfParts];
                              updated[pIdx].isCorrect = false;
                              setTfParts(updated);
                            }}
                            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${!part.isCorrect
                              ? 'bg-rose-500 text-white shadow-md ring-2 ring-rose-400/50'
                              : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>SAI</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* DẠNG ĐIỀN VÀO CHỖ TRỐNG */
                      <div className="p-2.5 sm:p-3 bg-pink-950/30 border border-[#d82a7a]/40 rounded-xl flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                        <span className="font-bold text-pink-300 shrink-0 flex items-center gap-1.5">
                          <Check className="w-4 h-4 text-pink-400" />
                          <span>Đáp án đúng cần điền:</span>
                        </span>
                        <input
                          type="text"
                          value={part.correctAnswer || ''}
                          onChange={(e) => {
                            const updated = [...tfParts];
                            updated[pIdx].correctAnswer = e.target.value;
                            setTfParts(updated);
                          }}
                          placeholder="Ví dụ: 1930 (có thể nhập nhiều đáp án đúng cách nhau bởi dấu phẩy)..."
                          className="flex-1 bg-white text-slate-900 font-bold rounded-lg px-3 py-1.5 text-xs sm:text-sm outline-none border border-slate-200 placeholder:text-slate-400"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* DẠNG 4: ĐIỀN TỪ / TRẢ LỜI NGẮN (short_answer) */}
        {questionType === 'short_answer' && (
          <div className="bg-[#2d0e2b] border-2 border-[#64245f] rounded-2xl p-6 mb-6 text-white space-y-4 w-full">
            <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
              Đáp án chuẩn hoặc từ khóa hệ thống sẽ so khớp:
            </div>
            <input
              type="text"
              value={shortAnswer}
              onChange={(e) => setShortAnswer(e.target.value)}
              placeholder="Nhập đáp án đúng chuẩn (Ví dụ: LAN, Hệ điều hành, 1945)..."
              className="w-full bg-white/10 border-2 border-indigo-500/50 rounded-xl px-4 py-3 text-white text-base font-normal outline-none focus:border-indigo-400"
            />
          </div>
        )}

        {/* DẠNG 5: TỰ LUẬN CHẤM ĐIỂM AI (essay) */}
        {questionType === 'essay' && (
          <div className="bg-[#2d0e2b] border-2 border-[#64245f] rounded-2xl p-6 mb-6 text-white space-y-4 w-full">
            <div>
              <div className="text-xs font-bold text-pink-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-pink-400" />
                <span>Dàn ý / Đáp án mẫu cho Gemini AI tham chiếu</span>
              </div>
              <textarea
                rows={3}
                value={sampleAnswer}
                onChange={(e) => setSampleAnswer(e.target.value)}
                placeholder="Nhập các luận điểm, từ khóa cốt lõi cần có trong bài làm của người học..."
                className="w-full bg-white/10 border border-white/20 rounded-xl p-3 text-white text-sm outline-none focus:border-pink-400 resize-none leading-relaxed"
              />
            </div>

            <div>
              <div className="text-xs font-bold text-pink-300 uppercase tracking-wider mb-1.5">
                Barem tiêu chí chấm điểm (Thang điểm 10)
              </div>
              <input
                type="text"
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                placeholder="Ví dụ: Tính chính xác (4đ), Lập luận sâu sắc (3đ), Cấu trúc rõ ràng (3đ)"
                className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-pink-400"
              />
            </div>
          </div>
        )}

        {/* DẠNG 6: PHÂN LOẠI VÀO CỘT (categorize) */}
        {questionType === 'categorize' && (
          <div className="bg-[#240520] border-2 border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-6 mb-6 text-white space-y-5 shadow-2xl">
            {/* Header thanh công cụ phân loại */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-xs font-bold text-amber-300 uppercase tracking-wider block">
                  Thiết lập các nhóm và mục phân loại
                </span>
              </div>
              <div className="flex items-center gap-2">
                {categories.length < 5 && (
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors border border-white/15"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm cột nhóm</span>
                  </button>
                )}
              </div>
            </div>

            {/* Các cột nhóm phân loại (đồng bộ hoàn toàn giao diện học sinh) */}
            <div className={`grid grid-cols-1 ${categories.length === 2 ? 'sm:grid-cols-2' : categories.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 md:grid-cols-4'} gap-3 sm:gap-4`}>
              {categories.map((cat, cIdx) => {
                const assignedItems = categoryItems.filter(it => it.categoryId === cat.id);
                const colStyle = CATEGORY_STYLES[cIdx % CATEGORY_STYLES.length];

                return (
                  <div
                    key={cat.id || cIdx}
                    className="bg-[#240520] border-2 border-white/15 rounded-2xl sm:rounded-3xl flex flex-col overflow-hidden shadow-xl min-h-[220px]"
                  >
                    {/* Header cột có màu giống học sinh: Col 1 Xanh dương, Col 2 Xanh màu lá */}
                    <div className={`px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-black text-white shadow-md flex items-center justify-between gap-2 ${colStyle.header}`}>
                      <RichTextEditable
                        singleLine
                        value={cat.name}
                        onChange={(val) => {
                          const updated = [...categories];
                          updated[cIdx] = { ...updated[cIdx], name: val };
                          setCategories(updated);
                        }}
                        onActiveFocus={handleEditableFocus}
                        onSelectionStateChange={refreshToolbarState}
                        onEditFormulaNode={handleEditFormulaNode}
                        placeholder={`Tên cột ${cIdx + 1}...`}
                        className="bg-black/25 hover:bg-black/35 focus:bg-black/45 text-white font-black text-xs sm:text-sm px-2.5 py-1 rounded-lg border border-white/20 outline-none flex-1 min-w-0"
                      />
                      <span className="text-[10px] sm:text-xs bg-black/30 px-2 py-0.5 rounded-full font-bold shrink-0">
                        {assignedItems.length}
                      </span>
                      {categories.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategory(cat.id)}
                          className="text-white/60 hover:text-white p-0.5 rounded hover:bg-black/20"
                          title="Xóa cột này"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Danh sách các mục thuộc nhóm này */}
                    <div className="flex-1 p-2.5 sm:p-3 overflow-y-auto space-y-2 flex flex-col">
                      <div className="text-[11px] font-semibold text-slate-300">
                        Các mục thuộc nhóm này ({assignedItems.length}):
                      </div>

                      <div className="flex-1 space-y-2">
                        {assignedItems.length === 0 ? (
                          <div className="h-20 border border-dashed border-white/10 rounded-xl flex items-center justify-center p-2 text-center text-xs text-white/30">
                            Chưa có mục nào trong cột này
                          </div>
                        ) : (
                          assignedItems.map(item => (
                            <div
                              key={item.id}
                              className="p-2 sm:p-2.5 bg-white text-slate-900 rounded-xl shadow-md flex items-center justify-between text-xs sm:text-sm font-bold border border-slate-200 group hover:border-[#149184] transition-all"
                            >
                              <RichTextEditable
                                singleLine
                                variant="light"
                                value={item.text}
                                placeholder="Nhập nội dung mục..."
                                onChange={(val) => handleUpdateCategoryItem(item.id, val)}
                                onActiveFocus={handleEditableFocus}
                                onSelectionStateChange={refreshToolbarState}
                                onEditFormulaNode={handleEditFormulaNode}
                                className="flex-1 min-w-0 outline-none font-bold text-slate-900 bg-transparent pr-2 text-xs sm:text-sm"
                                autoFocus={item.text === ''}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveCategoryItem(item.id)}
                                className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0 transition-colors"
                                title="Xóa mục này"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddItemToCategory(cat.id)}
                        className="w-full py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-white/10 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm mục vào nhóm này</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* KHUNG ĐÁP ÁN GÂY NHIỄU (DISTRACTORS) */}
            <div className="bg-[#230620] border-2 border-amber-500/30 rounded-2xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 py-2.5 sm:px-5 sm:py-3 bg-amber-500/10 border-b border-amber-500/20 text-xs sm:text-sm font-black text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Đáp án gây nhiễu ({distractorItems.length})</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddDistractorCategorize}
                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors self-start sm:self-auto shrink-0 shadow-sm"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm đáp gây nhiễu</span>
                </button>
              </div>

              <div className="p-3 sm:p-4">
                {distractorItems.length === 0 ? (
                  <div className="text-center py-4 text-slate-400 text-xs flex items-center justify-center">
                    <span>Chưa có đáp án gây nhiễu nào.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {distractorItems.map((dist, dIdx) => (
                      <div
                        key={dist.id || dIdx}
                        className="p-2 sm:p-2.5 bg-amber-50 border-2 border-amber-300 rounded-xl shadow-md flex items-center justify-between gap-2 text-slate-900 group hover:border-amber-400 transition-all"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          <RichTextEditable
                            singleLine
                            variant="amber"
                            value={dist.text}
                            placeholder="Nhập đáp án gây nhiễu..."
                            onChange={(val) => handleUpdateDistractorCategorize(dist.id, val)}
                            onActiveFocus={handleEditableFocus}
                            onSelectionStateChange={refreshToolbarState}
                            onEditFormulaNode={handleEditFormulaNode}
                            className="flex-1 min-w-0 outline-none font-bold text-slate-900 bg-transparent text-xs sm:text-sm"
                            autoFocus={dist.text === ''}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDistractorCategorize(dist.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0 transition-colors"
                          title="Xóa mục gây nhiễu này"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* DẠNG 7: KÉO THẢ KHỚP CÂU / GHÉP NỐI (drag_drop) */}
        {questionType === 'drag_drop' && (
          <div className="bg-[#240520] border-2 border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-6 mb-6 text-white space-y-5 shadow-2xl">
            {/* Header thanh công cụ */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-xs font-bold text-rose-300 uppercase tracking-wider block">
                  Thiết lập câu ghép nối & từ khóa kéo thả
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddSentence}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-md self-start sm:self-auto shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm câu mới</span>
              </button>
            </div>

            {/* Danh sách các câu mô phỏng bài làm học sinh */}
            <div className="space-y-4">
              {sentences.map((sent, sIdx) => (
                <div key={sent.id || sIdx} className="bg-black/30 border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                    <span className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-rose-600 text-white text-[11px] flex items-center justify-center font-bold">
                        {sIdx + 1}
                      </span>
                      <span>Câu ghép {sIdx + 1}</span>
                    </span>
                    {sentences.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSentence(sIdx)}
                        className="text-white/40 hover:text-rose-400 cursor-pointer text-xs flex items-center gap-1 transition-colors"
                        title="Xóa câu này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>

                  {/* Dòng câu văn chứa ô trống kéo thả giống bài làm học sinh */}
                  <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-black/40 border border-white/10 flex flex-col md:flex-row items-center gap-2.5 sm:gap-3 text-xs sm:text-base leading-relaxed">
                    {/* Vế trước */}
                    <div className="flex-1 w-full flex flex-col">
                      <span className="text-[10px] text-white/50 mb-1 font-semibold uppercase">Vế trước ô trống:</span>
                      <RichTextEditable
                        singleLine
                        value={sent.prefix}
                        onChange={(val) => handleSentenceChange(sIdx, 'prefix', val)}
                        onActiveFocus={handleEditableFocus}
                        onSelectionStateChange={refreshToolbarState}
                        onEditFormulaNode={handleEditFormulaNode}
                        placeholder="Ví dụ: Lãnh đạo cách mạng là..."
                        className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/20 border border-white/20 focus:border-rose-400 rounded-xl px-3 py-2 text-white font-medium outline-none text-xs sm:text-sm transition-all"
                      />
                    </div>

                    {/* Ô khuyết kéo thả (mô phỏng ô trống của học sinh với đáp án đúng dạng thẻ trắng co giãn tự động) */}
                    <div className="w-full md:flex-1 md:min-w-[260px] flex flex-col">
                      <span className="text-[10px] text-rose-300 font-bold mb-1 uppercase flex items-center gap-1">
                        ★ Ô trống (Từ khóa đúng):
                      </span>
                      <div className="min-w-[200px] h-auto p-1.5 rounded-xl border-2 border-dashed border-rose-400/80 bg-rose-950/30 flex items-center shadow-inner">
                        <div className="w-full p-2 bg-white text-slate-900 rounded-lg shadow-md flex items-start gap-2 border border-slate-200">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-1" />
                          <RichTextEditable
                            variant="light"
                            value={sent.correctWord}
                            onChange={(val) => handleSentenceChange(sIdx, 'correctWord', val)}
                            onActiveFocus={handleEditableFocus}
                            onSelectionStateChange={refreshToolbarState}
                            onEditFormulaNode={handleEditFormulaNode}
                            placeholder="Nhập từ khóa đúng..."
                            className="flex-1 min-w-0 outline-none font-bold text-slate-900 bg-transparent text-xs sm:text-sm pr-1 leading-snug"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Vế sau (nếu có) */}
                    <div className="w-full md:w-48 flex flex-col">
                      <span className="text-[10px] text-white/50 mb-1 font-semibold uppercase">Vế sau (nếu có):</span>
                      <RichTextEditable
                        singleLine
                        value={sent.suffix || ''}
                        onChange={(val) => handleSentenceChange(sIdx, 'suffix', val)}
                        onActiveFocus={handleEditableFocus}
                        onSelectionStateChange={refreshToolbarState}
                        onEditFormulaNode={handleEditFormulaNode}
                        placeholder="Ví dụ: ...trong giai đoạn này."
                        className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/20 border border-white/20 focus:border-rose-400 rounded-xl px-3 py-2 text-white font-medium outline-none text-xs sm:text-sm transition-all"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* KHUNG TỪ GÂY NHIỄU (ĐỒNG BỘ VỚI PHÂN LOẠI VÀO CỘT) */}
            <div className="bg-[#230620] border-2 border-amber-500/30 rounded-2xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 py-2.5 sm:px-5 sm:py-3 bg-amber-500/10 border-b border-amber-500/20 text-xs sm:text-sm font-black text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Từ gây nhiễu ({dragDistractors.length})</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddDragDistractor}
                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors self-start sm:self-auto shrink-0 shadow-sm"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm từ gây nhiễu</span>
                </button>
              </div>

              <div className="p-3 sm:p-4">
                {dragDistractors.length === 0 ? (
                  <div className="text-center py-4 text-slate-400 text-xs flex items-center justify-center">
                    <span>Chưa có từ gây nhiễu nào.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {dragDistractors.map((dist, dIdx) => (
                      <div
                        key={dist.id || dIdx}
                        className="p-2 sm:p-2.5 bg-amber-50 border-2 border-amber-300 rounded-xl shadow-md flex items-center justify-between gap-2 text-slate-900 group hover:border-amber-400 transition-all"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          <RichTextEditable
                            singleLine
                            variant="amber"
                            value={dist.text}
                            placeholder="Nhập từ gây nhiễu..."
                            onChange={(val) => handleUpdateDragDistractor(dist.id, val)}
                            onActiveFocus={handleEditableFocus}
                            onSelectionStateChange={refreshToolbarState}
                            onEditFormulaNode={handleEditFormulaNode}
                            className="flex-1 min-w-0 outline-none font-bold text-slate-900 bg-transparent text-xs sm:text-sm"
                            autoFocus={dist.text === ''}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDragDistractor(dist.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0 transition-colors"
                          title="Xóa từ gây nhiễu này"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. FOOTER CÔNG CỤ: Toggle Nhiều đáp án đúng & Chuyển bố cục */}
        {(questionType === 'single' || questionType === 'multiple') && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-white text-xs pt-3 border-t border-white/10">
            {/* Toggle Nhiều đáp án đúng */}
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <span className="font-semibold">Nhiều đáp án đúng:</span>
              <button
                type="button"
                onClick={handleToggleMultiCorrect}
                className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${isMultiCorrect ? 'bg-emerald-500' : 'bg-white/30'
                  }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${isMultiCorrect ? 'translate-x-5' : 'translate-x-0'
                    }`}
                />
              </button>
            </div>

            {/* Nút đổi bố cục ngang / dọc */}
            <button
              type="button"
              onClick={() => {
                setHasManualLayoutOverride(true);
                setIsVerticalLayout(prev => !prev);
              }}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isVerticalLayout ? <Columns className="w-4 h-4" /> : <Rows className="w-4 h-4" />}
              <span>{isVerticalLayout ? 'Chuyển sang bố cục ngang' : 'Chuyển sang bố cục dọc'}</span>
            </button>
          </div>
        )}

      </div>

      {/* MODAL CHÈN ẢNH CHO CÂU HỎI */}
      {isImageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-purple-600" />
                <span>Chèn hình ảnh cho câu hỏi</span>
              </h3>
              <button
                onClick={() => setIsImageModalOpen(false)}
                className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4">
              {/* Tải tệp từ máy tính */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tải tệp ảnh từ máy tính:</label>
                <label className="border-2 border-dashed border-purple-200 hover:border-purple-400 bg-purple-50/50 hover:bg-purple-50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors">
                  <Upload className="w-6 h-6 text-purple-600 mb-1" />
                  <span className="text-xs font-bold text-purple-800">Bấm để chọn file ảnh hoặc nhấn Ctrl + V để dán</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">JPG, PNG, GIF, WebP hoặc ảnh từ bộ nhớ tạm (Clipboard)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadLocalImage(e)}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Hoặc dán đường dẫn URL */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Hoặc dán đường link ảnh (URL):</label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-xl text-xs">
                    <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="url"
                      defaultValue={imageUrl}
                      id="inputQuestionImgUrl"
                      placeholder="https://example.com/image.jpg"
                      className="w-full bg-transparent outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const val = document.getElementById('inputQuestionImgUrl')?.value;
                      if (val) setImageUrl(val);
                      setIsImageModalOpen(false);
                    }}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Dùng URL
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHÈN ẢNH CHO TỪNG ĐÁP ÁN */}
      {optionImageTargetIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-purple-600" />
                <span>Chèn hình ảnh cho Lựa chọn {options[optionImageTargetIdx]?.id}</span>
              </h3>
              <button
                onClick={() => setOptionImageTargetIdx(null)}
                className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tải tệp ảnh từ máy tính:</label>
                <label className="border-2 border-dashed border-purple-200 hover:border-purple-400 bg-purple-50/50 hover:bg-purple-50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors">
                  <Upload className="w-6 h-6 text-purple-600 mb-1" />
                  <span className="text-xs font-bold text-purple-800">Bấm để chọn file ảnh hoặc nhấn Ctrl + V để dán</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">JPG, PNG, GIF, WebP hoặc ảnh từ bộ nhớ tạm (Clipboard)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadLocalImage(e, optionImageTargetIdx)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Hoặc nhập link URL:</label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    id="inputOptionImgUrl"
                    defaultValue={options[optionImageTargetIdx]?.image}
                    placeholder="https://example.com/photo.png"
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = document.getElementById('inputOptionImgUrl')?.value;
                      if (val) {
                        const updated = [...options];
                        updated[optionImageTargetIdx].image = val;
                        setOptions(updated);
                      }
                      setOptionImageTargetIdx(null);
                    }}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Dùng URL
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHÈN VIDEO CHO CÂU HỎI */}
      {isVideoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Video className="w-4 h-4 text-rose-600" />
                <span>Chèn video minh họa cho câu hỏi</span>
              </h3>
              <button
                onClick={() => setIsVideoModalOpen(false)}
                className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700">Dán đường dẫn video (YouTube / MP4):</label>
              <input
                type="url"
                defaultValue={videoUrl}
                id="inputVideoUrl"
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none"
              />
              <p className="text-[11px] text-slate-400">
                Hỗ trợ liên kết YouTube hoặc tệp video MP4 trực tiếp.
              </p>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsVideoModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const val = document.getElementById('inputVideoUrl')?.value;
                    if (val) setVideoUrl(val);
                    setIsVideoModalOpen(false);
                  }}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Lưu video
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SOẠN CÔNG THỨC TOÁN / HÓA HỌC TRỰC QUAN (KaTeX) */}
      <FormulaModal
        isOpen={isFormulaModalOpen}
        initialLatex={formulaModalInitial}
        isEditing={isEditingFormula}
        onConfirm={handleConfirmFormula}
        onClose={() => {
          setIsFormulaModalOpen(false);
          setIsEditingFormula(false);
          editingMathNodeRef.current = null;
        }}
      />

      {/* Toast thông báo dán ảnh thành công */}
      {pasteToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white border border-white/20 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom-4 duration-200 pointer-events-none">
          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </div>
          <span>{pasteToast}</span>
        </div>
      )}

    </div>
  );
}
