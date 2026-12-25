import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Play, 
  Edit3,
  GripVertical,
  Copy, 
  CheckCircle2, 
  Radio, 
  HelpCircle, 
  ArrowLeft, 
  ChevronRight, 
  FolderOpen, 
  Plus, 
  Trash2,
  Check,
  X,
  Settings,
  Shuffle,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Loader2,
  Users
} from 'lucide-react';
import QuestionEditor from './QuestionEditor';
import CreateResourceModal from './CreateResourceModal';
import RichTextContent from './RichTextContent';
import QuizizzLogo from './QuizizzLogo';
import { fetchExamById, fetchClasses, updateExamApi } from '../services/api';

// Helper chuyển đổi tên dạng câu hỏi đồng nhất 100% với hệ thống
const getQuestionTypeName = (type) => {
  switch (type) {
    case 'multiple':
      return 'Chọn nhiều đáp án';
    case 'true_false':
    case 'true_false_multi':
      return 'Đoạn văn';
    case 'categorize':
      return 'Phân loại cột';
    case 'drag_drop':
      return 'Ghép nối';
    case 'short_answer':
    case 'fill_blank':
      return 'Trả lời ngắn';
    case 'essay':
      return 'Tự luận';
    case 'single':
    default:
      return 'Chọn 1 đáp án';
  }
};

