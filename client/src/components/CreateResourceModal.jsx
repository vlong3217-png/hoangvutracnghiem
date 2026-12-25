import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { 
  ArrowLeft, 
  Settings, 
  Sparkles, 
  Upload, 
  FileText, 
  FileSpreadsheet, 
  CheckCircle2, 
  Layers, 
  HelpCircle, 
  Radio, 
  CheckSquare, 
  ToggleLeft, 
  GripHorizontal,
  GripVertical, 
  Edit3, 
  PenTool, 
  X, 
  Loader2, 
  AlertCircle,
  AlertTriangle,
  Check,
  Filter,
  Plus,
  ChevronDown,
  ChevronUp,
  Shuffle,
  RotateCcw,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { parseQuestionsWithGemini } from '../services/geminiService';
import { shouldUseVerticalLayout } from '../utils/questionLayout';
import { stripRichText } from '../utils/richText';
import RichTextContent from './RichTextContent';

import QuestionEditor from './QuestionEditor';

// Hàm chuẩn hóa nội dung câu hỏi để phát hiện trùng lặp chính xác
function normalizeQuestionText(str) {
  if (!str) return '';
  return stripRichText(str)
    .toString()
    .normalize('NFC')
    .toLowerCase()
    .replace(/^(câu|bài|question|q)\s*\d+[\s.:\-\)]*/i, '')
    .replace(/^\d+[\s.:\-\)]+/, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[\s\t\n\r]+/g, ' ')
    .replace(/[.?:\s,;!]+$/, '')
    .trim();
}

const DEFAULT_UNTITLED_EXAM = 'Bài kiểm tra không có tiêu đề';