export default function ExamDetailManage({ exam, onBack, onPlayExam, onUpdateExam, onAddExam }) {
  const navigate = useNavigate();
  const [internalExam, setInternalExam] = useState(exam);
  const [isLoadingDetail, setIsLoadingDetail] = useState(!exam.questions || exam.questions.length === 0);
  const [isProcessingAction, setIsProcessingAction] = useState(null); // 'Đang tải câu hỏi...', 'Đang lưu câu hỏi...', 'Đang xóa câu hỏi...'

  useEffect(() => {
    if (!exam.questions || exam.questions.length === 0) {
      setIsLoadingDetail(true);
      fetchExamById(exam.id).then(full => {
        if (full && full.questions) {
          setInternalExam(full);
        }
      }).catch(err => {
        console.warn('Lỗi tải chi tiết đề thi:', err);
      }).finally(() => {
        setIsLoadingDetail(false);
      });
    } else {
      setInternalExam(exam);
      setIsLoadingDetail(false);
    }
  }, [exam]);

  const [showAnswer, setShowAnswer] = useState(true);
  const [editingQuestion, setEditingQuestion] = useState(null); // Câu hỏi đang được chỉnh sửa
  const [isFullEditMode, setIsFullEditMode] = useState(false); // Mở trang chỉnh sửa toàn diện (giống Thêm tài nguyên)
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // Quản lý Modal Giao bài cho lớp học
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [classesList, setClassesList] = useState([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(false);
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  const handleOpenAssignModal = async () => {
    setShowAssignModal(true);
    setIsLoadingClasses(true);
    try {
      const list = await fetchClasses();
      setClassesList(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Lỗi tải danh sách lớp học:', err);
    } finally {
      setIsLoadingClasses(false);
    }
  };

  const handleToggleAssignClass = async (targetClass) => {
    const currentAssigned = Array.isArray(internalExam.assigned_classes)
      ? [...internalExam.assigned_classes]
      : [];

    const isAssigned = currentAssigned.some(cid => cid === targetClass.id || cid === targetClass.name);

    let updatedAssigned;
    if (isAssigned) {
      // Hủy giao bài cho lớp này
      updatedAssigned = currentAssigned.filter(cid => cid !== targetClass.id && cid !== targetClass.name);
    } else {
      // Giao bài cho lớp này (lưu id)
      updatedAssigned = [...currentAssigned, targetClass.id];
    }

    setIsSavingAssign(true);
    try {
      const res = await updateExamApi(internalExam.id, {
        assigned_classes: updatedAssigned
      });
      if (res && res.success !== false) {
        const updatedExam = { ...internalExam, assigned_classes: updatedAssigned };
        setInternalExam(updatedExam);
        if (onUpdateExam) {
          onUpdateExam(updatedExam);
        }
      } else {
        alert('Không thể lưu phân công bài kiểm tra. Vui lòng thử lại!');
      }
    } catch (err) {
      console.error('Lỗi giao bài:', err);
      alert('Lỗi kết nối khi giao bài kiểm tra.');
    } finally {
      setIsSavingAssign(false);
    }
  };

  const handleAssignAll = async () => {
    if (!classesList || classesList.length === 0) return;

    // Lấy danh sách ID của toàn bộ lớp học
    const allClassIds = classesList.map(cls => cls.id);

    setIsSavingAssign(true);
    try {
      const res = await updateExamApi(internalExam.id, {
        assigned_classes: allClassIds
      });
      if (res && res.success !== false) {
        const updatedExam = { ...internalExam, assigned_classes: allClassIds };
        setInternalExam(updatedExam);
        if (onUpdateExam) {
          onUpdateExam(updatedExam);
        }
      } else {
        alert('Không thể lưu giao bài kiểm tra cho tất cả lớp. Vui lòng thử lại!');
      }
    } catch (err) {
      console.error('Lỗi giao bài cho tất cả:', err);
      alert('Lỗi kết nối khi giao bài kiểm tra cho tất cả lớp.');
    } finally {
      setIsSavingAssign(false);
    }
  };

  const handleUnassignAll = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy giao bài kiểm tra này cho toàn bộ các lớp? Người học ở các lớp sẽ không còn nhìn thấy bài kiểm tra này.')) {
      return;
    }

    setIsSavingAssign(true);
    try {
      const res = await updateExamApi(internalExam.id, {
        assigned_classes: []
      });
      if (res && res.success !== false) {
        const updatedExam = { ...internalExam, assigned_classes: [] };
        setInternalExam(updatedExam);
        if (onUpdateExam) {
          onUpdateExam(updatedExam);
        }
      }
    } catch (err) {
      console.error('Lỗi hủy giao bài:', err);
    } finally {
      setIsSavingAssign(false);
    }
  };

  // Quản lý kéo thả sắp xếp lại thứ tự câu hỏi tại trang Chi tiết
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [reorderToast, setReorderToast] = useState(null);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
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

  const handleDrop = async (e, targetIndex) => {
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

    setDraggedIndex(null);
    setDragOverIndex(null);

    // Cập nhật ngay lập tức vào state cha và Backend Neon
    setIsProcessingAction('Đang lưu thứ tự câu hỏi...');
    try {
      setInternalExam(prev => ({
        ...prev,
        questions: updatedQuestions,
        totalQuestions: updatedQuestions.length
      }));
      if (onUpdateExam) {
        await onUpdateExam({
          ...exam,
          questions: updatedQuestions,
          totalQuestions: updatedQuestions.length
        });
      }
    } finally {
      setIsProcessingAction(null);
    }

    // Popup thông báo
    setReorderToast({
      message: `Đã chuyển Câu ${fromNum} sang vị trí Câu ${toNum} và lưu thành công!`
    });
    setTimeout(() => setReorderToast(null), 3200);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Di chuyển câu hỏi 1 nấc (Lên / Xuống) tối ưu trên thiết bị di động
  const handleMoveQuestion = async (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= questions.length) return;

    const updatedQuestions = [...questions];
    const [movedQuestion] = updatedQuestions.splice(fromIndex, 1);
    updatedQuestions.splice(toIndex, 0, movedQuestion);

    const fromNum = fromIndex + 1;
    const toNum = toIndex + 1;

    // Cập nhật ngay lập tức vào state cha và Backend Neon
    setIsProcessingAction('Đang lưu thứ tự câu hỏi...');
    try {
      setInternalExam(prev => ({
        ...prev,
        questions: updatedQuestions,
        totalQuestions: updatedQuestions.length
      }));
      if (onUpdateExam) {
        await onUpdateExam({
          ...exam,
          questions: updatedQuestions,
          totalQuestions: updatedQuestions.length
        });
      }
    } finally {
      setIsProcessingAction(null);
    }

    // Popup thông báo
    setReorderToast({
      message: `Đã chuyển Câu ${fromNum} sang vị trí Câu ${toNum} và lưu thành công!`
    });
    setTimeout(() => setReorderToast(null), 3200);
  };

  // Chức năng đổi tên đề thi trực tiếp
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(exam.title || '');

  // Modal Cài đặt bài thi (Đảo câu hỏi, Đảo đáp án, Thời gian, Môn học, Cấp độ)
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [detailSubject, setDetailSubject] = useState(exam.subject || 'Khoa học');
  const [detailLevel, setDetailLevel] = useState(exam.level || exam.difficulty || 'Đại học');
  const [detailDuration, setDetailDuration] = useState(exam.duration || exam.durationMinutes || 30);
  const [detailShuffleQuestions, setDetailShuffleQuestions] = useState(exam.shuffleQuestions ?? false);
  const [detailShuffleAnswers, setDetailShuffleAnswers] = useState(exam.shuffleAnswers ?? false);
  const [detailRetryWrongAnswers, setDetailRetryWrongAnswers] = useState(exam.retryWrongAnswers ?? false);

  useEffect(() => {
    setTempTitle(exam.title || '');
    setDetailSubject(exam.subject || 'Khoa học');
    setDetailLevel(exam.level || exam.difficulty || 'Đại học');
    setDetailDuration(exam.duration || exam.durationMinutes || 30);
    setDetailShuffleQuestions(exam.shuffleQuestions ?? false);
    setDetailShuffleAnswers(exam.shuffleAnswers ?? false);
    setDetailRetryWrongAnswers(exam.retryWrongAnswers ?? false);
  }, [exam]);

  const handleSaveSettings = async () => {
    setIsProcessingAction('Đang lưu cài đặt bài kiểm tra...');
    try {
      const updated = {
        ...exam,
        questions: internalExam?.questions || exam.questions,
        subject: detailSubject,
        level: detailLevel,
        difficulty: detailLevel,
        duration: Number(detailDuration) || 30,
        durationMinutes: Number(detailDuration) || 30,
        shuffleQuestions: detailShuffleQuestions,
        shuffleAnswers: detailShuffleAnswers,
        retryWrongAnswers: detailRetryWrongAnswers
      };
      setInternalExam(prev => ({ ...prev, ...updated }));
      if (onUpdateExam) {
        await onUpdateExam(updated);
      }
    } finally {
      setIsProcessingAction(null);
      setShowSettingsModal(false);
    }
  };

  const handleSaveTitle = async () => {
    if (!tempTitle.trim()) {
      setTempTitle(exam.title || '');
      setIsEditingTitle(false);
      return;
    }
    if (tempTitle.trim() !== exam.title) {
      const updated = {
        ...exam,
        title: tempTitle.trim()
      };
      setIsProcessingAction('Đang cập nhật tên bài kiểm tra...');
      try {
        setInternalExam(prev => ({ ...prev, title: tempTitle.trim() }));
        if (onUpdateExam) {
          await onUpdateExam(updated);
        }
      } finally {
        setIsProcessingAction(null);
      }
    }
    setIsEditingTitle(false);
  };

  // Xử lý sao chép tạo đề thi mới từ đề hiện tại
  const handleDuplicateExam = () => {
    const timestamp = Date.now();
    const duplicatedExam = {
      ...exam,
      id: `exam-${timestamp}`,
      title: `${exam.title} (Bản sao)`,
      createdAt: new Date().toISOString()
    };
    if (onAddExam) {
      onAddExam(duplicatedExam);
      setCopiedSuccess(true);
      setTimeout(() => setCopiedSuccess(false), 2500);
      alert(`Đã sao chép thành công thành bài kiểm tra mới: "${duplicatedExam.title}"! Bạn có thể xem trong danh sách bài kiểm tra.`);
    }
  };

  // Form thêm câu hỏi mới
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newOptions, setNewOptions] = useState([
    { id: 'A', text: '' },
    { id: 'B', text: '' },
    { id: 'C', text: '' },
    { id: 'D', text: '' }
  ]);
  const [newCorrectAnswer, setNewCorrectAnswer] = useState('A');
  const [newExplanation, setNewExplanation] = useState('');

  const questions = internalExam.questions || [];
  const totalQuestions = questions.length;
  const totalPoints = totalQuestions;

  // HIỂN THỊ MÀN HÌNH "ĐANG TẢI CÂU HỎI..." KHI MỞ ĐỀ THI
  if (isLoadingDetail) {
    return (
      <div className="flex-1 bg-white min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-8 select-none">
        <div className="flex flex-col items-center gap-3.5 p-8 rounded-2xl border border-slate-100 bg-slate-50/50 shadow-2xs max-w-sm text-center">
          <div className="w-10 h-10 rounded-full border-4 border-pink-100 border-t-[#d82a7a] animate-spin"></div>
          <h4 className="text-sm font-bold text-slate-800">Đang tải câu hỏi...</h4>
        </div>
      </div>
    );
  }

  // NẾU BẤM VÀO "CHỈNH SỬA" -> MỞ TRANG TOÀN DIỆN (GIỐNG THÊM TÀI NGUYÊN KÈM CÁC DẠNG CÂU HỎI VÀ CÂU HỎI ĐÃ CÓ)
  if (isFullEditMode) {
    return (
      <CreateResourceModal
        initialExam={internalExam}
        onBack={() => setIsFullEditMode(false)}
        onSaveExam={async (updatedExam) => {
          setIsProcessingAction('Đang lưu thay đổi...');
          try {
            setInternalExam(updatedExam);
            if (onUpdateExam) {
              await onUpdateExam(updatedExam);
            }
          } finally {
            setIsProcessingAction(null);
            setIsFullEditMode(false);
          }
        }}
      />
    );
  }

  // NẾU ĐANG BẤM VÀO NÚT "CHỈNH SỬA" CÂU HỎI -> MỞ GIAO DIỆN QUESTIONEDITOR (Chuẩn ảnh mới)
  if (editingQuestion) {
    return (
      <QuestionEditor
        question={editingQuestion}
        onSave={async (updatedQ) => {
          setIsProcessingAction('Đang lưu câu hỏi...');
          try {
            const updatedQuestions = questions.map(q => q.id === updatedQ.id ? updatedQ : q);
            const updatedExam = {
              ...exam,
              questions: updatedQuestions,
              totalQuestions: updatedQuestions.length
            };
            setInternalExam(updatedExam);
            if (onUpdateExam) {
              await onUpdateExam(updatedExam);
            }
          } finally {
            setEditingQuestion(null);
            setIsProcessingAction(null);
          }
        }}
        onCancel={() => setEditingQuestion(null)}
      />
    );
  }

  const handleToggleAnswer = () => {
    setShowAnswer(prev => !prev);
  };

  const handleAddQuestionSubmit = async (e) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;

    const newQ = {
      id: Date.now(),
      type: 'single',
      question: newQuestionText,
      options: newOptions,
      correctAnswer: newCorrectAnswer,
      explanation: newExplanation
    };

    const updatedExam = {
      ...exam,
      questions: [...questions, newQ],
      totalQuestions: questions.length + 1
    };

    setIsProcessingAction('Đang thêm câu hỏi...');
    try {
      setInternalExam(updatedExam);
      if (onUpdateExam) {
        await onUpdateExam(updatedExam);
      }
    } finally {
      setIsProcessingAction(null);
      setShowAddModal(false);
      setNewQuestionText('');
      setNewOptions([
        { id: 'A', text: '' },
        { id: 'B', text: '' },
        { id: 'C', text: '' },
        { id: 'D', text: '' }
      ]);
      setNewCorrectAnswer('A');
      setNewExplanation('');
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (questions.length <= 1) {
      alert("Bài kiểm tra cần có ít nhất 1 câu hỏi!");
      return;
    }
    if (window.confirm("Bạn có chắc chắn muốn xóa câu hỏi này?")) {
      setIsProcessingAction('Đang xóa câu hỏi...');
      try {
        const updatedQuestions = questions.filter(q => q.id !== qId);
        const updatedExam = {
          ...exam,
          questions: updatedQuestions,
          totalQuestions: updatedQuestions.length
        };
        setInternalExam(updatedExam);
        if (onUpdateExam) {
          await onUpdateExam(updatedExam);
        }
      } catch (err) {
        alert("Lỗi khi xóa câu hỏi: " + (err.message || err));
      } finally {
        setIsProcessingAction(null);
      }
    }
  };

  return (
    <div className="flex-1 bg-white min-h-[calc(100vh-64px)] p-3.5 sm:p-6 lg:p-8 overflow-y-auto">
      {/* Nút quay lại danh sách đề thi */}
      <button 
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 font-semibold mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Quay lại Thư viện</span>
      </button>

      {/* HEADER CHI TIẾT ĐỀ THI */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
            <QuizizzLogo className="w-8 h-8 text-[#d82a7a]" />
          </div>

          <div className="flex-1 min-w-0">
            {isEditingTitle ? (
              <div className="flex items-center gap-2 max-w-xl">
                <input 
                  type="text"
                  autoFocus
                  value={tempTitle}
                  onChange={(e) => setTempTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') {
                      setTempTitle(exam.title || '');
                      setIsEditingTitle(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-white border-2 border-[#d82a7a] rounded-lg text-lg md:text-xl font-bold text-slate-900 focus:outline-none w-full shadow-xs"
                />
                <button
                  onClick={handleSaveTitle}
                  className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer shadow-2xs"
                  title="Lưu tên mới (Enter)"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setTempTitle(exam.title || '');
                    setIsEditingTitle(false);
                  }}
                  className="p-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                  title="Hủy (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 group">
                <h1 
                  onClick={() => setIsEditingTitle(true)}
                  className="text-xl md:text-2xl font-bold text-slate-900 leading-snug cursor-pointer hover:text-[#d82a7a] transition-colors"
                  title="Bấm vào để đổi tên bài kiểm tra"
                >
                  {exam.title}
                </h1>
                <button 
                  onClick={() => setIsEditingTitle(true)}
                  className="opacity-60 hover:opacity-100 p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-[#d82a7a] transition-all cursor-pointer"
                  title="Sửa tên bài kiểm tra"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Subtags */}
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5 flex-wrap">
              <span className="flex items-center gap-1 font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                ✓ Đánh giá
              </span>
              <span>•</span>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-full bg-slate-700 text-white text-[9px] flex items-center justify-center font-bold">
                  {(exam.author || 'L').charAt(0)}
                </div>
                <span className="text-slate-700 font-medium">{exam.author || 'Long Hoàng Vũ'}</span>
              </div>
              <span>•</span>
              <span>{exam.subject || 'Máy tính'}</span>
              <span>•</span>
              <span>{exam.level || 'Đại học'}</span>
              <span>•</span>
              <span>{exam.duration || exam.durationMinutes || 30} phút</span>
              {exam.shuffleQuestions && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded text-[10px]">
                    <Shuffle className="w-2.5 h-2.5" /> Đảo câu hỏi
                  </span>
                </>
              )}
              {exam.shuffleAnswers && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-semibold text-pink-700 bg-pink-50 border border-pink-200 px-2 py-0.5 rounded text-[10px]">
                    <Shuffle className="w-2.5 h-2.5" /> Đảo đáp án
                  </span>
                </>
              )}
              {exam.retryWrongAnswers && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">
                    <RotateCcw className="w-2.5 h-2.5" /> Làm lại câu sai
                  </span>
                </>
              )}
              <span>•</span>
              <span className="text-rose-600 font-semibold">• Dễ</span>
            </div>
          </div>
        </div>

        {/* Nút hành động góc phải: Giao bài & Bắt đầu ngay */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenAssignModal}
            className={`px-4 py-2.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-all cursor-pointer shadow-xs border ${
              (internalExam.assigned_classes && internalExam.assigned_classes.length > 0)
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 hover:border-emerald-400'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
            }`}
            title="Giao bài kiểm tra này cho các lớp học"
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {internalExam.assigned_classes && internalExam.assigned_classes.length > 0
                ? `Đã giao (${internalExam.assigned_classes.length} lớp)`
                : 'Giao bài'}
            </span>
          </button>

          <button 
            onClick={() => onPlayExam(exam)}
            className="px-5 py-2.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Bắt đầu ngay</span>
          </button>
        </div>
      </div>

      {/* TOOLBAR: Chỉ giữ Chỉnh sửa, Cài đặt, và Sao chép */}
      <div className="flex items-center justify-between py-4 border-b border-slate-100 flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <button 
            onClick={() => navigate(`/manage/edit/${exam.id}`)}
            className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Mở trang chỉnh sửa và thêm các dạng câu hỏi mới cho bài kiểm tra"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
            <span>Chỉnh sửa</span>
          </button>

          {/* Nút Cài đặt bài kiểm tra */}
          <button 
            onClick={() => setShowSettingsModal(true)}
            className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Mở cài đặt bài kiểm tra (Đảo câu hỏi, Đảo đáp án, Làm lại câu sai, Thời gian)"
          >
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <span>Cài đặt</span>
          </button>

          {/* Nút Sao chép bài kiểm tra mới */}
          <button 
            onClick={handleDuplicateExam}
            className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Tạo bài kiểm tra mới bằng cách sao chép từ bài kiểm tra này"
          >
            <Copy className="w-3.5 h-3.5 text-slate-500" />
            <span>{copiedSuccess ? 'Đã sao chép!' : 'Sao chép'}</span>
          </button>
        </div>

        {/* Nút bật/tắt Hiển thị đáp án */}
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-700">Hiển thị đáp án</span>
          <button
            onClick={handleToggleAnswer}
            className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
              showAnswer ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                showAnswer ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* BODY CHÍNH: Đã bỏ bảng Hành động AI và chữ Cải thiện hoạt động của bạn, mở rộng danh sách câu hỏi toàn màn hình */}
      <div className="pt-6">
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold pb-2 border-b border-slate-100">
            <span>{totalQuestions} câu hỏi • {totalPoints} Điểm</span>
          </div>

          <div className="space-y-6">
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
                  className={`rounded-2xl p-5 transition-all shadow-2xs group relative border ${
                    isDragging
                      ? 'opacity-40 scale-[0.98] border-dashed border-[#d82a7a] bg-pink-50/50'
                      : isOver
                        ? 'border-2 border-[#d82a7a] bg-pink-50/30 shadow-md transform translate-y-1'
                        : 'bg-white border-slate-200 hover:border-[#d82a7a]/60 hover:shadow-xs'
                  } cursor-grab active:cursor-grabbing`}
                  title="Nhấn giữ và kéo để đổi thứ tự câu hỏi"
                >
                  {/* Top Bar câu hỏi: STT. TÊN DẠNG CÂU HỎI ĐỒNG BỘ • Thời gian • Điểm + CỤM NÚT SỬA / XÓA */}
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                    <div className="flex items-center gap-2">
                      {/* Cầm nắm kéo thả Desktop */}
                      <div className="hidden sm:block text-slate-400 group-hover:text-[#d82a7a] cursor-grab active:cursor-grabbing p-0.5 hover:bg-slate-100 rounded" title="Kéo thả để sắp xếp">
                        <GripVertical className="w-4 h-4" />
                      </div>

                      {/* Nút bấm Di chuyển Lên / Xuống 1 chạm cho điện thoại */}
                      <div className="flex sm:hidden items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveQuestion(idx, idx - 1);
                          }}
                          className="p-1 rounded bg-slate-100 disabled:opacity-20 text-slate-700 hover:bg-[#d82a7a] hover:text-white transition-colors"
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
                          className="p-1 rounded bg-slate-100 disabled:opacity-20 text-slate-700 hover:bg-[#d82a7a] hover:text-white transition-colors"
                          title="Chuyển xuống"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="font-semibold text-slate-500 text-[11px] sm:text-xs">
                        {idx + 1}. <span className="text-slate-800 font-bold uppercase">{getQuestionTypeName(q.type)}</span> • {q.timeLimit ? (q.timeLimit >= 60 ? `${q.timeLimit / 60} PHÚT` : `${q.timeLimit} GIÂY`) : '30 GIÂY'} • {q.points || 1} ĐIỂM
                      </span>
                    </div>

                    {/* Cụm nút hành động bên phải từng câu: Chỉnh sửa và Xóa (Bỏ nút Xem trước thừa) */}
                    <div className="flex items-center gap-3">
                      {/* NÚT CHỈNH SỬA CÂU HỎI (MỞ GIAO DIỆN QUESTIONEDITOR) */}
                      <button 
                        onClick={() => setEditingQuestion(q)}
                        className="flex items-center gap-1 text-slate-700 hover:text-[#d82a7a] text-xs font-semibold px-2 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Chỉnh sửa</span>
                      </button>

                      {/* Nút Xóa */}
                      <button 
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="flex items-center gap-1 text-rose-500 hover:text-rose-700 text-xs font-semibold px-1 py-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Xóa câu này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>

                  {/* Nội dung đề bài & Hình ảnh / Video */}
                  <div className="flex flex-col gap-3 mb-5">
                    <div className="flex items-start gap-4">
                      {q.image && (
                        <div className="w-24 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900 flex items-center justify-center">
                          <img src={q.image} alt="Thumbnail" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <RichTextContent
                        as="h3"
                        text={q.question}
                        variant="light"
                        className="text-sm md:text-base font-bold text-slate-900 leading-relaxed"
                      />
                    </div>

                    {q.video && (
                      <div className="max-w-md w-full rounded-xl overflow-hidden border border-slate-200 aspect-video bg-black shadow-xs">
                        {q.video.includes('youtube.com') || q.video.includes('youtu.be') ? (
                          <iframe
                            src={q.video.replace('watch?v=', 'embed/').replace('youtu.be/', 'www.youtube.com/embed/')}
                            title="Video minh họa"
                            className="w-full h-full"
                            allowFullScreen
                          />
                        ) : (
                          <video src={q.video} controls className="w-full h-full object-contain" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* DANH SÁCH PHƯƠNG ÁN (GRID 2 CỘT) */}
                  {(!q.type || q.type === 'single' || q.type === 'multiple') && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 pt-2 text-xs sm:text-sm">
                      {q.options.map((opt) => {
                        const isCorrect = Array.isArray(q.correctAnswer)
                          ? q.correctAnswer.includes(opt.id)
                          : q.correctAnswer === opt.id;

                        const showAsCorrect = showAnswer && isCorrect;

                        return (
                          <div key={opt.id} className="flex items-center gap-3 py-1">
                            {showAsCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 fill-emerald-50" />
                            ) : (
                              <div className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0" />
                            )}

                            <RichTextContent
                              text={opt.text}
                              variant="light"
                              className={showAsCorrect ? 'font-bold text-slate-900' : 'text-slate-700'}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* DẠNG ĐOẠN VĂN (ĐÚNG/SAI HOẶC ĐIỀN CHỖ TRỐNG) */}
                  {(q.type === 'true_false' || q.type === 'true_false_multi') && q.parts && (
                    <div className="space-y-2 pt-2 text-xs sm:text-sm">
                      {q.parts.map((part, pIdx) => {
                        const isFill = part.type === 'fill_blank' || (part.correctAnswer !== undefined && part.correctAnswer !== '' && part.type !== 'true_false');
                        return (
                          <div key={pIdx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 flex-1">
                              <span className="font-semibold text-slate-800">{part.id || String.fromCharCode(97 + pIdx)}.</span>
                              <RichTextContent text={part.text} variant="light" className="text-slate-700" />
                            </div>
                            {showAnswer && (
                              isFill ? (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                  Điền: <strong className="font-bold">{part.correctAnswer || '(Chưa đặt)'}</strong>
                                </span>
                              ) : (
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                  part.isCorrect ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-rose-100 text-rose-700 border border-rose-200'
                                }`}>
                                  {part.isCorrect ? 'ĐÚNG' : 'SAI'}
                                </span>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ĐIỀN TỪ / TRẢ LỜI NGẮN */}
                  {q.type === 'short_answer' && showAnswer && (
                    <div className="pt-2 text-xs sm:text-sm flex items-center gap-2">
                      <span className="text-slate-500 font-medium">Đáp án chuẩn:</span>
                      <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold rounded-lg text-xs">
                        {typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer)}
                      </span>
                    </div>
                  )}

                  {/* TỰ LUẬN */}
                  {q.type === 'essay' && showAnswer && (
                    <div className="pt-2 text-xs bg-pink-50/40 p-3 rounded-xl border border-pink-100 space-y-1">
                      {q.sampleAnswer && <div><span className="font-bold text-[#d82a7a]">Dàn ý mẫu:</span> {q.sampleAnswer}</div>}
                      {q.criteria && <div className="text-slate-500 italic"><span className="font-semibold text-slate-700">Tiêu chí chấm:</span> {q.criteria}</div>}
                    </div>
                  )}

                  {/* PHÂN LOẠI VÀO CỘT */}
                  {q.type === 'categorize' && q.categories && (
                    <div className="pt-2 space-y-2 text-xs">
                      <div className={`grid grid-cols-1 ${q.categories.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
                        {q.categories.map((cat, cIdx) => {
                          const colColors = [
                            { bg: 'bg-sky-50/70', border: 'border-sky-200', text: 'text-sky-800', badge: 'bg-sky-100 text-sky-700' },
                            { bg: 'bg-emerald-50/70', border: 'border-emerald-200', text: 'text-emerald-800', badge: 'bg-emerald-100 text-emerald-700' },
                            { bg: 'bg-amber-50/70', border: 'border-amber-200', text: 'text-amber-800', badge: 'bg-amber-100 text-amber-700' },
                            { bg: 'bg-purple-50/70', border: 'border-purple-200', text: 'text-purple-800', badge: 'bg-purple-100 text-purple-700' }
                          ];
                          const colColor = colColors[cIdx % colColors.length];
                          const catItems = (q.items || []).filter(item => item.categoryId === cat.id && !item.isDistractor);

                          return (
                            <div key={cIdx} className={`p-2.5 rounded-xl ${colColor.bg} border ${colColor.border}`}>
                              <div className="flex items-center justify-between mb-1.5 gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${colColor.badge}`}>
                                    {cIdx + 1}
                                  </span>
                                  <RichTextContent
                                    text={cat.name || cat.title}
                                    variant="light"
                                    className={`font-bold truncate ${colColor.text}`}
                                  />
                                </div>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold shrink-0 ${colColor.badge}`}>
                                  {catItems.length}
                                </span>
                              </div>
                              <div className="space-y-1">
                                {catItems.map((item, iIdx) => (
                                  <div key={iIdx} className="px-2 py-1 bg-white border border-slate-200 rounded font-medium text-slate-800 shadow-2xs">
                                    • <RichTextContent text={item.text} variant="light" />
                                  </div>
                                ))}
                                {catItems.length === 0 && (
                                  <div className="text-[11px] text-slate-400 italic">Chưa có mục nào</div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Hiển thị các đáp án gây nhiễu nếu có */}
                      {(() => {
                        const distractors = (q.distractors && q.distractors.length > 0)
                          ? q.distractors
                          : (q.items || []).filter(it => it.isDistractor || !it.categoryId || it.categoryId === 'distractor').map(it => it.text);
                        if (!distractors || distractors.length === 0) return null;
                        return (
                          <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200">
                            <span className="font-bold text-amber-800 block mb-1">
                              Đáp án gây nhiễu ({distractors.length}):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {distractors.map((d, dIdx) => (
                                <span key={dIdx} className="px-2 py-0.5 bg-white border border-amber-300 rounded font-semibold text-amber-800 text-[11px] shadow-2xs">
                                  <RichTextContent text={typeof d === 'string' ? d : d.text} variant="light" />
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* KÉO THẢ KHỚP CÂU / GHÉP NỐI */}
                  {q.type === 'drag_drop' && q.sentences && (
                    <div className="pt-2 space-y-1.5 text-xs">
                      {q.sentences.map((sent, sIdx) => (
                        <div key={sIdx} className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200 flex flex-wrap items-center gap-1.5 text-slate-800">
                          <span className="font-bold text-rose-700">{sIdx + 1}.</span>
                          <RichTextContent text={sent.prefix} variant="light" />
                          <span className="px-2 py-0.5 bg-rose-100 text-rose-800 border border-rose-300 rounded font-bold">
                            [<RichTextContent text={sent.correctWord} variant="light" />]
                          </span>
                          <RichTextContent text={sent.suffix} variant="light" />
                        </div>
                      ))}
                    </div>
                  )}

                  
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* MODAL CÀI ĐẶT BÀI KIỂM TRA */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#d82a7a]" />
                Cài đặt bài kiểm tra
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chủ đề môn học</label>
                <input 
                  type="text"
                  value={detailSubject}
                  onChange={(e) => setDetailSubject(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cấp độ</label>
                <input 
                  type="text"
                  value={detailLevel}
                  onChange={(e) => setDetailLevel(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Thời gian làm bài (Phút)</label>
                <input 
                  type="number"
                  min="1"
                  max="180"
                  value={detailDuration}
                  onChange={(e) => setDetailDuration(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-[#d82a7a]"
                />
              </div>

              {/* TÙY CHỌN BÀI KIỂM TRA */}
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
                    onClick={() => setDetailShuffleQuestions(prev => !prev)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      detailShuffleQuestions ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        detailShuffleQuestions ? 'translate-x-5' : 'translate-x-0'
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
                    onClick={() => setDetailShuffleAnswers(prev => !prev)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      detailShuffleAnswers ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        detailShuffleAnswers ? 'translate-x-5' : 'translate-x-0'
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
                    onClick={() => setDetailRetryWrongAnswers(prev => !prev)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 ${
                      detailRetryWrongAnswers ? 'bg-[#d82a7a]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        detailRetryWrongAnswers ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button 
                onClick={handleSaveSettings}
                className="w-full py-2.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP MODAL: GIAO BÀI CHO LỚP HỌC */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col border border-slate-100">
            {/* Header modal */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-50 text-[#d82a7a] flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Giao bài kiểm tra cho lớp học</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chỉ người học thuộc các lớp được giao mới nhìn thấy bài kiểm tra này.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowAssignModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thanh trạng thái & Nút Giao bài cho tất cả / Hủy toàn bộ */}
            {(() => {
              const assigned = Array.isArray(internalExam.assigned_classes) ? internalExam.assigned_classes : [];
              const isAllAssigned = classesList.length > 0 && classesList.every(cls => 
                assigned.some(cid => cid === cls.id || cid === cls.name)
              );

              return (
                <div className="flex items-center justify-between px-1 py-1 text-xs flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700">Trạng thái:</span>
                    {isAllAssigned ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 flex items-center gap-1">
                        <Check className="w-3 h-3 stroke-[3]" /> Đã giao cho tất cả ({classesList.length} lớp)
                      </span>
                    ) : assigned.length > 0 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Đang giao cho {assigned.length}/{classesList.length} lớp
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                        Chưa giao cho lớp nào
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Nút Giao bài cho tất cả */}
                    {!isAllAssigned && classesList.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAssignAll}
                        disabled={isSavingAssign}
                        className="px-3 py-1.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all disabled:opacity-50"
                        title="Giao bài kiểm tra này cho toàn bộ các lớp học trong danh sách"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Giao bài cho tất cả</span>
                      </button>
                    )}

                    {/* Nút Hủy toàn bộ giao bài */}
                    {assigned.length > 0 && (
                      <button
                        type="button"
                        onClick={handleUnassignAll}
                        disabled={isSavingAssign}
                        className="px-2.5 py-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs rounded-lg cursor-pointer flex items-center gap-1 transition-all border border-rose-200 disabled:opacity-50"
                        title="Hủy giao bài kiểm tra cho toàn bộ các lớp"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hủy tất cả</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Danh sách các lớp học */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[200px] max-h-[380px]">
              {isLoadingClasses ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#d82a7a]" />
                  <span className="text-xs">Đang tải danh sách lớp học...</span>
                </div>
              ) : classesList.length === 0 ? (
                <div className="text-center py-12 text-slate-400 space-y-2">
                  <Users className="w-10 h-10 mx-auto text-slate-300 stroke-[1.5]" />
                  <p className="text-xs font-semibold text-slate-600">Chưa có lớp học nào trong hệ thống</p>
                  <p className="text-[11px] text-slate-400">Vui lòng vào menu "Người học" để tạo lớp học trước.</p>
                </div>
              ) : (
                classesList.map(cls => {
                  const assigned = Array.isArray(internalExam.assigned_classes) ? internalExam.assigned_classes : [];
                  const isAssigned = assigned.some(cid => cid === cls.id || cid === cls.name);

                  return (
                    <div 
                      key={cls.id}
                      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                        isAssigned 
                          ? 'border-emerald-300 bg-emerald-50/40' 
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-3.5 h-10 rounded-full" 
                          style={{ backgroundColor: cls.color || '#22c55e' }}
                        />
                        <div>
                          <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
                            <span>{cls.name}</span>
                            {isAssigned && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-0.5">
                                <Check className="w-2.5 h-2.5" /> Đã giao
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                            <Users className="w-3 h-3 text-slate-400" />
                            <span>{cls.student_count || 0} người học</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        {isAssigned ? (
                          <button
                            type="button"
                            onClick={() => handleToggleAssignClass(cls)}
                            disabled={isSavingAssign}
                            className="px-3.5 py-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                            title="Hủy giao bài kiểm tra cho lớp này"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Hủy giao bài</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleAssignClass(cls)}
                            disabled={isSavingAssign}
                            className="px-4 py-1.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                            title="Giao bài kiểm tra này cho lớp"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Giao bài</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Modal */}
            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button 
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Hoàn tất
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
            <p className="text-[11px] text-slate-500 mt-0.5">Thứ tự các câu hỏi đã được lưu tự động vào CSDL.</p>
          </div>
          <button 
            onClick={() => setReorderToast(null)} 
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* THÔNG BÁO TRẠNG THÁI XỬ LÝ (ĐANG TẢI... / ĐANG LƯU... / ĐANG XÓA...) */}
      {isProcessingAction && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2 bg-white text-slate-800 text-xs font-semibold rounded-full shadow-xl border border-slate-200/90 animate-in fade-in slide-in-from-top-3 duration-200">
          <Loader2 className="w-4 h-4 animate-spin text-[#d82a7a]" />
          <span className="font-bold text-slate-800">{isProcessingAction}</span>
        </div>
      )}

    </div>
  );
}