export default function CreateResourceModal({ onBack, onSaveExam, initialExam }) {
  const navigate = useNavigate();
  const examIdRef = useRef(initialExam?.id || `exam-${Date.now()}`);
  const isSavingRef = useRef(false);
  const selectAllOnMouseUpRef = useRef(false);
  const [isDirty, setIsDirty] = useState(false);
  const [showUnsavedExitModal, setShowUnsavedExitModal] = useState(false);

  const [examTitle, setExamTitle] = useState(initialExam?.title || DEFAULT_UNTITLED_EXAM);
  const [subject, setSubject] = useState(initialExam?.subject || 'Khoa học Xã hội');
  const [level, setLevel] = useState(initialExam?.level || initialExam?.difficulty || 'Đại học');
  const [duration, setDuration] = useState(initialExam?.duration || initialExam?.durationMinutes || 30);
  const [shuffleQuestions, setShuffleQuestions] = useState(initialExam?.shuffleQuestions ?? false);
  const [shuffleAnswers, setShuffleAnswers] = useState(initialExam?.shuffleAnswers ?? false);
  const [retryWrongAnswers, setRetryWrongAnswers] = useState(initialExam?.retryWrongAnswers ?? false);

  // Danh sách câu hỏi đã được tạo / trích xuất
  const [questions, setQuestions] = useState(initialExam?.questions || []);
  const [hoveredType, setHoveredType] = useState(null);
  const [editingQuestion, setEditingQuestion] = useState(null); // Câu hỏi đang mở QuestionEditor chi tiết

  // Với đề thi đã có câu hỏi, mặc định thu gọn các ô loại câu hỏi để tập trung vào danh sách câu hỏi
  const [isTypePanelExpanded, setIsTypePanelExpanded] = useState(
    !(initialExam?.questions && initialExam.questions.length > 0)
  );

  // Quản lý kéo thả sắp xếp lại thứ tự câu hỏi
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [reorderToast, setReorderToast] = useState(null);
  const [isSaving, setIsSaving] = useState(false); // { message: string, visible: boolean }

  // Xử lý khi bắt đầu kéo 1 câu hỏi
  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Đặt dataTransfer để tương thích trình duyệt
    try {
      e.dataTransfer.setData('text/plain', index.toString());
    } catch {}
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const updatedQuestions = [...questions];
    const [movedQuestion] = updatedQuestions.splice(draggedIndex, 1);
    updatedQuestions.splice(targetIndex, 0, movedQuestion);

    const fromNum = draggedIndex + 1;
    const toNum = targetIndex + 1;

    setQuestions(updatedQuestions);
    setIsDirty(true);
    setDraggedIndex(null);
    setDragOverIndex(null);

    // Bật popup thông báo thành công
    setReorderToast({
      message: `Đã chuyển Câu ${fromNum} sang vị trí Câu ${toNum}!`,
      from: fromNum,
      to: toNum
    });

    // Tự động tắt sau 3 giây
    setTimeout(() => {
      setReorderToast(null);
    }, 3200);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Di chuyển câu hỏi 1 nấc (Lên / Xuống) tối ưu trên thiết bị di động
  const handleMoveQuestion = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= questions.length) return;

    const updatedQuestions = [...questions];
    const [movedQuestion] = updatedQuestions.splice(fromIndex, 1);
    updatedQuestions.splice(toIndex, 0, movedQuestion);

    const fromNum = fromIndex + 1;
    const toNum = toIndex + 1;

    setQuestions(updatedQuestions);
    setIsDirty(true);

    // Bật popup thông báo thành công
    setReorderToast({
      message: `Đã chuyển Câu ${fromNum} sang vị trí Câu ${toNum}!`,
      from: fromNum,
      to: toNum
    });

    // Tự động tắt sau 3 giây
    setTimeout(() => {
      setReorderToast(null);
    }, 3200);
  };

    // Modal / Drawer Nhập từ tài liệu & AI
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Trạng thái xử lý file & kiểm tra trùng lặp câu hỏi
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const [importedPreviewList, setImportedPreviewList] = useState(null); // Danh sách câu hỏi AI trích xuất kèm cờ trùng lặp
  const [uploadedFileName, setUploadedFileName] = useState('');

  // Đóng modal import và dọn dẹp state
  const handleCloseImportModal = () => {
    if (isProcessingFile) return;
    setShowImportModal(false);
    setImportedPreviewList(null);
    setImportError('');
    setUploadedFileName('');
  };

  // Mở modal import mới
  const handleOpenImportModal = () => {
    setImportedPreviewList(null);
    setImportError('');
    setUploadedFileName('');
    setShowImportModal(true);
  };


  // Hàm hiển thị chi tiết các đáp án của từng câu hỏi
  const renderQuestionOptionsPreview = (q) => {
    // 1. Trắc nghiệm 1 đáp án hoặc Nhiều đáp án
    if (q.options && Array.isArray(q.options) && q.options.length > 0) {
      return (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 pl-0 sm:pl-9">
          {q.options.map((opt, oIdx) => {
            const isCorrect = Array.isArray(q.correctAnswer)
              ? q.correctAnswer.includes(opt.id) || q.correctAnswer.includes(opt.text)
              : q.correctAnswer === opt.id || q.correctAnswer === opt.text;
            return (
              <div 
                key={opt.id || oIdx}
                className={`p-2.5 rounded-xl border flex items-start gap-2.5 text-xs transition-colors ${
                  isCorrect 
                    ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 font-medium shadow-2xs' 
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}>
                  {isCorrect ? '✓' : String.fromCharCode(65 + oIdx)}
                </span>
                <RichTextContent text={opt.text} variant="light" className="break-words flex-1 leading-relaxed" />
              </div>
            );
          })}
        </div>
      );
    }

    // 2. Dạng Đoạn văn (true_false_multi: gồm Đúng / Sai & Điền vào chỗ trống)
    if (q.parts && Array.isArray(q.parts)) {
      return (
        <div className="mt-3 space-y-2 pl-0 sm:pl-9">
          {q.parts.map((part, pIdx) => {
            const isFill = part.type === 'fill_blank' || (part.correctAnswer !== undefined && part.correctAnswer !== '' && part.type !== 'true_false');
            return (
              <div key={pIdx} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-slate-500 w-5 h-5 rounded-md bg-slate-100 flex items-center justify-center text-[11px]">
                    {part.id || String.fromCharCode(97 + pIdx)}
                  </span>
                  <RichTextContent text={part.text} variant="light" className="text-slate-800" />
                </div>
                {isFill ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Điền: {part.correctAnswer || '(Chưa có)'}
                  </span>
                ) : (
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    part.isCorrect ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-rose-100 text-rose-700 border border-rose-200'
                  }`}>
                    {part.isCorrect ? 'ĐÚNG' : 'SAI'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    // 3. Phân loại vào cột (categorize)
    if (q.categories && q.items) {
      return (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-0 sm:pl-9">
          {q.categories.map((cat, cIdx) => (
            <div key={cIdx} className="p-2.5 bg-white border border-slate-200 rounded-xl text-xs shadow-2xs">
              <div className="font-bold text-slate-800 pb-1.5 mb-2 border-b border-slate-100 flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0">
                  {cIdx + 1}
                </span>
                <RichTextContent text={cat.name} variant="light" />
              </div>
              <div className="space-y-1 text-slate-600">
                {q.items.filter(it => it.categoryId === cat.id).map((it, iIdx) => (
                  <div key={iIdx} className="px-2 py-1 bg-slate-50 rounded-lg border border-slate-100 text-[11px] flex items-center gap-1.5">
                    <span className="text-slate-400">•</span>
                    <RichTextContent text={it.text} variant="light" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 4. Kéo thả ghép nối (drag_drop)
    if (q.sentences) {
      return (
        <div className="mt-3 space-y-2 pl-0 sm:pl-9">
          {q.sentences.map((s, sIdx) => (
            <div key={sIdx} className="p-2.5 bg-white border border-slate-200 rounded-xl text-xs flex flex-wrap items-center gap-2 text-slate-700 shadow-2xs">
              <RichTextContent text={s.prefix} variant="light" />
              <span className="px-2.5 py-0.5 bg-pink-50 text-[#d82a7a] font-bold rounded-lg border border-pink-200">
                <RichTextContent text={s.correctWord} variant="light" />
              </span>
              <RichTextContent text={s.suffix} variant="light" />
            </div>
          ))}
        </div>
      );
    }

    // 5. Điền từ ngắn (short_answer)
    if (q.type === 'short_answer' || q.correctAnswer) {
      return (
        <div className="mt-3 pl-0 sm:pl-9 flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Đáp án chuẩn:</span>
          <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs rounded-lg shadow-2xs">
            {typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer)}
          </span>
        </div>
      );
    }

    // 6. Tự luận (essay)
    if (q.type === 'essay') {
      return (
        <div className="mt-3 pl-0 sm:pl-9 p-3 bg-pink-50/40 border border-pink-100 rounded-xl text-xs text-slate-700 space-y-1">
          {q.sampleAnswer && (
            <div><span className="font-bold text-[#d82a7a]">Dàn ý đáp án:</span> {q.sampleAnswer}</div>
          )}
          {q.criteria && (
            <div className="text-[11px] text-slate-500 italic"><span className="font-semibold text-slate-600">Tiêu chí chấm:</span> {q.criteria}</div>
          )}
        </div>
      );
    }

    return null;
  };

  // 1. Danh sách 7 dạng câu hỏi trong hệ thống
  const QUESTION_TYPES = [
    {
      id: 'single',
      name: 'Chọn 1 đáp án',
      tag: 'Phổ biến nhất',
      color: 'bg-emerald-500',
      icon: Radio,
      desc: 'Câu hỏi trắc nghiệm truyền thống gồm 4 phương án A, B, C, D và chỉ có 1 đáp án chính xác duy nhất.',
      preview: {
        q: 'Thủ đô của Việt Nam là gì?',
        opts: ['A. Hà Nội (Đúng)', 'B. TP. Hồ Chí Minh', 'C. Đà Nẵng', 'D. Hải Phòng']
      }
    },
    {
      id: 'multiple',
      name: 'Chọn nhiều đáp án',
      tag: 'Nâng cao',
      color: 'bg-blue-500',
      icon: CheckSquare,
      desc: 'Cho phép người học chọn 2 hoặc nhiều phương án đúng cùng lúc để đạt điểm trọn vẹn.',
      preview: {
        q: 'Những ngôn ngữ nào chạy được trên trình duyệt?',
        opts: ['☑ JavaScript', '☑ WebAssembly', '☐ C++', '☐ Python']
      }
    },
    {
      id: 'true_false_multi',
      name: 'Đoạn văn',
      tag: 'Đọc hiểu & Phân tích',
      color: 'bg-purple-500',
      icon: ToggleLeft,
      desc: 'Câu hỏi dựa trên một đoạn văn bản. Các ý con bên dưới có thể chọn dạng Đúng/Sai hoặc Điền vào chỗ trống.',
      preview: {
        q: 'Đọc đoạn văn và hoàn thành các ý:',
        opts: ['a) Nhận định 1: ĐÚNG', 'b) Nhận định 2: SAI', 'c) Điền từ: [1930]']
      }
    },
    {
      id: 'categorize',
      name: 'Phân loại cột',
      tag: 'Tương tác trực quan',
      color: 'bg-amber-500',
      icon: Layers,
      desc: 'Người học kéo thả hoặc phân loại các mục dữ liệu vào các nhóm/cột tương ứng.',
      preview: {
        q: 'Phân loại phần mềm:',
        opts: ['Hệ thống: Windows, Linux', 'Ứng dụng: Word, Excel']
      }
    },
    {
      id: 'drag_drop',
      name: 'Ghép nối',
      tag: 'Tương tác trực quan',
      color: 'bg-rose-500',
      icon: GripHorizontal,
      desc: 'Kéo thả các từ khóa hoặc ô định nghĩa vào đúng vị trí khuyết trong câu hoặc bảng.',
      preview: {
        q: 'Hoàn thành câu định nghĩa:',
        opts: ['[RAM] là bộ nhớ truy xuất ngẫu nhiên.', '[ROM] là bộ nhớ chỉ đọc.']
      }
    },
    {
      id: 'short_answer',
      name: 'Trả lời ngắn',
      tag: 'Tư duy',
      color: 'bg-indigo-500',
      icon: Edit3,
      desc: 'Người học tự gõ câu trả lời ngắn vào ô nhập. Hệ thống tự động so khớp từ khóa.',
      preview: {
        q: 'Tên viết tắt của mạng cục bộ là gì?',
        opts: ['Đáp án chuẩn: LAN']
      }
    },
    {
      id: 'essay',
      name: 'Tự luận',
      tag: 'Tích hợp Gemini AI',
      color: 'bg-pink-600',
      icon: PenTool,
      desc: 'Người học trình bày bài viết tự luận. Hệ thống kết nối Gemini AI để chấm điểm, nhận xét ưu/nhược điểm theo barem.',
      preview: {
        q: 'Phân tích ưu nhược điểm của kiến trúc Microservices.',
        opts: ['Gemini AI tự động chấm theo thang điểm 10 & phân tích chuyên sâu.']
      }
    }
  ];

  // NẾU ĐANG BẤM VÀO SỬA 1 CÂU HỎI TRONG DANH SÁCH -> MỞ QUESTIONEDITOR
  if (editingQuestion) {
    return (
      <QuestionEditor
        question={editingQuestion}
        onSave={(updatedQ) => {
          const updated = questions.map(q => q.id === updatedQ.id ? updatedQ : q);
          setQuestions(updated);
          setIsDirty(true);
          setEditingQuestion(null);
        }}
        onCancel={() => setEditingQuestion(null)}
      />
    );
  }

  // Thêm nhanh 1 câu hỏi mẫu theo dạng được chọn
  const handleAddQuestionByType = (typeId) => {
    const qCount = questions.length + 1;
    let newQ = {
      id: `q-${Date.now()}-${qCount}`,
      type: typeId,
      question: `Câu hỏi ${qCount}: Nội dung câu hỏi mới...`,
      explanation: ''
    };

    if (typeId === 'single') {
      newQ.options = [
        { id: 'A', text: 'Đáp án A' },
        { id: 'B', text: 'Đáp án B' },
        { id: 'C', text: 'Đáp án C' },
        { id: 'D', text: 'Đáp án D' }
      ];
      newQ.correctAnswer = 'A';
    } else if (typeId === 'multiple') {
      newQ.options = [
        { id: 'A', text: 'Đáp án A (Đúng)' },
        { id: 'B', text: 'Đáp án B (Đúng)' },
        { id: 'C', text: 'Đáp án C' },
        { id: 'D', text: 'Đáp án D' }
      ];
      newQ.correctAnswer = ['A', 'B'];
    } else if (typeId === 'true_false_multi') {
      newQ.parts = [
        { id: 'A', type: 'true_false', text: 'Mệnh đề phát biểu 1', isCorrect: true },
        { id: 'B', type: 'true_false', text: 'Mệnh đề phát biểu 2', isCorrect: false },
        { id: 'C', type: 'fill_blank', text: 'Điền từ còn thiếu vào vị trí này...', correctAnswer: 'đáp án mẫu' },
        { id: 'D', type: 'true_false', text: 'Mệnh đề phát biểu 4', isCorrect: true }
      ];
    } else if (typeId === 'categorize') {
      newQ.categories = [
        { id: 'cat1', name: 'Nhóm 1' },
        { id: 'cat2', name: 'Nhóm 2' }
      ];
      newQ.items = [
        { id: 'item1', text: 'Mục A', categoryId: 'cat1' },
        { id: 'item2', text: 'Mục B', categoryId: 'cat2' }
      ];
      newQ.distractors = ['Mục gây nhiễu C'];
    } else if (typeId === 'drag_drop') {
      newQ.sentences = [
        { id: 1, prefix: 'Khái niệm 1 là ', correctWord: 'A', suffix: '' },
        { id: 2, prefix: 'Khái niệm 2 là ', correctWord: 'B', suffix: '' }
      ];
      newQ.draggableItems = ['A', 'B'];
    } else if (typeId === 'short_answer') {
      newQ.correctAnswer = 'Đáp án mẫu';
    } else if (typeId === 'essay') {
      newQ.maxScore = 10;
      newQ.sampleAnswer = 'Dàn ý trả lời chi tiết...';
      newQ.criteria = 'Tiêu chí chấm điểm: Tính chính xác (4đ), Lập luận (3đ), Cấu trúc (3đ)';
    }

    setQuestions([...questions, newQ]);
    setIsDirty(true);
    setEditingQuestion(newQ);
  };

  // 2. Xử lý tải và đọc file (Word .docx, Excel .xlsx, PDF/Text)
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input để có thể chọn lại cùng file nếu muốn
    e.target.value = '';

    setIsProcessingFile(true);
    setImportError('');
    setImportStatus(`Đang đọc tệp "${file.name}"...`);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      let extractedText = '';

      if (ext === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        extractedText = result.value;
      } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        extractedText = XLSX.utils.sheet_to_txt(sheet);
      } else if (ext === 'txt') {
        extractedText = await file.text();
      } else if (ext === 'pdf') {
        // Đọc text thô từ PDF
        extractedText = await file.text();
        if (!extractedText || extractedText.length < 50) {
          extractedText = `Tài liệu PDF: ${file.name}`;
        }
      } else {
        throw new Error('Định dạng tệp chưa được hỗ trợ. Vui lòng chọn file Word (.docx), Excel (.xlsx, .csv) hoặc văn bản (.txt).');
      }

      if (!extractedText || extractedText.trim().length === 0) {
        throw new Error('Tệp không có nội dung văn bản để phân tích!');
      }

      setImportStatus('Đang gửi dữ liệu tới Gemini AI để phân tích câu hỏi & đáp án...');
      
      const parsed = await parseQuestionsWithGemini(extractedText);
      
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Kiểm tra và phát hiện câu hỏi trùng lặp
        const seenNormsInFile = new Map(); // normText -> 1-based index in file

        const processed = parsed.map((q, idx) => {
          const qNorm = normalizeQuestionText(q.question);

          // 1. Kiểm tra trùng với câu hỏi đã có trong đề thi hiện tại
          let dupExamIndex = -1;
          let dupExamText = '';
          if (qNorm) {
            const matchIdx = questions.findIndex(existingQ => normalizeQuestionText(existingQ.question) === qNorm);
            if (matchIdx !== -1) {
              dupExamIndex = matchIdx + 1;
              dupExamText = questions[matchIdx].question;
            }
          }

          // 2. Kiểm tra trùng lặp với câu phía trước trong chính file tải lên
          let dupFileIndex = -1;
          let dupFileText = '';
          if (qNorm) {
            if (seenNormsInFile.has(qNorm)) {
              dupFileIndex = seenNormsInFile.get(qNorm);
              dupFileText = parsed[dupFileIndex - 1]?.question || '';
            } else {
              seenNormsInFile.set(qNorm, idx + 1);
            }
          }

          const isDupInExam = dupExamIndex !== -1;
          const isDupInFile = dupFileIndex !== -1;
          const isDuplicate = isDupInExam || isDupInFile;

          return {
            ...q,
            tempId: `preview-${Date.now()}-${idx + 1}`,
            isDuplicate,
            dupType: isDupInExam ? 'exam' : (isDupInFile ? 'file' : null),
            matchedIndex: isDupInExam ? dupExamIndex : dupFileIndex,
            matchedQuestionText: isDupInExam ? dupExamText : dupFileText,
            selected: !isDuplicate // Mặc định: Câu mới -> Chọn, Câu trùng -> Bỏ chọn
          };
        });

        setUploadedFileName(file.name);
        setImportedPreviewList(processed);
        setImportStatus('');
      } else {
        throw new Error('AI không tìm thấy câu hỏi hợp lệ trong tệp.');
      }
    } catch (err) {
      console.error(err);
      setImportError(err.message || 'Lỗi khi xử lý tệp.');
    } finally {
      setIsProcessingFile(false);
    }
  };

  // 3. Xác nhận thêm các câu hỏi đã chọn từ preview vào đề thi
  const handleConfirmImport = () => {
    if (!importedPreviewList) return;
    const selected = importedPreviewList.filter(q => q.selected);
    if (selected.length === 0) {
      alert('Vui lòng chọn ít nhất 1 câu hỏi để thêm vào bài kiểm tra.');
      return;
    }

    const formatted = selected.map((q, idx) => {
      const { tempId, isDuplicate, dupType, matchedIndex, matchedQuestionText, selected: _, ...rest } = q;
      const isChoiceType = !rest.type || rest.type === 'single' || rest.type === 'multiple';
      const autoVertical = isChoiceType ? shouldUseVerticalLayout(rest.options) : false;
      return {
        ...rest,
        ...(isChoiceType ? { isVerticalLayout: autoVertical, layout: autoVertical ? 'vertical' : 'horizontal' } : {}),
        id: `q-imported-${Date.now()}-${idx + 1}`
      };
    });

    const updatedQuestions = [...questions, ...formatted];
    setQuestions(updatedQuestions);
    setIsDirty(true);
    setShowImportModal(false);
    setImportedPreviewList(null);
    setUploadedFileName('');
    setImportStatus('');
  };

  // 3. Hoàn tất và lưu bài kiểm tra (chỉ lưu duy nhất khi bấm nút Lưu)
  const handlePublish = async () => {
    if (isSavingRef.current) return;
    const finalTitle = examTitle.trim() || DEFAULT_UNTITLED_EXAM;
    if (!finalTitle) {
      alert('Vui lòng nhập tên bài kiểm tra!');
      return;
    }
    if (questions.length === 0) {
      alert('Bài kiểm tra cần có ít nhất 1 câu hỏi! Vui lòng chọn 1 dạng câu hỏi hoặc nhập từ tài liệu.');
      return;
    }

    const savedExam = {
      ...initialExam,
      id: examIdRef.current,
      title: finalTitle,
      subject: subject || 'Khoa học Xã hội',
      level: level || 'Đại học',
      difficulty: level || 'Đại học',
      duration: Number(duration) || 30,
      durationMinutes: Number(duration) || 30,
      shuffleQuestions: Boolean(shuffleQuestions),
      shuffleAnswers: Boolean(shuffleAnswers),
      retryWrongAnswers: Boolean(retryWrongAnswers),
      totalQuestions: questions.length,
      statusBadge: `${questions.length} câu`,
      createdAt: initialExam?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdAtText: 'Vừa xong',
      author: initialExam?.author || 'Tôi',
      questions
    };

    try {
      isSavingRef.current = true;
      setIsSaving(true);
      if (onSaveExam) {
        await onSaveExam(savedExam);
        setIsDirty(false);
      } else if (onBack) {
        onBack();
      }
    } catch (err) {
      alert('Lỗi lưu bài kiểm tra: ' + (err.message || 'Không thể lưu dữ liệu'));
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const performExitWithoutSave = () => {
    setShowUnsavedExitModal(false);
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  // Nút quay lại: Cảnh báo nếu có thay đổi chưa lưu, thoát ngay nếu chưa sửa gì
  const handleBackWithoutSave = () => {
    if (isSaving) return;
    if (isDirty) {
      setShowUnsavedExitModal(true);
      return;
    }
    performExitWithoutSave();
  };

  return (
    <div className="min-h-screen bg-[#fafafc] flex flex-col font-sans text-slate-800">
      {/* 1. TOPBAR CHUẨN THEO ẢNH NGƯỜI DÙNG CUNG CẤP */}
      <header className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2.5 flex items-center justify-between sticky top-0 z-30 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Nút quay lại bo tròn viền xám mỏng - KHÔNG LƯU THAY ĐỔI */}
          <button 
            type="button"
            onClick={handleBackWithoutSave}
            className="w-8 h-8 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors shadow-2xs shrink-0 cursor-pointer"
            title="Quay lại"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Ô nhập tiêu đề bài kiểm tra */}
          <div className="relative min-w-0">
            <input 
              type="text"
              value={examTitle}
              onChange={(e) => {
                setExamTitle(e.target.value);
                setIsDirty(true);
              }}
              onFocus={(e) => {
                if (e.target.value.trim() === DEFAULT_UNTITLED_EXAM) {
                  e.target.select();
                  selectAllOnMouseUpRef.current = true;
                }
              }}
              onMouseUp={(e) => {
                if (selectAllOnMouseUpRef.current) {
                  e.preventDefault();
                  selectAllOnMouseUpRef.current = false;
                }
              }}
              onBlur={() => {
                selectAllOnMouseUpRef.current = false;
                if (!examTitle.trim()) {
                  setExamTitle(DEFAULT_UNTITLED_EXAM);
                }
              }}
              placeholder={DEFAULT_UNTITLED_EXAM}
              className="px-2.5 sm:px-3.5 py-1.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-[#d82a7a] rounded-lg text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none transition-colors w-32 xs:w-48 sm:w-80 shadow-2xs truncate"
            />
          </div>
        </div>

        {/* Nút Cài đặt & Nút Lưu màu hồng cánh sen */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button 
            onClick={() => setShowSettingsModal(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-2xs"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cài đặt</span>
          </button>

          <button 
            onClick={handlePublish}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 bg-[#d82a7a] hover:bg-[#c2226b] disabled:opacity-75 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <FileText className="w-3.5 h-3.5" />
                <span>Lưu</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* 2. KHUNG NỘI DUNG CHÍNH (CANVAS TRẮNG Ở GIỮA) */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-8 flex flex-col space-y-4 sm:space-y-5">
        {/* NÚT "NHẬP TỪ TÀI LIỆU (AI PHÂN TÍCH)" ĐỒNG BỘ NỀN TRẮNG VIỀN XÁM NHẸ */}
        <div className="p-3 sm:p-4 bg-white border border-slate-200 rounded-2xl flex items-center justify-between gap-3 sm:gap-4 shadow-2xs">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 border border-slate-200 text-[#d82a7a] flex items-center justify-center shadow-2xs shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#d82a7a]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="truncate">Nhập câu hỏi từ tệp (Word, Excel, PDF)</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-50 text-[#d82a7a] border border-pink-100 shrink-0">
                  AI Hỗ trợ
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
                Tự động nhận diện câu hỏi, lựa chọn và đáp án đúng từ file tài liệu của bạn.
              </p>
            </div>
          </div>

          <button
            onClick={handleOpenImportModal}
            className="px-3 sm:px-4 py-2 bg-[#d82a7a] hover:bg-[#c2226b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all shrink-0 hover:scale-[1.02] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-white" />
            <span className="hidden xs:inline">Tải tệp & Phân tích</span>
            <span className="xs:hidden">Tải tệp</span>
          </button>
        </div>

        {/* KHUNG THÊM DẠNG CÂU HỎI KHÁC (ĐƯỢC ĐƯA LÊN TRÊN CÙNG VỚI NHẬP TỆP) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                Thêm dạng câu hỏi khác
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                (Bấm trực tiếp vào dạng câu hỏi để thêm ngay vào bài kiểm tra)
              </span>
            </div>

            <button
              onClick={() => setIsTypePanelExpanded(!isTypePanelExpanded)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <span>{isTypePanelExpanded ? 'Thu gọn' : 'Xem dạng đầy đủ'}</span>
              {isTypePanelExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* DẠNG GỌN (PILLS NẰM NGANG KHI THU GỌN) */}
          {!isTypePanelExpanded ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {QUESTION_TYPES.map((type) => {
                const Icon = type.icon;
                return (
                  <button
                    key={type.id}
                    onClick={() => handleAddQuestionByType(type.id)}
                    className="px-3 py-2 bg-slate-50 hover:bg-pink-50/30 border border-slate-200 hover:border-[#d82a7a] rounded-xl flex items-center gap-2 shrink-0 transition-all cursor-pointer group shadow-2xs hover:shadow-xs"
                    title={type.desc}
                  >
                    <div className={`w-5 h-5 rounded-md ${type.color} text-white flex items-center justify-center shrink-0`}>
                      <Icon className="w-3 h-3" />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 group-hover:text-[#d82a7a] transition-colors whitespace-nowrap">
                      + {type.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            /* DẠNG LƯỚI CHI TIẾT - CHỈ HIỂN THỊ ICON VÀ TÊN DẠNG CÂU HỎI */
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                {QUESTION_TYPES.map((type) => {
                  const Icon = type.icon;
                  return (
                    <div 
                      key={type.id}
                      onClick={() => handleAddQuestionByType(type.id)}
                      className="p-3 sm:p-3.5 border border-slate-200 hover:border-[#d82a7a] rounded-xl bg-white hover:bg-pink-50/20 transition-all cursor-pointer flex flex-col justify-between group shadow-2xs hover:shadow-xs min-h-[92px]"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg ${type.color} text-white flex items-center justify-center shadow-xs shrink-0`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#d82a7a] transition-colors leading-snug">
                          {type.name}
                        </h4>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] font-bold text-[#d82a7a]">
                        <span>+ Thêm dạng này</span>
                        <Plus className="w-3 h-3" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* CONTAINER CHÍNH: HIỂN THỊ ĐẦY ĐỦ CÂU HỎI VÀ TẤT CẢ CÁC ĐÁP ÁN (KHÔNG THU GỌN) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs flex-1 flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-tight">
                {questions.length} câu hỏi
              </h3>
            </div>
          </div>

          {questions.length === 0 ? (
            <div className="py-12 border-2 border-dashed border-slate-200 rounded-xl text-center flex flex-col items-center justify-center bg-slate-50/50">
              <div className="w-12 h-12 rounded-full bg-pink-100 text-[#d82a7a] flex items-center justify-center mb-2">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-slate-700">Bài kiểm tra chưa có câu hỏi nào</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Chọn một dạng câu hỏi bên trên hoặc tải tệp tài liệu để AI tự động trích xuất</p>
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, idx) => {
                const isDragging = draggedIndex === idx;
                const isOver = dragOverIndex === idx && draggedIndex !== idx;

                return (
                <div 
                  key={q.id || idx}
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={handleDragEnd}
                  className={`p-4 rounded-2xl transition-all shadow-2xs group relative border ${
                    isDragging 
                      ? 'opacity-40 scale-[0.98] border-dashed border-[#d82a7a] bg-pink-50/50' 
                      : isOver
                        ? 'border-2 border-[#d82a7a] bg-pink-50/30 shadow-md transform translate-y-1'
                        : 'bg-slate-50/60 hover:bg-pink-50/10 border-slate-200 hover:border-[#d82a7a]/60 hover:shadow-xs'
                  } cursor-grab active:cursor-grabbing`}
                  title="Nhấn giữ và kéo để đổi thứ tự câu hỏi"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div 
                      onClick={() => setEditingQuestion(q)}
                      className="flex items-start gap-3 min-w-0 pr-4 flex-1 cursor-pointer"
                    >
                      {/* Nút cầm nắm kéo thả trực quan (Desktop) */}
                      <div 
                        className="hidden sm:block text-slate-400 group-hover:text-[#d82a7a] mt-1 shrink-0 cursor-grab active:cursor-grabbing p-0.5 hover:bg-slate-200 rounded"
                        title="Kéo thả để sắp xếp"
                      >
                        <GripVertical className="w-4 h-4" />
                      </div>

                      {/* Nút bấm Di chuyển Lên / Xuống 1 chạm tiện lợi trên điện thoại */}
                      <div className="flex sm:hidden flex-col gap-0.5 shrink-0 mt-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveQuestion(idx, idx - 1);
                          }}
                          className="p-1 rounded bg-slate-200/80 disabled:opacity-20 text-slate-700 hover:bg-[#d82a7a] hover:text-white transition-colors"
                          title="Chuyển lên"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === questions.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveQuestion(idx, idx + 1);
                          }}
                          className="p-1 rounded bg-slate-200/80 disabled:opacity-20 text-slate-700 hover:bg-[#d82a7a] hover:text-white transition-colors"
                          title="Chuyển xuống"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="w-6 h-6 rounded-lg bg-slate-200 group-hover:bg-[#d82a7a] group-hover:text-white text-slate-700 font-bold flex items-center justify-center text-xs shrink-0 transition-colors mt-0.5 shadow-2xs">
                        {idx + 1}
                      </span>
                      {q.image && (
                        <div className="w-12 h-10 sm:w-16 sm:h-12 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-900 flex items-center justify-center">
                          <img src={q.image} alt="Thumbnail" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <RichTextContent
                            text={q.question}
                            variant="light"
                            className="font-bold text-slate-900 group-hover:text-[#d82a7a] text-xs sm:text-sm leading-snug transition-colors"
                          />
                          {q.video && (
                            <span className="text-[10px] text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-semibold flex items-center gap-1">
                              ▶ Video
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full shrink-0 font-medium">
                            {q.type === 'multiple' ? 'Chọn nhiều đáp án' : q.type === 'true_false_multi' || q.type === 'true_false' ? 'Đoạn văn' : q.type === 'essay' ? 'Tự luận' : q.type === 'categorize' ? 'Phân loại cột' : q.type === 'drag_drop' ? 'Ghép nối' : q.type === 'short_answer' || q.type === 'fill_blank' ? 'Trả lời ngắn' : 'Chọn 1 đáp án'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button 
                        onClick={() => setEditingQuestion(q)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#d82a7a] bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer shadow-2xs"
                        title="Chỉnh sửa câu này"
                      >
                        Sửa
                      </button>
                      <button 
                        onClick={() => {
                          setQuestions(questions.filter((_, i) => i !== idx));
                          setIsDirty(true);
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1.5 transition-colors cursor-pointer"
                        title="Xóa câu này"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* HIỂN THỊ ĐẦY ĐỦ CÁC ĐÁP ÁN CỦA CÂU HỎI */}
                  {renderQuestionOptionsPreview(q)}
                </div>
              );
              })}
            </div>
          )}
        </div>
      </main>

      {/* MODAL NHẬP TỪ TÀI LIỆU (AI PHÂN TÍCH & CẢNH BÁO TRÙNG LẶP) */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className={`bg-white rounded-2xl border border-slate-200 w-full ${
            importedPreviewList ? 'max-w-3xl max-h-[90vh]' : 'max-w-xl'
          } flex flex-col shadow-2xl animate-in fade-in zoom-in-95 overflow-hidden transition-all duration-200`}>
            {/* Header Modal */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-pink-100 text-[#d82a7a] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {importedPreviewList ? 'Kiểm tra & Cảnh báo câu hỏi trùng lặp' : 'Nhập câu hỏi từ tài liệu với AI'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {importedPreviewList 
                      ? `Tệp: "${uploadedFileName}" • Tổng số ${importedPreviewList.length} câu hỏi`
                      : 'Hỗ trợ tệp Word (.docx), Excel (.xlsx, .csv), PDF & Text'
                    }
                  </p>
                </div>
              </div>
              <button 
                onClick={handleCloseImportModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body: Nếu chưa upload xong file thì hiển thị Dropzone */}
            {!importedPreviewList ? (
              <div className="p-6 space-y-5">
                <label className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                  isProcessingFile ? 'border-pink-300 bg-pink-50/30 cursor-wait' : 'border-slate-300 hover:border-[#d82a7a] hover:bg-slate-50'
                }`}>
                  <input 
                    type="file" 
                    accept=".docx,.xlsx,.xls,.csv,.txt,.pdf"
                    disabled={isProcessingFile}
                    onChange={handleFileUpload}
                    className="hidden" 
                  />

                  {isProcessingFile ? (
                    <div className="flex flex-col items-center">
                      <Loader2 className="w-10 h-10 text-[#d82a7a] animate-spin mb-3" />
                      <p className="text-xs font-bold text-slate-800">{importStatus}</p>
                    </div>
                  ) : (
                    <>
                      <div className="w-14 h-14 rounded-full bg-pink-50 text-[#d82a7a] flex items-center justify-center mb-3">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        Bấm để chọn tệp hoặc kéo thả tệp vào đây
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Word (.docx), Excel (.xlsx), PDF hoặc tệp văn bản (.txt)
                      </p>
                    </>
                  )}
                </label>

                {importError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <p>{importError}</p>
                  </div>
                )}
              </div>
            ) : (
              /* Body: Màn hình kiểm tra & cảnh báo câu hỏi trùng lặp ngay trong popup */
              <div className="p-5 overflow-hidden flex flex-col flex-1 min-h-0 space-y-4">
                {(() => {
                  const dupCount = importedPreviewList.filter(q => q.isDuplicate).length;
                  const newCount = importedPreviewList.length - dupCount;
                  const selectedCount = importedPreviewList.filter(q => q.selected).length;
                  const examDupCount = importedPreviewList.filter(q => q.dupType === 'exam').length;
                  const fileDupCount = importedPreviewList.filter(q => q.dupType === 'file').length;

                  return (
                    <>
                      {/* Banner cảnh báo */}
                      {dupCount > 0 ? (
                        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-xs text-amber-900 shadow-2xs">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-amber-950 text-xs sm:text-sm">
                                Cảnh báo: Phát hiện {dupCount} câu hỏi bị trùng lặp!
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-900 border border-amber-300">
                                {examDupCount > 0 && `${examDupCount} trùng trong bài kiểm tra`}
                                {examDupCount > 0 && fileDupCount > 0 && ' • '}
                                {fileDupCount > 0 && `${fileDupCount} lặp trong file`}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                {newCount} câu mới
                              </span>
                            </div>
                            <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                              Hệ thống đã <strong>tự động bỏ chọn</strong> các câu hỏi trùng lặp để tránh trùng lặp nội dung. Bạn có thể kiểm tra danh sách bên dưới, bỏ bớt hoặc chọn lại trước khi bấm thêm vào bài kiểm tra.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-xs text-emerald-900 shadow-2xs">
                          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <span className="font-bold text-emerald-950 text-xs sm:text-sm">
                              Tất cả {importedPreviewList.length} câu hỏi đều mới và hợp lệ!
                            </span>
                            <p className="text-[11px] text-emerald-700 mt-0.5">
                              Không phát hiện câu hỏi nào trùng lặp với các câu đã có trong bài kiểm tra.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Thanh công cụ chọn lọc */}
                      <div className="flex items-center justify-between text-xs flex-wrap gap-2 pb-1 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700">Đã chọn để thêm:</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-pink-50 text-[#d82a7a] font-extrabold border border-pink-200 text-xs">
                            {selectedCount} / {importedPreviewList.length} câu
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {dupCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setImportedPreviewList(prev => prev.map(q => ({ ...q, selected: !q.isDuplicate })));
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                              title="Chỉ chọn những câu hỏi mới hợp lệ"
                            >
                              <Filter className="w-3 h-3" />
                              Chỉ chọn câu mới ({newCount})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setImportedPreviewList(prev => prev.map(q => ({ ...q, selected: true })));
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            Chọn tất cả ({importedPreviewList.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setImportedPreviewList(prev => prev.map(q => ({ ...q, selected: false })));
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            Bỏ chọn
                          </button>
                        </div>
                      </div>

                      {/* Danh sách cuộn câu hỏi */}
                      <div className="overflow-y-auto max-h-[50vh] pr-1 space-y-3">
                        {importedPreviewList.map((q, idx) => {
                          const toggleSelect = () => {
                            setImportedPreviewList(prev => prev.map((item, i) => i === idx ? { ...item, selected: !item.selected } : item));
                          };

                          return (
                            <div 
                              key={q.tempId || idx}
                              className={`p-3.5 rounded-xl border transition-all ${
                                q.isDuplicate
                                  ? q.selected
                                    ? 'border-amber-300 bg-amber-50/30'
                                    : 'border-amber-200/80 bg-slate-50/50 opacity-80'
                                  : q.selected
                                    ? 'border-slate-200 bg-white shadow-2xs'
                                    : 'border-slate-200 bg-slate-50/40 opacity-70'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                {/* Checkbox chọn */}
                                <div className="pt-0.5 shrink-0">
                                  <input 
                                    type="checkbox"
                                    checked={Boolean(q.selected)}
                                    onChange={toggleSelect}
                                    className="w-4 h-4 text-[#d82a7a] rounded accent-[#d82a7a] cursor-pointer"
                                  />
                                </div>

                                {/* STT trong file */}
                                <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0 mt-0.5 border border-slate-200">
                                  {idx + 1}
                                </span>

                                <div className="flex-1 min-w-0">
                                  {/* Badges */}
                                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                    {q.isDuplicate ? (
                                      q.dupType === 'exam' ? (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300">
                                          <AlertTriangle className="w-3 h-3" />
                                          Trùng với Câu {q.matchedIndex} trong bài kiểm tra
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                                          <AlertTriangle className="w-3 h-3" />
                                          Lặp với Câu {q.matchedIndex} trong file
                                        </span>
                                      )
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-300">
                                        <Check className="w-3 h-3" />
                                        Câu mới hợp lệ
                                      </span>
                                    )}

                                    <span className="text-[10px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full font-medium">
                                      {q.type === 'multiple' ? 'Chọn nhiều đáp án' : q.type === 'true_false_multi' || q.type === 'true_false' ? 'Đoạn văn' : q.type === 'essay' ? 'Tự luận' : q.type === 'categorize' ? 'Phân loại cột' : q.type === 'drag_drop' ? 'Ghép nối' : q.type === 'short_answer' || q.type === 'fill_blank' ? 'Trả lời ngắn' : 'Chọn 1 đáp án'}
                                    </span>
                                  </div>

                                  {/* Tiêu đề / Nội dung câu hỏi */}
                                  <RichTextContent
                                    as="p"
                                    text={q.question}
                                    variant="light"
                                    className="font-bold text-xs sm:text-sm text-slate-800 leading-snug"
                                  />

                                  {/* Đối chiếu câu trùng */}
                                  {q.isDuplicate && q.matchedQuestionText && (
                                    <div className="mt-2 p-2 bg-rose-50/70 border border-rose-200 rounded-lg text-[11px] text-rose-800 flex items-start gap-1.5">
                                      <span className="font-semibold shrink-0">
                                        {q.dupType === 'exam' ? `Câu ${q.matchedIndex} trong bài kiểm tra:` : `Câu ${q.matchedIndex} trong file:`}
                                      </span>
                                      <span className="italic line-clamp-2">"{stripRichText(q.matchedQuestionText)}"</span>
                                    </div>
                                  )}

                                  {/* Hiển thị chi tiết đáp án */}
                                  {renderQuestionOptionsPreview(q)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Footer Modal khi có danh sách xem trước */}
            {importedPreviewList && (
              <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setImportedPreviewList(null);
                    setImportError('');
                    setUploadedFileName('');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Chọn tệp khác
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCloseImportModal}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={importedPreviewList.filter(q => q.selected).length === 0}
                    onClick={handleConfirmImport}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#d82a7a] hover:bg-[#c0246b] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Thêm {importedPreviewList.filter(q => q.selected).length} câu hỏi vào bài kiểm tra
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL CÀI ĐẶT THÔNG SỐ ĐỀ THI */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#d82a7a]" />
                Cài đặt bài kiểm tra
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chủ đề môn học</label>
                <input 
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cấp độ</label>
                <input 
                  type="text"
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Thời gian làm bài (Phút)</label>
                <input 
                  type="number"
                  min="1"
                  max="180"
                  value={duration}
                  onChange={(e) => {
                    setDuration(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              {/* TÙY CHỌN ĐẢO CÂU HỎI VÀ ĐẢO ĐÁP ÁN */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Tùy chọn bài kiểm tra
                </div>

                {/* 1. Đảo câu hỏi */}
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors">
                  <div className="pr-2">
                    <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 text-[#d82a7a]" />
                      <span>Đảo câu hỏi</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Xáo trộn ngẫu nhiên thứ tự các câu hỏi mỗi khi người học làm bài
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShuffleQuestions(prev => !prev);
                      setIsDirty(true);
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      shuffleQuestions ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        shuffleQuestions ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 2. Đảo đáp án */}
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors">
                  <div className="pr-2">
                    <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 text-purple-600" />
                      <span>Đảo đáp án</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Xáo trộn ngẫu nhiên thứ tự các phương án và các ý trong mọi dạng câu hỏi
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShuffleAnswers(prev => !prev);
                      setIsDirty(true);
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      shuffleAnswers ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        shuffleAnswers ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 3. Làm lại câu sai */}
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors">
                  <div className="pr-2">
                    <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Làm lại câu sai</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Người học làm hết lượt đầu sẽ tự động làm lại tối đa 1 lần các câu trả lời sai
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRetryWrongAnswers(prev => !prev);
                      setIsDirty(true);
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      retryWrongAnswers ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        retryWrongAnswers ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="w-full py-2.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP THÔNG BÁO HOÀN TẤT THAY ĐỔI THỨ TỰ CÂU HỎI */}
      {reorderToast && (
        <div className="fixed bottom-6 right-6 sm:right-16 z-50 flex items-center gap-3 px-4 py-3 bg-white text-slate-800 text-xs font-semibold rounded-2xl shadow-2xl border border-slate-200/90 animate-in slide-in-from-bottom-5 duration-200">
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200 shadow-xs">
            <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-slate-900 text-xs">{reorderToast.message}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Nhấn nút Lưu để cập nhật thứ tự mới.</p>
          </div>
          <button 
            onClick={() => setReorderToast(null)} 
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MODAL XÁC NHẬN THOÁT KHI CÓ THAY ĐỔI CHƯA LƯU */}
      {showUnsavedExitModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Thoát mà không lưu?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Bạn có thay đổi chưa được lưu. Nếu thoát ngay bây giờ, các câu hỏi và chỉnh sửa vừa thực hiện sẽ bị hủy bỏ.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowUnsavedExitModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Ở lại tiếp tục
              </button>
              <button
                type="button"
                onClick={performExitWithoutSave}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                Thoát không lưu
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

