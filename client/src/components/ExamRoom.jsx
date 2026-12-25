import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Maximize2,
  Menu,
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
  Send,
  ZoomIn,
  Eye,
  Lightbulb,
  GripVertical,
  Layers,
  Hand,
  CheckCircle2,
  Bot,
  Loader2,
  Key
} from 'lucide-react';
import { gradeEssayWithGemini, getGeminiApiKey, setGeminiApiKey } from '../services/geminiService';
import { getExamProgress, saveExamProgress, clearExamProgress } from '../services/examProgress';
import { evaluateUserAnswers } from '../services/examEvaluation';
import { resolveQuestionVerticalLayout } from '../utils/questionLayout';
import { normalizeSentences } from '../utils/dragDrop';
import { stripRichText, normalizeComparableText } from '../utils/richText';
import RichTextContent from './RichTextContent';

// Màu sắc các cột phân loại (đồng bộ hoàn toàn giữa giao diện admin và bài làm sinh viên)
const CATEGORY_STYLES = [
  { header: 'bg-[#1e6f9f]', border: 'border-[#1e6f9f]', name: 'Xanh dương' },
  { header: 'bg-[#149184]', border: 'border-[#149184]', name: 'Xanh màu lá' },
  { header: 'bg-[#d97706]', border: 'border-[#d97706]', name: 'Cam' },
  { header: 'bg-[#7c3aed]', border: 'border-[#7c3aed]', name: 'Tím' },
  { header: 'bg-[#be185d]', border: 'border-[#be185d]', name: 'Hồng' }
];

export default function ExamRoom({ exam, onSubmitExam, onBack, currentUser }) {
  // Đọc tiến độ đã lưu trước đó nếu có (bỏ qua các bản ghi đã hoàn thành 100% để chơi lại luôn bắt đầu từ Câu 1)
  const initialSavedRef = useRef(undefined);
  const initialRawCompletedRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  if (initialSavedRef.current === undefined) {
    const raw = getExamProgress(currentUser, exam?.id);
    const totalQ = (exam?.questions || []).length;
    const rawAnsweredCount = raw?.selectedAnswers ? Object.keys(raw.selectedAnswers).length : 0;
    const isFinishedRecord = Boolean(
      raw && (
        raw.completed ||
        (!raw.isRetryRound && totalQ > 0 && rawAnsweredCount >= totalQ)
      )
    );
    initialRawCompletedRef.current = isFinishedRecord;
    initialSavedRef.current = raw && !isFinishedRecord ? raw : null;
  }
  const saved = initialSavedRef.current;

  const [currentIdx, setCurrentIdx] = useState(() => {
    if (saved && typeof saved.currentIdx === 'number') {
      const total = (exam.questions || []).length;
      return total > 0 ? Math.min(Math.max(0, saved.currentIdx), total - 1) : 0;
    }
    return 0;
  });
  const [slideDirection, setSlideDirection] = useState('next'); // 'next' | 'prev'
  const [score, setScore] = useState(() => saved?.score || 0);
  const [streak, setStreak] = useState(() => saved?.streak || 0);
  const [maxStreak, setMaxStreak] = useState(() => saved?.maxStreak || 0);
  const [startTime] = useState(() => Date.now());
  const [selectedAnswers, setSelectedAnswers] = useState(() => saved?.selectedAnswers || {});
  const [answeredState, setAnsweredState] = useState(null);
  const [shortInputText, setShortInputText] = useState('');
  const [showInstantAnswer, setShowInstantAnswer] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [confirmResetInExit, setConfirmResetInExit] = useState(false);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [showResumeModal, setShowResumeModal] = useState(() => {
    return Boolean(saved && (saved.currentIdx > 0 || Object.keys(saved.selectedAnswers || {}).length > 0 || saved.isRetryRound));
  });

  // STATE DANH SÁCH CÁC CÂU HỎI ĐÃ BỎ QUA ĐỂ LÀM LẠI
  const [skippedQuestionIds, setSkippedQuestionIds] = useState(() =>
    Array.isArray(saved?.skippedQuestionIds) ? saved.skippedQuestionIds : []
  );
  const skippedIdsRef = useRef(skippedQuestionIds);
  const [showSkippedModal, setShowSkippedModal] = useState(false);

  // STATE VÒNG LÀM LẠI CÂU SAI (MỖI CÂU SAI TỐI ĐA 1 LẦN DUY NHẤT)
  const [isRetryRound, setIsRetryRound] = useState(() => Boolean(saved?.isRetryRound));
  const isRetryRoundRef = useRef(isRetryRound);
  const [retryQueueIds, setRetryQueueIds] = useState(() =>
    Array.isArray(saved?.retryQueueIds) ? saved.retryQueueIds : []
  );
  const retryQueueIdsRef = useRef(retryQueueIds);
  const [retriedDoneIds, setRetriedDoneIds] = useState(() =>
    Array.isArray(saved?.retriedDoneIds) ? saved.retriedDoneIds : []
  );
  const retriedDoneIdsRef = useRef(retriedDoneIds);
  const [backupWrongAnswers, setBackupWrongAnswers] = useState(() =>
    saved?.backupWrongAnswers && typeof saved.backupWrongAnswers === 'object' ? saved.backupWrongAnswers : {}
  );
  const backupWrongAnswersRef = useRef(backupWrongAnswers);
  const [retryRoundStep, setRetryRoundStep] = useState(0);

  useEffect(() => {
    skippedIdsRef.current = skippedQuestionIds;
  }, [skippedQuestionIds]);

  useEffect(() => {
    isRetryRoundRef.current = isRetryRound;
  }, [isRetryRound]);

  useEffect(() => {
    retryQueueIdsRef.current = retryQueueIds;
  }, [retryQueueIds]);

  useEffect(() => {
    retriedDoneIdsRef.current = retriedDoneIds;
  }, [retriedDoneIds]);

  useEffect(() => {
    backupWrongAnswersRef.current = backupWrongAnswers;
  }, [backupWrongAnswers]);

  const markQuestionCompleted = (qId) => {
    if (qId === undefined || qId === null) return;
    if (skippedIdsRef.current.includes(qId)) {
      const next = skippedIdsRef.current.filter(id => id !== qId);
      skippedIdsRef.current = next;
      setSkippedQuestionIds(next);
    }
    if (isRetryRoundRef.current && !retriedDoneIdsRef.current.includes(qId)) {
      const nextDone = [...retriedDoneIdsRef.current, qId];
      retriedDoneIdsRef.current = nextDone;
      setRetriedDoneIds(nextDone);
    }
  };

  // Đặt lại toàn bộ tiến độ bài kiểm tra về Câu 1
  const performResetProgress = () => {
    if (submitTimersRef.current?.length > 0) {
      submitTimersRef.current.forEach(t => clearTimeout(t));
      submitTimersRef.current = [];
    }
    clearExamProgress(currentUser, exam.id);
    selectedAnswersRef.current = {};
    skippedIdsRef.current = [];
    isRetryRoundRef.current = false;
    retryQueueIdsRef.current = [];
    retriedDoneIdsRef.current = [];
    backupWrongAnswersRef.current = {};
    scoreRef.current = 0;
    streakRef.current = 0;
    maxStreakRef.current = 0;
    setSelectedAnswers({});
    setSkippedQuestionIds([]);
    setIsRetryRound(false);
    setRetryQueueIds([]);
    setRetriedDoneIds([]);
    setBackupWrongAnswers({});
    setCurrentIdx(0);
    setRetryRoundStep(prev => prev + 1);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setShowResumeModal(false);
    setShowExitConfirm(false);
    setConfirmResetInExit(false);
  };

  // Refs giữ trạng thái mới nhất để tránh stale closure trong setTimeout
  const selectedAnswersRef = useRef(selectedAnswers);
  const scoreRef = useRef(score);
  const streakRef = useRef(streak);
  const maxStreakRef = useRef(maxStreak);

  useEffect(() => {
    selectedAnswersRef.current = selectedAnswers;
  }, [selectedAnswers]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

  useEffect(() => {
    maxStreakRef.current = maxStreak;
  }, [maxStreak]);

  // TỰ ĐỘNG LƯU TIẾN ĐỘ LÀM BÀI MỖI KHI CÂU HỎI HOẶC ĐÁP ÁN THAY ĐỔI
  useEffect(() => {
    if (!exam?.id || hasSubmittedRef.current) return;
    const totalQ = (exam.questions || []).length;
    const answeredCount = Object.keys(selectedAnswers).length;

    // Không ghi đè tiến độ rỗng 0% lên bài thi đã hoàn thành nếu chỉ vừa mở vào câu 1 mà chưa thao tác
    if (
      initialRawCompletedRef.current &&
      currentIdx === 0 &&
      answeredCount === 0 &&
      skippedQuestionIds.length === 0 &&
      !isRetryRound
    ) {
      return;
    }
    initialRawCompletedRef.current = false;

    const percent = totalQ > 0 ? Math.min(99, Math.round((answeredCount / totalQ) * 100)) : 0;

    saveExamProgress(currentUser, exam.id, {
      currentIdx,
      selectedAnswers,
      skippedQuestionIds,
      isRetryRound,
      retryQueueIds,
      retriedDoneIds,
      backupWrongAnswers,
      score,
      streak,
      maxStreak,
      answeredCount,
      totalQuestions: totalQ,
      percent,
      completed: false
    });
  }, [currentIdx, selectedAnswers, skippedQuestionIds, isRetryRound, retryQueueIds, retriedDoneIds, backupWrongAnswers, score, streak, maxStreak]);

  // Cập nhật chuỗi câu đúng liên tiếp (streak & maxStreak)
  const recordOutcome = (isCorrect) => {
    if (isCorrect) {
      const nextStreak = (streakRef.current || 0) + 1;
      streakRef.current = nextStreak;
      setStreak(nextStreak);
      if (nextStreak > (maxStreakRef.current || 0)) {
        maxStreakRef.current = nextStreak;
        setMaxStreak(nextStreak);
      }
    } else {
      streakRef.current = 0;
      setStreak(0);
    }
  };

  // STATE DÀNH CHO DẠNG ĐOẠN VĂN (ĐÚNG/SAI HOẶC ĐIỀN CHỖ TRỐNG)
  // activePartId === null -> hiển thị Danh sách các ý ở ô bên phải; !== null -> hiển thị Chi tiết ý đó
  const [activePartId, setActivePartId] = useState(null);
  // multiTfAnswers: { [partId]: true | false | string }
  const [multiTfAnswers, setMultiTfAnswers] = useState({});
  const [partInputText, setPartInputText] = useState('');
  const partTransitionTimerRef = useRef(null);

  // STATE DÀNH CHO DẠNG PHÂN LOẠI VÀO CỘT (Categorize)
  const [columnAssignments, setColumnAssignments] = useState({});
  const [unassignedItems, setUnassignedItems] = useState([]);
  const [draggedItem, setDraggedItem] = useState(null);
  const [selectedCategorizeItem, setSelectedCategorizeItem] = useState(null);

  // STATE DÀNH CHO DẠNG KÉO THẢ KHỚP CÂU (Drag & Drop Fill Blank)
  const [sentenceSlots, setSentenceSlots] = useState({});
  const [availableDropItems, setAvailableDropItems] = useState([]);
  const [selectedDropItem, setSelectedDropItem] = useState(null);
  const dragDropMeasureRef = useRef(null);
  const [dragDropSlotWidth, setDragDropSlotWidth] = useState(null);

  // STATE & REFS HIỆU ỨNG TỰ ĐỘNG DI CHUYỂN THẺ SAI VỀ VỊ TRÍ ĐÚNG (FLIP ANIMATION CHO CATEGORIZE & DRAG_DROP)
  const [autoCorrectionState, setAutoCorrectionState] = useState(null);
  const [isAnimatingAutoCorrect, setIsAnimatingAutoCorrect] = useState(false);
  const examRootRef = useRef(null);
  const flipRectsRef = useRef(null);
  const submitTimersRef = useRef([]);

  const clearSubmitTimers = () => {
    if (submitTimersRef.current.length > 0) {
      submitTimersRef.current.forEach(t => clearTimeout(t));
      submitTimersRef.current = [];
    }
  };

  useEffect(() => {
    return () => clearSubmitTimers();
  }, []);

  // Ghi nhận tọa độ thực tế của tất cả thẻ có data-flip-id trước khi cập nhật state về vị trí đúng
  const captureFlipPositions = () => {
    const container = examRootRef.current;
    if (!container) return;
    const rectMap = new Map();
    container.querySelectorAll('[data-flip-id]').forEach(el => {
      const id = el.getAttribute('data-flip-id');
      if (id) {
        rectMap.set(id, el.getBoundingClientRect());
      }
    });
    flipRectsRef.current = rectMap;
  };

  // Diễn hoạt FLIP mượt mà ngay sau khi DOM cập nhật vị trí mới của các thẻ
  useLayoutEffect(() => {
    if (!autoCorrectionState || !flipRectsRef.current) return;
    const prevRects = flipRectsRef.current;
    flipRectsRef.current = null;

    const container = examRootRef.current;
    if (!container) return;

    const cleanups = [];
    container.querySelectorAll('[data-flip-id]').forEach(el => {
      const id = el.getAttribute('data-flip-id');
      const first = id ? prevRects.get(id) : null;
      if (!first) return;

      const last = el.getBoundingClientRect();
      const dx = (first.left + first.width / 2) - (last.left + last.width / 2);
      const dy = (first.top + first.height / 2) - (last.top + last.height / 2);

      if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) return;

      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      el.style.zIndex = '50';
      el.style.position = 'relative';
      void el.offsetHeight;

      const rafId = requestAnimationFrame(() => {
        el.style.transition = 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1), background-color 450ms ease, border-color 450ms ease';
        el.style.transform = 'translate3d(0, 0, 0)';
      });

      const resetTimer = setTimeout(() => {
        el.style.transition = '';
        el.style.transform = '';
        el.style.zIndex = '';
        el.style.position = '';
      }, 720);

      cleanups.push(() => {
        cancelAnimationFrame(rafId);
        clearTimeout(resetTimer);
        el.style.transition = '';
        el.style.transform = '';
        el.style.zIndex = '';
        el.style.position = '';
      });
    });

    return () => {
      cleanups.forEach(fn => fn());
    };
  }, [autoCorrectionState]);

  // STATE DÀNH CHO DẠNG TRẮC NGHIỆM CHỌN NHIỀU ĐÁP ÁN (Multiple choice)
  const [multiSelectedOpts, setMultiSelectedOpts] = useState([]);

  // STATE DÀNH CHO DẠNG ĐIỀN CHỖ TRỐNG ĐỤC LỖ (Fill in the Blanks / Cloze)
  const [clozeAnswers, setClozeAnswers] = useState({});

  // STATE DÀNH CHO DẠNG TỰ LUẬN CHẤM BẰNG GEMINI (Essay)
  const [essayAnswer, setEssayAnswer] = useState('');
  const [isGradingEssay, setIsGradingEssay] = useState(false);
  const [essayAiResult, setEssayAiResult] = useState(null);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(getGeminiApiKey());

  // CHUẨN BỊ DANH SÁCH CÂU HỎI LÀM BÀI (ĐỒNG BỘ CÀI ĐẶT ĐẢO CÂU HỎI & ĐẢO ĐÁP ÁN TOÀN DIỆN)
  const [questions] = useState(() => {
    const shuffleArray = (arr) => {
      if (!Array.isArray(arr) || arr.length <= 1) return Array.isArray(arr) ? [...arr] : [];
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const normalizeParts = (parts = []) => {
      if (!Array.isArray(parts)) return [];
      const seen = new Set();
      return parts.map((p, idx) => {
        let id = p?.id;
        if (id === undefined || id === null || id === '' || seen.has(String(id))) {
          id = String.fromCharCode(65 + idx);
        }
        seen.add(String(id));
        return { ...p, id };
      });
    };

    let list = exam.questions && Array.isArray(exam.questions)
      ? exam.questions.map(q => {
        let normalizedQ = q;
        if (Array.isArray(q?.sentences)) {
          normalizedQ = { ...normalizedQ, sentences: normalizeSentences(q.sentences) };
        }
        if (Array.isArray(q?.parts)) {
          normalizedQ = { ...normalizedQ, parts: normalizeParts(q.parts) };
        }
        return normalizedQ;
      })
      : [];

    // 1. Nếu đề thi bật "Đảo câu hỏi" (shuffleQuestions)
    if (exam.shuffleQuestions && list.length > 1) {
      list = shuffleArray(list);
    }

    // 2. Nếu đề thi bật "Đảo đáp án" (shuffleAnswers) -> Đảo các ý ở tất cả các dạng câu hỏi
    if (exam.shuffleAnswers) {
      list = list.map(q => {
        const nextQ = { ...q };

        // A. Trắc nghiệm 1 hoặc nhiều đáp án: đảo options
        if (Array.isArray(q.options) && q.options.length > 1) {
          nextQ.options = shuffleArray(q.options);
        }

        // B. Đoạn văn (true_false_multi / true_false): đảo toàn bộ các ý con (parts)
        if (Array.isArray(nextQ.parts) && nextQ.parts.length > 1) {
          nextQ.parts = shuffleArray(nextQ.parts);
        }

        // C. Phân loại vào cột (categorize): đảo cả thứ tự các cột nhóm & trộn đều toàn bộ thẻ mục (kể cả thẻ gây nhiễu)
        if (q.type === 'categorize' || Array.isArray(q.categories) || Array.isArray(q.items)) {
          if (Array.isArray(q.categories) && q.categories.length > 1) {
            const normalizedCats = q.categories.map((c, idx) => ({
              ...c,
              id: c.id || `cat-${idx}`
            }));
            nextQ.categories = shuffleArray(normalizedCats);
          }

          const mergedItems = Array.isArray(q.items)
            ? q.items.map((it, idx) => {
              const isDist = Boolean(it.isDistractor || !it.categoryId || it.categoryId === 'distractor');
              return {
                ...it,
                id: it.id || `item-${idx}`,
                text: it.text || it.name || `Mục ${idx + 1}`,
                categoryId: isDist ? null : (it.categoryId || it.targetCategory),
                isDistractor: isDist
              };
            })
            : [];

          if (Array.isArray(q.distractors)) {
            q.distractors.forEach((d, dIdx) => {
              const text = typeof d === 'string' ? d : (d?.text || d?.name || String(d));
              if (!mergedItems.some(it => String(it.text).trim().toLowerCase() === String(text).trim().toLowerCase())) {
                mergedItems.push({
                  id: `dist-${dIdx}`,
                  text,
                  categoryId: null,
                  isDistractor: true
                });
              }
            });
          }

          if (mergedItems.length > 1) {
            nextQ.items = shuffleArray(mergedItems);
          }
        }

        // D. Kéo thả khớp câu / Ghép nối (drag_drop): đảo cả thứ tự các dòng vế câu & các thẻ từ khóa kéo thả
        if (q.type === 'drag_drop' || Array.isArray(q.sentences) || Array.isArray(q.draggableItems)) {
          if (Array.isArray(q.sentences) && q.sentences.length > 1) {
            nextQ.sentences = shuffleArray(normalizeSentences(q.sentences));
          }

          const rawDraggable = Array.isArray(q.draggableItems) && q.draggableItems.length > 0
            ? [...q.draggableItems]
            : (Array.isArray(q.sentences)
              ? q.sentences.map(s => s.correctWord || s.correctItemId || s.correctAnswer).filter(Boolean)
              : []);

          if (rawDraggable.length > 1) {
            nextQ.draggableItems = shuffleArray(rawDraggable);
          }
        }

        return nextQ;
      });
    }

    return list;
  });
  const currentQ = questions[currentIdx] || {
    id: 1,
    type: 'single',
    question: 'Túi khí được trang bị trên xe ô tô có tác dụng gì dưới đây?',
    options: [
      { id: 'A', text: 'Giữ chặt người lái và hành khách trên ghế ngồi khi xe ô tô đột ngột dừng lại.' },
      { id: 'B', text: 'Giảm khả năng va đập của một số bộ phận cơ thể quan trọng với các vật thể trong xe.' },
      { id: 'C', text: 'Hấp thụ một phần lực va đập lên người lái và hành khách.' },
      { id: 'D', text: 'Ý 2 và ý 3.' }
    ],
    correctAnswer: 'D',
    explanation: 'Túi khí giúp giảm va đập và hấp thụ lực va đập, bảo vệ các bộ phận trọng yếu của cơ thể.'
  };

  // Chuẩn hóa danh sách thẻ kéo thả cho dạng drag_drop (đảm bảo mỗi thẻ có ID duy nhất kể cả khi trùng chữ)
  const getNormalizedDragDropPool = (q = currentQ) => {
    const rawItems = (Array.isArray(q?.draggableItems) && q.draggableItems.length > 0)
      ? q.draggableItems
      : ((q?.sentences || []).map(s => s.correctWord || s.correctItemId || s.correctAnswer).filter(Boolean));
    const seenIds = new Set();
    return rawItems.map((d, idx) => {
      const baseId = typeof d === 'string' ? d : (d?.id || d?.text || `drop-${idx}`);
      const text = typeof d === 'string' ? d : (d?.text || d?.id || String(d));
      let uniqueId = String(baseId);
      if (seenIds.has(uniqueId)) {
        uniqueId = `${uniqueId}__dup_${idx}`;
      }
      seenIds.add(uniqueId);
      return { id: uniqueId, text: String(text) };
    });
  };

  // Đo chiều rộng thực tế của thẻ từ khóa dài nhất trong câu Ghép nối (drag_drop)
  // để đồng bộ tất cả các ô kéo thả bằng nhau, gọn gàng và có ngưỡng tối đa tự xuống dòng
  useLayoutEffect(() => {
    if (currentQ?.type !== 'drag_drop') {
      setDragDropSlotWidth(null);
      return;
    }

    const updateMeasuredSlotWidth = () => {
      const container = dragDropMeasureRef.current;
      if (!container) return;
      const nodes = container.querySelectorAll('[data-dd-measure-item]');
      let maxW = 0;
      nodes.forEach(node => {
        const w = Math.ceil(node.getBoundingClientRect().width);
        if (w > maxW) maxW = w;
      });
      const clamped = maxW > 0 ? Math.min(480, Math.max(148, maxW + 6)) : 180;
      setDragDropSlotWidth(prev => (prev === clamped ? prev : clamped));
    };

    updateMeasuredSlotWidth();
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateMeasuredSlotWidth).catch(() => {});
    }
    window.addEventListener('resize', updateMeasuredSlotWidth);
    return () => window.removeEventListener('resize', updateMeasuredSlotWidth);
  }, [currentQ?.id, currentQ?.type, currentIdx]);

  useEffect(() => {
    if (partTransitionTimerRef.current) {
      clearTimeout(partTransitionTimerRef.current);
      partTransitionTimerRef.current = null;
    }
    clearSubmitTimers();
    flipRectsRef.current = null;
    setAutoCorrectionState(null);
    setIsAnimatingAutoCorrect(false);

    const latestAns = selectedAnswersRef.current?.[currentQ.id];
    setShowInstantAnswer(false);
    setAnsweredState(null);
    setPartInputText('');
    setMultiSelectedOpts(Array.isArray(latestAns) ? latestAns : []);

    if (currentQ.type === 'true_false_multi' || currentQ.type === 'true_false') {
      const parts = currentQ.parts || [];
      const existingSub = (latestAns && typeof latestAns === 'object')
        ? latestAns
        : {};
      const hasUnanswered = parts.some((p, idx) => {
        const pid = p.id || String.fromCharCode(65 + idx);
        return existingSub[pid] === undefined || existingSub[pid] === null || existingSub[pid] === '';
      });
      // Luôn mở ở màn hình Danh sách các ý bên phải (activePartId = null)
      setActivePartId(null);
      setMultiTfAnswers(hasUnanswered ? existingSub : {});
    } else if (currentQ.type === 'categorize') {
      const cats = currentQ.categories || [];
      const initialCats = {};
      cats.forEach(c => initialCats[c.id] = []);
      setColumnAssignments(initialCats);

      const rawItems = currentQ.items ? [...currentQ.items] : [];

      // Bổ sung các distractors nếu được lưu ở mảng riêng distractors
      if (Array.isArray(currentQ.distractors)) {
        currentQ.distractors.forEach((d, dIdx) => {
          const text = typeof d === 'string' ? d : (d.text || d.name || String(d));
          if (!rawItems.some(it => String(it.text || '').trim().toLowerCase() === String(text).trim().toLowerCase())) {
            rawItems.push({
              id: `dist-${dIdx}`,
              text: text,
              categoryId: null,
              isDistractor: true
            });
          }
        });
      }

      setUnassignedItems(rawItems.map((it, idx) => {
        const isDist = Boolean(it.isDistractor || !it.categoryId || it.categoryId === 'distractor');
        return {
          id: it.id || `item-${idx}`,
          text: it.text || it.name || `Mục ${idx + 1}`,
          categoryId: isDist ? null : (it.categoryId || it.targetCategory),
          isDistractor: isDist
        };
      }));
      setSelectedCategorizeItem(null);
    } else if (currentQ.type === 'drag_drop') {
      setSentenceSlots({});
      setAvailableDropItems(getNormalizedDragDropPool(currentQ));
      setSelectedDropItem(null);
    } else if (currentQ.type === 'short_answer' || currentQ.type === 'fill_blank') {
      setShortInputText(typeof latestAns === 'string' ? latestAns : '');
      setClozeAnswers(latestAns && typeof latestAns === 'object' ? latestAns : {});
    } else if (currentQ.type === 'essay') {
      const existing = latestAns;
      if (typeof existing === 'object' && existing !== null) {
        setEssayAnswer(existing.text || '');
        setEssayAiResult(existing.aiResult || null);
      } else {
        setEssayAnswer(existing || '');
        setEssayAiResult(null);
      }
    }
  }, [currentIdx, currentQ.id, retryRoundStep]);

  const playSound = (isWin) => {
    if (isMuted) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (isWin) {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.35);
      } else {
        osc.frequency.setValueAtTime(260, ctx.currentTime);
        osc.frequency.setValueAtTime(180, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch (e) { }
  };

  // Đánh giá kết quả của 1 ý con trong câu Đoạn văn (dùng cho cả danh sách bên phải lẫn màn hình chi tiết ý)
  const evaluatePartResult = (partObj, userVal) => {
    if (!partObj) return { isFillBlank: false, answered: false, isCorrect: false };
    const isFillBlank = partObj.type === 'fill_blank' ||
      (partObj.correctAnswer !== undefined && partObj.correctAnswer !== '' && partObj.type !== 'true_false');
    const answered = userVal !== undefined && userVal !== null && userVal !== '';

    if (isFillBlank) {
      const expected = partObj.correctAnswer || '';
      const acceptedAnswers = Array.isArray(expected)
        ? expected.map(s => String(s).trim().toLowerCase())
        : String(expected).split(/[,|]/).map(s => s.trim().toLowerCase()).filter(Boolean);
      const isCorrect = answered && acceptedAnswers.some(ans => ans === String(userVal).trim().toLowerCase());
      const expectedDisplay = Array.isArray(expected) ? expected[0] : expected;
      return { isFillBlank: true, answered, isCorrect, expectedDisplay };
    }

    const expectedBool = partObj.isCorrect !== undefined
      ? Boolean(partObj.isCorrect)
      : (partObj.correct !== undefined ? Boolean(partObj.correct) : true);
    const isCorrect = answered && Boolean(userVal) === expectedBool;
    return { isFillBlank: false, answered, isCorrect, expectedBool };
  };

  // Quay lại danh sách các ý từ màn hình chi tiết 1 ý
  const handleBackToPartList = () => {
    if (partTransitionTimerRef.current) {
      clearTimeout(partTransitionTimerRef.current);
      partTransitionTimerRef.current = null;
    }
    const allPartsDone = (currentQ.parts || []).every((p, idx) => {
      const pid = p.id || String.fromCharCode(65 + idx);
      const ansMap = selectedAnswersRef.current?.[currentQ.id] || multiTfAnswers;
      return ansMap[pid] !== undefined && ansMap[pid] !== null && ansMap[pid] !== '';
    });
    setAnsweredState(null);
    setPartInputText('');
    if (allPartsDone) {
      markQuestionCompleted(currentQ.id);
      handleNext();
    } else {
      setActivePartId(null);
    }
  };

  // -------------------------------------------------------------
  // XỬ LÝ DẠNG ĐÚNG/SAI NHIỀU PHẦN (Chấm xanh/đỏ ngay từng ý, xong quay về danh sách hoặc sang câu mới nếu đã làm đủ)
  // -------------------------------------------------------------
  const handleSelectTrueFalsePart = (partId, boolValue) => {
    if (answeredState || multiTfAnswers[partId] !== undefined) return;

    const partObj = (currentQ.parts || []).find(p => p.id === partId);
    if (!partObj) return;

    const { isCorrect: isPartCorrect } = evaluatePartResult(partObj, boolValue);

    const updated = {
      ...multiTfAnswers,
      [partId]: boolValue
    };
    setMultiTfAnswers(updated);
    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: updated };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: updated }));

    const allPartsDone = (currentQ.parts || []).every((p, idx) => {
      const pid = p.id || String.fromCharCode(65 + idx);
      return updated[pid] !== undefined && updated[pid] !== null && updated[pid] !== '';
    });
    if (allPartsDone) {
      markQuestionCompleted(currentQ.id);
    }

    setAnsweredState({
      isCorrect: isPartCorrect,
      isPartStep: true,
      answeredPartId: partId
    });

    if (isPartCorrect) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 150;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 35, spread: 50, origin: { y: 0.7 } });
      } catch (e) { }
    } else {
      playSound(false);
      recordOutcome(false);
    }

    if (partTransitionTimerRef.current) clearTimeout(partTransitionTimerRef.current);
    partTransitionTimerRef.current = setTimeout(() => {
      partTransitionTimerRef.current = null;
      handleNextPartOrQuestion(allPartsDone);
    }, allPartsDone ? 1800 : 1500);
  };

  // -------------------------------------------------------------
  // XỬ LÝ DẠNG ĐOẠN VĂN: PHẦN CON ĐIỀN VÀO CHỖ TRỐNG
  // -------------------------------------------------------------
  const handleSelectFillBlankPart = (partId, textVal) => {
    if (answeredState || !textVal || !textVal.trim()) return;
    if (multiTfAnswers[partId] !== undefined && multiTfAnswers[partId] !== '') return;

    const partObj = (currentQ.parts || []).find(p => p.id === partId);
    if (!partObj) return;

    const { isCorrect: isPartCorrect, expectedDisplay } = evaluatePartResult(partObj, textVal.trim());

    const updated = {
      ...multiTfAnswers,
      [partId]: textVal.trim()
    };
    setMultiTfAnswers(updated);
    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: updated };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: updated }));

    const allPartsDone = (currentQ.parts || []).every((p, idx) => {
      const pid = p.id || String.fromCharCode(65 + idx);
      return updated[pid] !== undefined && updated[pid] !== null && updated[pid] !== '';
    });
    if (allPartsDone) {
      markQuestionCompleted(currentQ.id);
    }

    setAnsweredState({
      isCorrect: isPartCorrect,
      isPartStep: true,
      answeredPartId: partId,
      correctWord: expectedDisplay
    });

    if (isPartCorrect) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 150;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 35, spread: 50, origin: { y: 0.7 } });
      } catch (e) { }
    } else {
      playSound(false);
      recordOutcome(false);
    }

    if (partTransitionTimerRef.current) clearTimeout(partTransitionTimerRef.current);
    partTransitionTimerRef.current = setTimeout(() => {
      partTransitionTimerRef.current = null;
      setPartInputText('');
      handleNextPartOrQuestion(allPartsDone);
    }, allPartsDone ? 1800 : 1500);
  };

  // Sau khi chấm xong 1 ý: nếu đã làm đủ tất cả các ý -> sang câu hỏi tiếp theo; nếu còn ý chưa làm -> quay về danh sách các ý bên phải
  const handleNextPartOrQuestion = (allDone = false) => {
    setPartInputText('');
    setAnsweredState(null);
    if (allDone) {
      markQuestionCompleted(currentQ.id);
      handleNext();
    } else {
      setActivePartId(null);
    }
  };

  // -------------------------------------------------------------
  // XỬ LÝ DẠNG PHÂN LOẠI (HỖ TRỢ ĐÁP ÁN GÂY NHIỄU & CỘT MÀU SẮC)
  // -------------------------------------------------------------
  const evaluateCategorize = (assignments) => {
    const cats = currentQ.categories || [];
    const allItems = currentQ.items || [];
    const distractorTexts = (currentQ.distractors || []).map(d => normalizeComparableText(typeof d === 'string' ? d : (d.text || '')));

    // 1. Kiểm tra tất cả mục hợp lệ (không phải gây nhiễu): Phải nằm đúng cột của nó
    const validItems = allItems.filter(it => !it.isDistractor && it.categoryId && it.categoryId !== 'distractor');
    const allValidMatch = validItems.every(it => {
      const targetColId = it.categoryId || it.targetCategory;
      const targetCol = assignments[targetColId] || [];
      return targetCol.some(cItem => cItem.id === it.id || normalizeComparableText(cItem.text) === normalizeComparableText(it.text));
    });

    // 2. Kiểm tra xem có mục gây nhiễu nào bị xếp vào BẤT KỲ cột nào không
    let hasDistractorInColumn = false;
    Object.values(assignments).forEach(colItems => {
      (colItems || []).forEach(cItem => {
        if (cItem.isDistractor || !cItem.categoryId || cItem.categoryId === 'distractor' || distractorTexts.includes(normalizeComparableText(cItem.text))) {
          hasDistractorInColumn = true;
        }
      });
    });

    // 3. Kiểm tra xem có mục của cột này bị xếp sang cột khác không
    let hasWrongPlacement = false;
    cats.forEach(cat => {
      const colItems = assignments[cat.id] || [];
      colItems.forEach(cItem => {
        const orig = allItems.find(it => it.id === cItem.id || normalizeComparableText(it.text) === normalizeComparableText(cItem.text));
        if (orig && orig.categoryId && orig.categoryId !== cat.id) {
          hasWrongPlacement = true;
        }
      });
    });

    return allValidMatch && !hasDistractorInColumn && !hasWrongPlacement;
  };

  const handleDropIntoCategory = (catId, item) => {
    if (!item || answeredState) return;
    const remainingUnassigned = unassignedItems.filter(i => i.id !== item.id);
    setUnassignedItems(remainingUnassigned);

    const nextColumnAssignments = {
      ...columnAssignments,
      [catId]: [...(columnAssignments[catId] || []), item]
    };
    setColumnAssignments(nextColumnAssignments);
    setDraggedItem(null);
    setSelectedCategorizeItem(null);
  };

  const handleSubmitCategorize = () => {
    if (answeredState) return;
    clearSubmitTimers();
    const isAllMatch = evaluateCategorize(columnAssignments);

    // Lưu đúng bài làm thực tế của học sinh vào selectedAnswers (không bị ghi đè bởi bước tự sửa hiển thị)
    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: columnAssignments };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: columnAssignments }));
    markQuestionCompleted(currentQ.id);
    setAnsweredState({ isCorrect: isAllMatch });

    if (isAllMatch) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 600;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch (e) { }

      const tNext = setTimeout(() => {
        handleNext();
      }, 2000);
      submitTimersRef.current.push(tNext);
      return;
    }

    playSound(false);
    recordOutcome(false);

    // Trường hợp có ý sai:
    // 1. Hiện xanh/đỏ tại vị trí học sinh vừa xếp trong ~1 giây
    // 2. Sau đó bay mượt (FLIP) các thẻ sai & thẻ bỏ sót về đúng cột, trả thẻ gây nhiễu về khung dưới
    const snapshotAssignments = columnAssignments;
    const snapshotUnassigned = unassignedItems;

    const tMove = setTimeout(() => {
      const cats = currentQ.categories || [];
      const validCatIds = new Set(cats.map(c => c.id));
      const distractorTexts = (currentQ.distractors || [])
        .map(d => normalizeComparableText(typeof d === 'string' ? d : (d?.text || '')))
        .filter(Boolean);

      const userPlacedCatByItemId = {};
      const allActiveItems = [];
      const seenItemIds = new Set();

      Object.entries(snapshotAssignments).forEach(([cId, arr]) => {
        (arr || []).forEach(it => {
          if (it && !seenItemIds.has(it.id)) {
            seenItemIds.add(it.id);
            userPlacedCatByItemId[it.id] = cId;
            allActiveItems.push(it);
          }
        });
      });

      (snapshotUnassigned || []).forEach(it => {
        if (it && !seenItemIds.has(it.id)) {
          seenItemIds.add(it.id);
          allActiveItems.push(it);
        }
      });

      const correctedCols = {};
      cats.forEach(c => { correctedCols[c.id] = []; });
      const correctedDistractors = [];
      const userCorrectIds = [];
      const autoMovedIds = [];
      const returnedDistractorIds = [];

      // Phân loại thẻ: ưu tiên giữ các thẻ học sinh tự xếp đúng nằm trên, thẻ tự di chuyển sửa lại nằm kế tiếp
      const pendingAutoMoveByCat = {};
      cats.forEach(c => { pendingAutoMoveByCat[c.id] = []; });

      allActiveItems.forEach(item => {
        const itemNormText = normalizeComparableText(item.text);
        const orig = (currentQ.items || []).find(
          it => it.id === item.id || normalizeComparableText(it.text) === itemNormText
        );
        const rawCatId = orig ? (orig.categoryId || orig.targetCategory) : (item.categoryId || item.targetCategory);
        const isDist = Boolean(
          item.isDistractor ||
          orig?.isDistractor ||
          !rawCatId ||
          rawCatId === 'distractor' ||
          !validCatIds.has(rawCatId) ||
          distractorTexts.includes(itemNormText)
        );

        const placedCatId = userPlacedCatByItemId[item.id] || null;

        if (isDist) {
          correctedDistractors.push(item);
          if (placedCatId) {
            returnedDistractorIds.push(item.id);
          }
        } else if (placedCatId === rawCatId) {
          correctedCols[rawCatId].push(item);
          userCorrectIds.push(item.id);
        } else {
          pendingAutoMoveByCat[rawCatId].push(item);
          autoMovedIds.push(item.id);
        }
      });

      cats.forEach(c => {
        correctedCols[c.id] = [...correctedCols[c.id], ...pendingAutoMoveByCat[c.id]];
      });

      captureFlipPositions();
      setIsAnimatingAutoCorrect(true);
      setColumnAssignments(correctedCols);
      setUnassignedItems(correctedDistractors);
      setAutoCorrectionState({
        type: 'categorize',
        userCorrectIds,
        autoMovedIds,
        returnedDistractorIds
      });

      const tEndAnim = setTimeout(() => {
        setIsAnimatingAutoCorrect(false);
      }, 750);
      submitTimersRef.current.push(tEndAnim);
    }, 1000);

    // Sau khi bay xong (~680ms), giữ thêm ~1.8 giây để học sinh quan sát đáp án đúng rồi chuyển câu
    const tNext = setTimeout(() => {
      handleNext();
    }, 3480);

    submitTimersRef.current.push(tMove, tNext);
  };

  const handleReturnToOptions = (catId, item) => {
    if (answeredState) return;
    setColumnAssignments(prev => ({
      ...prev,
      [catId]: prev[catId].filter(i => i.id !== item.id)
    }));
    setUnassignedItems(prev => [...prev, item]);
  };

  // -------------------------------------------------------------
  // XỬ LÝ DẠNG KÉO THẢ KHỚP CÂU
  // -------------------------------------------------------------
  const handleDropIntoSlot = (slotId, item) => {
    if (!item || answeredState) return;

    const normalizedAll = getNormalizedDragDropPool(currentQ);

    const itemId = item.id || item.text;
    if (!itemId) return;

    const nextSlots = { ...sentenceSlots };
    const existingItemId = nextSlots[slotId];

    if (existingItemId === itemId) return;

    const sourceSlotId = Object.keys(nextSlots).find(id => id !== slotId && nextSlots[id] === itemId);

    if (sourceSlotId) {
      if (existingItemId) {
        // Hoán đổi hai thẻ thay vì để một thẻ xuất hiện ở hai ô.
        nextSlots[sourceSlotId] = existingItemId;
      } else {
        delete nextSlots[sourceSlotId];
      }
    }

    nextSlots[slotId] = itemId;

    const assignedItemIds = new Set(Object.values(nextSlots).filter(Boolean));
    setSentenceSlots(nextSlots);
    setAvailableDropItems(normalizedAll.filter(d => {
      const id = d.id || d.text;
      return !assignedItemIds.has(id);
    }));
    setDraggedItem(null);
    setSelectedDropItem(null);
  };

  const handleSubmitDragDrop = () => {
    if (answeredState) return;
    clearSubmitTimers();
    const sentences = currentQ.sentences || [];
    const pool = getNormalizedDragDropPool(currentQ);

    const isAllCorrect = sentences.length > 0 && sentences.every(s => {
      const slotVal = sentenceSlots[s.id];
      const itemObj = pool.find(p => p.id === slotVal) || (slotVal ? { text: slotVal } : null);
      const userChoice = normalizeComparableText(itemObj?.text || '');
      const correctChoice = normalizeComparableText(s.correctWord || s.correctItemId || s.correctAnswer || '');
      return userChoice.length > 0 && userChoice === correctChoice;
    });

    // Lưu giá trị văn bản thực tế học sinh đã chọn cho từng ô để chấm điểm chuẩn xác ở ExamResult
    const savedSlotsForEval = {};
    Object.entries(sentenceSlots).forEach(([sId, val]) => {
      const matched = pool.find(p => p.id === val);
      savedSlotsForEval[sId] = matched ? matched.text : val;
    });

    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: savedSlotsForEval };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: savedSlotsForEval }));
    markQuestionCompleted(currentQ.id);
    setAnsweredState({ isCorrect: isAllCorrect });

    if (isAllCorrect) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 600;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch (e) { }

      const tNext = setTimeout(() => {
        handleNext();
      }, 2000);
      submitTimersRef.current.push(tNext);
      return;
    }

    playSound(false);
    recordOutcome(false);

    // Trường hợp có ý sai:
    // 1. Hiện xanh/đỏ tại vị trí học sinh vừa ghép trong ~1 giây
    // 2. Sau đó bay mượt (FLIP) các thẻ về đúng ô trống tương ứng, trả thẻ gây nhiễu về khung dưới
    const snapshotSlots = { ...sentenceSlots };

    const tMove = setTimeout(() => {
      const currentPool = [...pool];
      const usedPoolIds = new Set();
      const correctedSlots = {};
      const userCorrectSlotIds = [];
      const autoMovedSlotIds = [];

      // Ghi nhận các thẻ từng bị học sinh đặt vào ô trống nhưng bị sai (để đánh dấu nếu nó là từ gây nhiễu bay về dưới)
      const previouslyPlacedPoolIds = new Set(Object.values(snapshotSlots).filter(Boolean));

      // Lượt 1: Giữ nguyên đúng thẻ ở các ô học sinh đã tự làm ĐÚNG
      sentences.forEach(s => {
        const slotVal = snapshotSlots[s.id];
        if (!slotVal) return;
        const itemObj = currentPool.find(p => p.id === slotVal);
        const userText = normalizeComparableText(itemObj?.text || slotVal);
        const expectedText = normalizeComparableText(s.correctWord || s.correctItemId || s.correctAnswer || '');
        if (userText && userText === expectedText) {
          const chosenId = itemObj ? itemObj.id : slotVal;
          correctedSlots[s.id] = chosenId;
          usedPoolIds.add(chosenId);
          userCorrectSlotIds.push(s.id);
        }
      });

      // Lượt 2: Đưa thẻ đúng (từ ô bị đặt nhầm hoặc từ khung dưới) bay về các ô còn sai / bỏ trống
      sentences.forEach(s => {
        if (userCorrectSlotIds.includes(s.id)) return;
        const expectedRaw = String(s.correctWord || s.correctItemId || s.correctAnswer || '').trim();
        const expectedNorm = normalizeComparableText(expectedRaw);

        let targetItem = currentPool.find(
          p => !usedPoolIds.has(p.id) && (normalizeComparableText(p.text) === expectedNorm || normalizeComparableText(p.id) === expectedNorm)
        );

        if (!targetItem && expectedRaw) {
          targetItem = { id: `auto-slot-${s.id}`, text: expectedRaw };
          currentPool.push(targetItem);
        }

        if (targetItem) {
          correctedSlots[s.id] = targetItem.id;
          usedPoolIds.add(targetItem.id);
          autoMovedSlotIds.push(s.id);
        }
      });

      // Các thẻ còn dư (từ gây nhiễu) nằm ở khung từ khóa bên dưới
      const remainingPool = currentPool.filter(p => !usedPoolIds.has(p.id));
      const returnedDistractorIds = remainingPool
        .filter(p => previouslyPlacedPoolIds.has(p.id))
        .map(p => p.id);

      captureFlipPositions();
      setIsAnimatingAutoCorrect(true);
      setSentenceSlots(correctedSlots);
      setAvailableDropItems(remainingPool);
      setAutoCorrectionState({
        type: 'drag_drop',
        userCorrectSlotIds,
        autoMovedSlotIds,
        returnedDistractorIds
      });

      const tEndAnim = setTimeout(() => {
        setIsAnimatingAutoCorrect(false);
      }, 750);
      submitTimersRef.current.push(tEndAnim);
    }, 1000);

    // Sau khi bay xong (~680ms), giữ thêm ~1.8 giây để học sinh quan sát đáp án đúng rồi chuyển câu
    const tNext = setTimeout(() => {
      handleNext();
    }, 3480);

    submitTimersRef.current.push(tMove, tNext);
  };

  const handleRemoveFromSlot = (slotId) => {
    if (answeredState) return;
    const itemId = sentenceSlots[slotId];
    if (!itemId) return;
    const normalizedAll = getNormalizedDragDropPool(currentQ);
    const itemObj = normalizedAll.find(d => (d.id || d.text) === itemId) || { id: itemId, text: itemId };
    setAvailableDropItems(prev => [...prev, itemObj]);
    setSentenceSlots(prev => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  // -------------------------------------------------------------
  // XỬ LÝ TRẮC NGHIỆM 4 ĐÁP ÁN (HỖ TRỢ CẢ 1 ĐÁP ÁN VÀ NHIỀU ĐÁP ÁN)
  // -------------------------------------------------------------
  const handleSelectOption = (optId) => {
    if (answeredState) return;

    // NẾU LÀ CÂU TRẮC NGHIỆM NHIỀU ĐÁP ÁN (currentQ.type === 'multiple')
    if (currentQ.type === 'multiple') {
      const isAlready = multiSelectedOpts.includes(optId);
      const nextList = isAlready
        ? multiSelectedOpts.filter(id => id !== optId)
        : [...multiSelectedOpts, optId];

      setMultiSelectedOpts(nextList);
      return;
    }

    // CÂU TRẮC NGHIỆM ĐƠN (1 ĐÁP ÁN ĐÚNG)
    const isCorrect = Array.isArray(currentQ.correctAnswer)
      ? currentQ.correctAnswer.includes(optId)
      : currentQ.correctAnswer === optId;

    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: optId };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: optId }));
    markQuestionCompleted(currentQ.id);
    setAnsweredState({ selectedOptId: optId, isCorrect });

    if (isCorrect) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 600;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch (e) { }
    } else {
      playSound(false);
      recordOutcome(false);
    }

    // Tự động chuyển câu sau 2 giây
    setTimeout(() => {
      // Khi đã làm xong câu này, nếu nó từng nằm trong danh sách bỏ qua thì bỏ nó ra
      setSkippedQuestionIds(prev => prev.filter(id => id !== currentQ.id));
      handleNext();
    }, 2000);
  };

  // Nộp câu trắc nghiệm nhiều đáp án
  const handleSubmitMultipleChoice = () => {
    if (multiSelectedOpts.length === 0 || answeredState) return;

    const correctList = [...(currentQ.correctAnswer || [])].sort();
    const userList = [...multiSelectedOpts].sort();
    const isAllMatch = JSON.stringify(correctList) === JSON.stringify(userList);

    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: multiSelectedOpts };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: multiSelectedOpts }));
    markQuestionCompleted(currentQ.id);
    setAnsweredState({
      isCorrect: isAllMatch,
      isMultiple: true,
      selectedList: multiSelectedOpts,
      correctList
    });

    if (isAllMatch) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 600;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch (e) { }
    } else {
      playSound(false);
      recordOutcome(false);
    }

    setTimeout(() => {
      setSkippedQuestionIds(prev => prev.filter(id => id !== currentQ.id));
      handleNext();
    }, 2000);
  };

  // Lắng nghe phím tắt bàn phím:
  // - Phím số 1, 2, 3, 4... để chọn đáp án cho câu 1 đáp án & nhiều đáp án
  // - Phím Enter để nộp đáp án cho câu nhiều đáp án, Phân loại cột và Kéo thả
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (answeredState || showSkippedModal || showExitConfirm || showResumeModal || showApiKeyModal) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeEl?.isContentEditable) {
        return;
      }

      const isChoiceQuestion = !currentQ?.type || currentQ.type === 'single' || currentQ.type === 'multiple';

      // 1. Nhấn phím số 1..9 (hàng phím số hoặc Numpad) để chọn/bỏ chọn đáp án theo thứ tự hiển thị
      if (isChoiceQuestion && /^[1-9]$/.test(e.key)) {
        const optIdx = parseInt(e.key, 10) - 1;
        const opts = currentQ?.options || [];
        if (optIdx >= 0 && optIdx < opts.length) {
          e.preventDefault();
          handleSelectOption(opts[optIdx].id);
        }
        return;
      }

      // 2. Nhấn phím Enter để gửi câu trả lời
      if (e.key === 'Enter') {
        if (currentQ?.type === 'multiple') {
          if (multiSelectedOpts.length > 0) {
            e.preventDefault();
            handleSubmitMultipleChoice();
          }
        } else if (currentQ?.type === 'categorize') {
          const hasAssigned = Object.values(columnAssignments).some(arr => arr && arr.length > 0);
          if (hasAssigned) {
            e.preventDefault();
            handleSubmitCategorize();
          }
        } else if (currentQ?.type === 'drag_drop') {
          const hasSlotFilled = Object.keys(sentenceSlots).length > 0;
          if (hasSlotFilled) {
            e.preventDefault();
            handleSubmitDragDrop();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    answeredState,
    showSkippedModal,
    showExitConfirm,
    showResumeModal,
    showApiKeyModal,
    currentQ,
    multiSelectedOpts,
    columnAssignments,
    sentenceSlots
  ]);

  // Kiểm tra 1 câu hỏi đã được hoàn thành trọn vẹn hay chưa (cho tất cả 7 dạng)
  const isQuestionCompleted = (q, ansMap = selectedAnswersRef.current) => {
    if (!q || !ansMap) return false;
    const ans = ansMap[q.id];
    if (ans === undefined || ans === null) return false;

    if (q.type === 'true_false_multi' || q.type === 'true_false') {
      const parts = q.parts || [];
      if (parts.length === 0) return Boolean(ans);
      if (typeof ans !== 'object') return false;
      return parts.every((p, idx) => {
        const pid = p.id || String.fromCharCode(65 + idx);
        return ans[pid] !== undefined && ans[pid] !== null && ans[pid] !== '';
      });
    }
    if (q.type === 'multiple') {
      return Array.isArray(ans) && ans.length > 0;
    }
    if (q.type === 'categorize') {
      return typeof ans === 'object' && Object.values(ans).some(arr => Array.isArray(arr) && arr.length > 0);
    }
    if (q.type === 'drag_drop') {
      return typeof ans === 'object' && Object.keys(ans).length > 0;
    }
    if (q.type === 'short_answer' || q.type === 'fill_blank') {
      if (q.blanks && q.blanks.length > 0) {
        return typeof ans === 'object' && q.blanks.every(b => String(ans[b.id] || '').trim().length > 0);
      }
      return String(ans).trim().length > 0;
    }
    if (q.type === 'essay') {
      if (typeof ans === 'object') return String(ans.text || '').trim().length > 0;
      return String(ans).trim().length > 0;
    }
    return String(ans).trim().length > 0;
  };

  // Danh sách ID câu hỏi đã bỏ qua thực tế còn chưa hoàn thành
  const activeSkippedIds = skippedQuestionIds.filter(qId => {
    if (isRetryRound && retriedDoneIds.includes(qId)) return false;
    const q = questions.find(item => item.id === qId);
    return q && !isQuestionCompleted(q, selectedAnswers);
  });

  // Lấy danh sách ID các câu sai trong vòng làm lại còn chưa được làm lại
  const getPendingRetryIds = (ansMap = selectedAnswersRef.current) => {
    return retryQueueIdsRef.current.filter(id => {
      if (retriedDoneIdsRef.current.includes(id)) return false;
      const q = questions.find(item => item.id === id);
      return q && !isQuestionCompleted(q, ansMap);
    });
  };

  const submitFinalExam = () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;

    const elapsedSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const finalAnswers = { ...selectedAnswersRef.current };

    // Nếu đang ở vòng làm lại câu sai mà học sinh bấm nộp bài sớm (chưa làm lại một số câu),
    // khôi phục lại đáp án lượt 1 của các câu chưa làm lại đó để không bị mất dữ liệu cũ
    if (isRetryRoundRef.current && backupWrongAnswersRef.current) {
      Object.entries(backupWrongAnswersRef.current).forEach(([qId, oldAns]) => {
        const qObj = questions.find(q => String(q.id) === String(qId));
        const key = qObj ? qObj.id : qId;
        if (!qObj || !isQuestionCompleted(qObj, finalAnswers)) {
          if (finalAnswers[key] === undefined || (qObj && (qObj.type === 'true_false_multi' || qObj.type === 'true_false'))) {
            finalAnswers[key] = oldAns;
          }
        }
      });
    }

    selectedAnswersRef.current = finalAnswers;

    saveExamProgress(currentUser, exam.id, {
      currentIdx: 0,
      selectedAnswers: finalAnswers,
      skippedQuestionIds: [],
      isRetryRound: false,
      retryQueueIds: [],
      retriedDoneIds: [],
      backupWrongAnswers: {},
      score: scoreRef.current || score,
      streak: maxStreakRef.current || streak,
      maxStreak: maxStreakRef.current || maxStreak,
      answeredCount: Object.keys(finalAnswers).length,
      totalQuestions: questions.length,
      percent: 100,
      completed: true
    });
    onSubmitExam({
      exam,
      questions,
      selectedAnswers: finalAnswers,
      score: scoreRef.current || score,
      streak: maxStreakRef.current || streak,
      timeSpent: elapsedSeconds,
      warnings: 0
    });
  };

  // Kiểm tra khi kết thúc lượt 1: nếu đề bật "Làm lại câu sai" và có câu sai -> tự động vào vòng làm lại (tối đa 1 lần/câu)
  const startRetryRoundIfNeededOrSubmit = () => {
    if (!exam?.retryWrongAnswers || isRetryRoundRef.current) {
      submitFinalExam();
      return;
    }

    const evaluation = evaluateUserAnswers(questions, selectedAnswersRef.current);
    const wrongQuestions = (evaluation.evaluatedQuestions || []).filter(eq => !eq.isCorrect);

    if (wrongQuestions.length === 0) {
      submitFinalExam();
      return;
    }

    const wrongIds = wrongQuestions.map(wq => wq.id);
    const nextSelected = { ...selectedAnswersRef.current };
    const backupMap = {};

    wrongQuestions.forEach(wq => {
      if (nextSelected[wq.id] !== undefined) {
        backupMap[wq.id] = nextSelected[wq.id];
      }

      // Với câu Đoạn văn (true_false_multi / true_false): giữ lại các ý đã đúng ở lượt 1, chỉ làm lại 1 lần các ý bị sai
      if ((wq.type === 'true_false_multi' || wq.type === 'true_false') && Array.isArray(wq.parts) && wq.parts.length > 0) {
        const prevSub = (nextSelected[wq.id] && typeof nextSelected[wq.id] === 'object') ? nextSelected[wq.id] : {};
        const keptCorrectParts = {};
        wq.parts.forEach((part, idx) => {
          const pid = part.id || String.fromCharCode(65 + idx);
          const res = evaluatePartResult(part, prevSub[pid]);
          if (res.answered && res.isCorrect) {
            keptCorrectParts[pid] = prevSub[pid];
          }
        });
        if (Object.keys(keptCorrectParts).length > 0 && Object.keys(keptCorrectParts).length < wq.parts.length) {
          nextSelected[wq.id] = keptCorrectParts;
        } else {
          delete nextSelected[wq.id];
        }
      } else {
        delete nextSelected[wq.id];
      }
    });

    backupWrongAnswersRef.current = backupMap;
    setBackupWrongAnswers(backupMap);

    selectedAnswersRef.current = nextSelected;
    setSelectedAnswers(nextSelected);

    skippedIdsRef.current = [];
    setSkippedQuestionIds([]);

    retryQueueIdsRef.current = wrongIds;
    setRetryQueueIds(wrongIds);

    retriedDoneIdsRef.current = [];
    setRetriedDoneIds([]);

    isRetryRoundRef.current = true;
    setIsRetryRound(true);
    setRetryRoundStep(prev => prev + 1);

    const firstWrongIdx = questions.findIndex(q => q.id === wrongIds[0]);
    setSlideDirection('next');
    setCurrentIdx(firstWrongIdx !== -1 ? firstWrongIdx : 0);
  };

  // -------------------------------------------------------------
  // XỬ LÝ BỎ QUA CÂU HỎI VÀ ĐƯA VÀO DANH SÁCH BỎ QUA
  // -------------------------------------------------------------
  const handleSkipQuestion = () => {
    if (!skippedIdsRef.current.includes(currentQ.id)) {
      const nextSkipped = [...skippedIdsRef.current, currentQ.id];
      skippedIdsRef.current = nextSkipped;
      setSkippedQuestionIds(nextSkipped);
    }

    setSlideDirection('next');

    // Trường hợp đang trong Vòng Làm lại câu sai: chỉ duyệt trong các câu sai chưa làm lại
    if (isRetryRoundRef.current) {
      const pendingIds = getPendingRetryIds();
      let nextRetryIdx = -1;

      for (let i = currentIdx + 1; i < questions.length; i++) {
        const qId = questions[i].id;
        if (pendingIds.includes(qId) && !skippedIdsRef.current.includes(qId)) {
          nextRetryIdx = i;
          break;
        }
      }

      if (nextRetryIdx === -1) {
        for (let i = 0; i < currentIdx; i++) {
          const qId = questions[i].id;
          if (pendingIds.includes(qId) && !skippedIdsRef.current.includes(qId)) {
            nextRetryIdx = i;
            break;
          }
        }
      }

      if (nextRetryIdx !== -1) {
        setCurrentIdx(nextRetryIdx);
        return;
      }

      if (pendingIds.length > 0) {
        setShowSkippedModal(true);
      } else {
        submitFinalExam();
      }
      return;
    }

    // Tìm câu tiếp theo phía sau chưa hoàn thành (Lượt 1)
    let nextUnansweredIdx = -1;
    for (let i = currentIdx + 1; i < questions.length; i++) {
      if (!isQuestionCompleted(questions[i], selectedAnswersRef.current)) {
        nextUnansweredIdx = i;
        break;
      }
    }

    if (nextUnansweredIdx !== -1) {
      setCurrentIdx(nextUnansweredIdx);
      return;
    }

    // Nếu đã ở cuối đề mà vẫn còn câu bỏ qua chưa làm -> mở danh sách câu bỏ qua để chọn làm lại hoặc tiếp tục
    const remainingSkipped = skippedIdsRef.current.filter(id => {
      const q = questions.find(item => item.id === id);
      return q && !isQuestionCompleted(q, selectedAnswersRef.current);
    });

    if (remainingSkipped.length > 0) {
      setShowSkippedModal(true);
    } else {
      startRetryRoundIfNeededOrSubmit();
    }
  };

  // Nhảy trực tiếp tới câu đã bỏ qua để làm lại
  const handleJumpToQuestion = (targetIdx) => {
    setCurrentIdx(targetIdx);
    setShowSkippedModal(false);
  };

  // -------------------------------------------------------------
  // XỬ LÝ ĐIỀN VÀO CHỖ TRỐNG (CẢ GÕ TỰ DO VÀ KIỂU ĐỤC LỖ)
  // -------------------------------------------------------------
  const handleShortAnswerSubmit = (e) => {
    if (e) e.preventDefault();
    if (answeredState) return;

    // Trường hợp câu đục lỗ nhiều vị trí (blanks: [{ id: 1, correctAnswer: '...' }])
    if (currentQ.blanks && currentQ.blanks.length > 0) {
      const isAllFilled = currentQ.blanks.every(b => (clozeAnswers[b.id] || '').trim().length > 0);
      if (!isAllFilled) return;

      const isAllCorrect = currentQ.blanks.every(b => {
        const val = (clozeAnswers[b.id] || '').trim().toLowerCase();
        const accepted = Array.isArray(b.correctAnswer)
          ? b.correctAnswer.map(c => c.toLowerCase().trim())
          : [String(b.correctAnswer || '').toLowerCase().trim()];
        return accepted.includes(val);
      });

      selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: clozeAnswers };
      setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: clozeAnswers }));
      markQuestionCompleted(currentQ.id);
      setAnsweredState({ isCorrect: isAllCorrect, clozeAnswers });

      if (isAllCorrect) {
        playSound(true);
        recordOutcome(true);
        setScore(prev => {
          const next = prev + 600;
          scoreRef.current = next;
          return next;
        });
        try {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        } catch (err) { }
      } else {
        playSound(false);
        recordOutcome(false);
      }

      setTimeout(() => {
        handleNext();
      }, 2000);
      return;
    }

    // Trường hợp gõ đơn thông thường
    if (!shortInputText.trim()) return;

    const userVal = shortInputText.trim().toLowerCase();
    const correctAnswers = Array.isArray(currentQ.correctAnswer)
      ? currentQ.correctAnswer.map(c => c.toString().trim().toLowerCase())
      : [currentQ.correctAnswer.toString().trim().toLowerCase()];

    const isCorrect = correctAnswers.some(ans => ans === userVal);

    selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: shortInputText };
    setSelectedAnswers(prev => ({ ...prev, [currentQ.id]: shortInputText }));
    markQuestionCompleted(currentQ.id);
    setAnsweredState({ isCorrect, userAnswer: shortInputText });

    if (isCorrect) {
      playSound(true);
      recordOutcome(true);
      setScore(prev => {
        const next = prev + 600;
        scoreRef.current = next;
        return next;
      });
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch (err) { }
    } else {
      playSound(false);
      recordOutcome(false);
    }

    setTimeout(() => {
      setSkippedQuestionIds(prev => prev.filter(id => id !== currentQ.id));
      handleNext();
    }, 2000);
  };

  // -------------------------------------------------------------
  // XỬ LÝ NỘP CÂU HỎI TỰ LUẬN CHẤM BẰNG GEMINI 2.5 FLASH
  // -------------------------------------------------------------
  const handleGradeEssayWithAI = async () => {
    if (!essayAnswer.trim() || isGradingEssay || answeredState) return;

    setIsGradingEssay(true);
    try {
      const result = await gradeEssayWithGemini({
        question: stripRichText(currentQ.question),
        essayAnswer,
        rubric: currentQ.rubric || currentQ.criteria || '',
        sampleAnswer: currentQ.sampleAnswer || currentQ.correctAnswer || '',
        maxScore: currentQ.maxScore || 10
      });

      const essayData = {
        text: essayAnswer,
        aiResult: result
      };
      setEssayAiResult(result);
      selectedAnswersRef.current = { ...selectedAnswersRef.current, [currentQ.id]: essayData };
      setSelectedAnswers(prev => ({
        ...prev,
        [currentQ.id]: essayData
      }));
      markQuestionCompleted(currentQ.id);

      const isPass = result.score >= ((currentQ.maxScore || 10) * 0.5);
      setAnsweredState({
        isCorrect: isPass,
        isEssay: true,
        score: result.score,
        maxScore: result.maxScore || 10,
        feedback: result.feedback
      });

      if (isPass) {
        playSound(true);
        recordOutcome(true);
        const pts = Math.round((result.score / (currentQ.maxScore || 10)) * 600);
        setScore(prev => {
          const next = prev + pts;
          scoreRef.current = next;
          return next;
        });
        try {
          confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
        } catch (err) { }
      } else {
        playSound(false);
        recordOutcome(false);
      }

      // Tự động chuyển câu sau 2 giây cho dạng tự luận
      setTimeout(() => {
        setSkippedQuestionIds(prev => prev.filter(id => id !== currentQ.id));
        handleNext();
      }, 2000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGradingEssay(false);
    }
  };

  const handleNext = () => {
    setSlideDirection('next');

    // TRƯỜNG HỢP ĐANG TRONG VÒNG LÀM LẠI CÂU SAI (MỖI CÂU TỐI ĐA 1 LẦN DUY NHẤT)
    if (isRetryRoundRef.current) {
      const pendingIds = getPendingRetryIds();
      if (pendingIds.length === 0) {
        submitFinalExam();
        return;
      }

      // Ưu tiên câu sai tiếp theo phía sau chưa bấm bỏ qua
      let nextRetryIdx = -1;
      for (let i = currentIdx + 1; i < questions.length; i++) {
        const qId = questions[i].id;
        if (pendingIds.includes(qId) && !skippedIdsRef.current.includes(qId)) {
          nextRetryIdx = i;
          break;
        }
      }

      if (nextRetryIdx !== -1) {
        setCurrentIdx(nextRetryIdx);
        return;
      }

      // Tiếp theo tìm câu bất kỳ trong danh sách cần làm lại chưa bấm bỏ qua, hoặc quay lại câu từng bỏ qua trong vòng này
      const firstNotSkippedId = pendingIds.find(id => !skippedIdsRef.current.includes(id));
      const targetId = firstNotSkippedId !== undefined ? firstNotSkippedId : pendingIds[0];
      const targetIdx = questions.findIndex(q => q.id === targetId);
      if (targetIdx !== -1) {
        setCurrentIdx(targetIdx);
        return;
      }

      submitFinalExam();
      return;
    }

    // 1. Tìm câu tiếp theo phía sau chưa hoàn thành (giúp khi làm lại câu bỏ qua không bị nhảy vào các câu đã làm rồi)
    let nextUnansweredIdx = -1;
    for (let i = currentIdx + 1; i < questions.length; i++) {
      if (!isQuestionCompleted(questions[i], selectedAnswersRef.current)) {
        nextUnansweredIdx = i;
        break;
      }
    }

    if (nextUnansweredIdx !== -1) {
      setCurrentIdx(nextUnansweredIdx);
      return;
    }

    // 2. Nếu từ vị trí hiện tại tới cuối đề đã làm xong, kiểm tra còn câu nào đã bỏ qua trước đó chưa làm không
    const remainingSkippedId = skippedIdsRef.current.find(id => {
      const q = questions.find(item => item.id === id);
      return q && !isQuestionCompleted(q, selectedAnswersRef.current);
    });

    if (remainingSkippedId !== undefined) {
      const targetIdx = questions.findIndex(q => q.id === remainingSkippedId);
      if (targetIdx !== -1) {
        setCurrentIdx(targetIdx);
        return;
      }
    }

    // 3. Đã hoàn thành toàn bộ các câu hỏi lượt 1 -> Vào vòng làm lại câu sai (nếu bật) hoặc Nộp bài
    startRetryRoundIfNeededOrSubmit();
  };

  const handlePrev = () => {
    setSlideDirection('prev');
    if (currentIdx > 0) {
      setCurrentIdx(prev => prev - 1);
    }
  };

  // Lấy dữ liệu phần đang kích hoạt cho câu hỏi Đoạn văn (activePartId === null -> đang ở màn hình danh sách các ý)
  const activePartIndex = activePartId !== null
    ? (currentQ.parts || []).findIndex(p => p.id === activePartId)
    : -1;
  const activePartObj = activePartIndex !== -1 ? (currentQ.parts || [])[activePartIndex] : null;

  // Kiểm tra xem câu hiện tại đã hoàn thành hay chưa
  const hasAnsweredCurrent = Boolean(
    answeredState ||
    selectedAnswers[currentQ.id] ||
    ((currentQ.type === 'true_false_multi' || currentQ.type === 'true_false') && Object.keys(multiTfAnswers).length >= (currentQ.parts || []).length) ||
    (currentQ.type === 'categorize' && (unassignedItems.length === 0 || Object.values(columnAssignments).some(arr => arr && arr.length > 0))) ||
    (currentQ.type === 'drag_drop' && Object.keys(sentenceSlots).length >= (currentQ.sentences || []).length) ||
    (currentQ.type === 'essay' && essayAnswer.trim().length > 0) ||
    ((currentQ.type === 'short_answer' || currentQ.type === 'fill_blank') && (
      currentQ.blanks
        ? currentQ.blanks.every(b => (clozeAnswers[b.id] || '').trim().length > 0)
        : shortInputText.trim().length > 0
    ))
  );

  if (!questions || questions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-[#220720] text-white flex flex-col items-center justify-center p-6 text-center select-none font-sans">
        <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center text-2xl font-bold mb-4 border border-rose-500/30">
          !
        </div>
        <h3 className="text-lg font-bold text-white mb-2">Bài kiểm tra chưa có câu hỏi</h3>
        <p className="text-xs text-slate-300 max-w-sm mb-6">Bài kiểm tra này chưa có dữ liệu câu hỏi để bắt đầu bài làm.</p>
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-[#d82a7a] hover:bg-[#c2226b] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md"
        >
          Quay lại Thư viện
        </button>
      </div>
    );
  }

  // Bố cục hiển thị media (ảnh/video) & câu hỏi:
  // Trên điện thoại xếp dọc như cũ; trên máy tính ảnh/video nằm bên trái, nội dung câu hỏi nằm bên phải
  const renderQuestionWithMedia = (question, textNode, imgMaxHeightClass = 'max-h-48 sm:max-h-64') => {
    const hasMedia = Boolean(question?.image || question?.video);
    if (!hasMedia) {
      return textNode;
    }

    return (
      <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6 w-full mt-1">
        {/* Ô bên trái: Hình ảnh / Video */}
        <div className="w-full md:w-[46%] flex flex-col items-center justify-center gap-3 shrink-0">
          {question.image && (
            <img
              src={question.image}
              alt="Question visual"
              className={`${imgMaxHeightClass} max-w-full rounded-xl border border-white/20 shadow-lg object-contain bg-black/40`}
            />
          )}
          {question.video && (
            <div className="max-w-md w-full aspect-video rounded-xl overflow-hidden border border-white/20 shadow-lg bg-black">
              {question.video.includes('youtube.com') || question.video.includes('youtu.be') ? (
                <iframe
                  src={question.video.replace('watch?v=', 'embed/').replace('youtu.be/', 'www.youtube.com/embed/')}
                  title="Video minh họa"
                  className="w-full h-full"
                  allowFullScreen
                />
              ) : (
                <video src={question.video} controls className="w-full h-full object-contain" />
              )}
            </div>
          )}
        </div>

        {/* Ô bên phải: Nội dung câu hỏi */}
        <div className="w-full md:flex-1 flex flex-col items-center justify-center text-center min-w-0">
          {textNode}
        </div>
      </div>
    );
  };

  return (
    <div ref={examRootRef} className="fixed inset-0 z-50 bg-[#220720] text-white flex flex-col justify-between select-none overflow-hidden font-sans">

      {/* 1. THANH TOPBAR (HOÀN TOÀN TRONG SUỐT, KHÔNG GÂY TỐI NỀN - TỐI ƯU MOBILE) */}
      <header className="h-12 sm:h-14 px-3 sm:px-4 bg-transparent border-b border-white/5 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-lg bg-white/5 text-xs font-bold text-slate-200 border border-white/10 font-mono">
            {currentIdx + 1}/{questions.length}
          </div>

          {isRetryRound && (
            <div className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-lg bg-white text-slate-900 text-xs font-bold border border-white shadow-sm flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-[#d82a7a]" />
              <span>
                Làm lại câu sai ({Math.max(1, retryQueueIds.indexOf(currentQ.id) + 1)}/{retryQueueIds.length})
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setConfirmResetInExit(false);
              setShowExitConfirm(true);
            }}
            className="w-8 h-8 rounded-lg bg-transparent hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Thoát bài kiểm tra"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. BODY KHÔNG GIAN BÀI THI CHÍNH (CÓ HIỆU ỨNG CHUYỂN CÂU HỎI TRƯỢT MƯỢT MÀ) */}
      <main
        key={`${isRetryRound ? 'retry' : 'round1'}-${retryRoundStep}-${currentIdx}`}
        className={`flex-1 p-3 sm:p-5 lg:px-8 lg:py-6 flex flex-col justify-start items-center overflow-y-auto relative bg-[#42143d] bg-[radial-gradient(#611f5a_1.2px,transparent_1.2px)] [background-size:18px_18px] pb-24 pt-3 sm:pt-5 ${slideDirection === 'next' ? 'anim-question-enter' : 'anim-question-prev'
          }`}
      >

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP A: DẠNG ĐOẠN VĂN (2 Ô TRÁI - PHẢI: TRÁI LÀ CÂU HỎI CHÍNH, PHẢI LÀ DANH SÁCH CÁC Ý / CHI TIẾT Ý) */}
        {/* ============================================================== */}
        {(currentQ.type === 'true_false_multi' || currentQ.type === 'true_false') && (() => {
          const parts = currentQ.parts || [];
          const answeredPartsCount = parts.filter((p, idx) => {
            const pid = p.id || String.fromCharCode(65 + idx);
            return multiTfAnswers[pid] !== undefined && multiTfAnswers[pid] !== null && multiTfAnswers[pid] !== '';
          }).length;

          return (
            <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex-1 flex flex-col md:flex-row items-stretch gap-4 sm:gap-6 min-h-[62vh] md:h-[calc(100vh-148px)]">

              {/* Ô BÊN TRÁI: CÂU HỎI CHÍNH / ĐOẠN VĂN NGỮ CẢNH */}
              <div className="w-full md:w-1/2 bg-black/35 backdrop-blur-md border-2 border-white/15 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-2xl flex flex-col justify-center items-center text-center overflow-y-auto relative">
                <span className="text-[11px] sm:text-xs text-slate-400 block font-mono mb-2">
                  {currentIdx + 1}/{questions.length}
                </span>

                {currentQ.image && (
                  <div className="mb-4 flex justify-center w-full">
                    <img
                      src={currentQ.image}
                      alt="Question visual"
                      className="max-h-48 sm:max-h-64 max-w-full rounded-xl border border-white/20 shadow-lg object-contain bg-black/40"
                    />
                  </div>
                )}

                {currentQ.video && (
                  <div className="mb-4 flex justify-center w-full">
                    <div className="max-w-md w-full aspect-video rounded-xl overflow-hidden border border-white/20 shadow-lg bg-black">
                      {currentQ.video.includes('youtube.com') || currentQ.video.includes('youtu.be') ? (
                        <iframe
                          src={currentQ.video.replace('watch?v=', 'embed/').replace('youtu.be/', 'www.youtube.com/embed/')}
                          title="Video minh họa"
                          className="w-full h-full"
                          allowFullScreen
                        />
                      ) : (
                        <video src={currentQ.video} controls className="w-full h-full object-contain" />
                      )}
                    </div>
                  </div>
                )}

                <RichTextContent
                  as="h2"
                  text={currentQ.question}
                  variant="dark"
                  className="text-base sm:text-xl md:text-2xl font-normal text-white leading-relaxed whitespace-pre-wrap"
                />
              </div>

              {/* Ô BÊN PHẢI: DANH SÁCH CÁC Ý HOẶC MÀN HÌNH CHI TIẾT CỦA Ý ĐƯỢC BẤM */}
              <div className="w-full md:w-1/2 bg-black/35 backdrop-blur-md border-2 border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-2xl flex flex-col overflow-y-auto relative">
                {!activePartObj ? (
                  /* TRẠNG THÁI 1: DANH SÁCH CÁC Ý */
                  <div className="flex flex-col h-full justify-between gap-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2.5 shrink-0">
                      <span className="text-xs sm:text-sm font-bold text-slate-200">
                        Danh sách các ý
                      </span>
                      <span className="text-[11px] sm:text-xs font-mono text-slate-300 bg-white/10 px-2.5 py-0.5 rounded-full border border-white/15">
                        {answeredPartsCount}/{parts.length}
                      </span>
                    </div>

                    <div className="flex-1 flex flex-col justify-center gap-2.5 sm:gap-3.5 py-1">
                      {parts.map((part, pIdx) => {
                        const partKey = part.id || String.fromCharCode(65 + pIdx);
                        const userVal = multiTfAnswers[partKey];
                        const evalRes = evaluatePartResult(part, userVal);

                        let itemStyle = 'bg-white/5 hover:bg-white/12 border-white/25 hover:border-white/50 text-white';
                        if (evalRes.answered) {
                          itemStyle = evalRes.isCorrect
                            ? 'bg-[#1cb059]/25 hover:bg-[#1cb059]/35 border-[#1cb059] text-white shadow-lg shadow-emerald-950/30'
                            : 'bg-[#e53e3e]/25 hover:bg-[#e53e3e]/35 border-[#e53e3e] text-white shadow-lg shadow-rose-950/30';
                        }

                        return (
                          <button
                            key={partKey}
                            type="button"
                            onClick={() => {
                              setActivePartId(partKey);
                              setPartInputText(typeof userVal === 'string' ? userVal : '');
                            }}
                            className={`w-full rounded-xl sm:rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 group ${itemStyle}`}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border ${evalRes.answered
                                ? evalRes.isCorrect
                                  ? 'bg-[#1cb059] border-emerald-300 text-white'
                                  : 'bg-[#e53e3e] border-rose-300 text-white'
                                : 'bg-white/10 border-white/20 text-slate-200 group-hover:bg-white/20'
                                }`}>
                                {pIdx + 1}
                              </span>
                              <RichTextContent
                                text={part.text}
                                variant="dark"
                                className="text-sm sm:text-base font-normal leading-snug line-clamp-2 break-words flex-1"
                              />
                            </div>

                            {evalRes.answered ? (
                              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 ${evalRes.isCorrect ? 'bg-[#1cb059] text-white' : 'bg-[#e53e3e] text-white'
                                }`}>
                                {evalRes.isCorrect ? (
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                ) : (
                                  <X className="w-3.5 h-3.5 stroke-[3]" />
                                )}
                                <span className="max-w-[90px] truncate">
                                  {evalRes.isFillBlank ? String(userVal) : (userVal === true ? 'Đúng' : 'Sai')}
                                </span>
                              </span>
                            ) : (
                              <ArrowRight className="w-4 h-4 text-white/40 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* TRẠNG THÁI 2: MÀN HÌNH CHI TIẾT CỦA Ý ĐƯỢC BẤM */
                  (() => {
                    const currentPartKey = activePartObj.id || activePartId;
                    const userVal = multiTfAnswers[currentPartKey];
                    const evalRes = evaluatePartResult(activePartObj, userVal);
                    const showEvaluated = Boolean(answeredState || evalRes.answered);

                    return (
                      <div className="flex flex-col h-full justify-between gap-4 animate-in fade-in duration-150">
                        {/* Thanh trên: Nút quay lại danh sách các ý */}
                        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
                          <button
                            type="button"
                            onClick={handleBackToPartList}
                            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Quay lại danh sách các ý</span>
                          </button>

                          <span className="text-xs font-mono text-slate-300 bg-white/10 px-2.5 py-1 rounded-lg border border-white/15">
                            Ý {activePartIndex + 1}/{parts.length}
                          </span>
                        </div>

                        {/* Giữa: Nội dung đầy đủ của ý đang chọn */}
                        <div className="flex-1 flex items-center justify-center py-4 px-2 text-center overflow-y-auto">
                          <RichTextContent
                            as="div"
                            text={activePartObj.text}
                            variant="dark"
                            className="text-base sm:text-xl md:text-2xl font-normal text-white leading-relaxed whitespace-pre-wrap break-words"
                          />
                        </div>

                        {/* Dưới: Các nút Đúng/Sai hoặc Ô nhập điền vào chỗ trống */}
                        <div className="shrink-0 pt-2">
                          {evalRes.isFillBlank ? (
                            <div className="w-full space-y-2.5">
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <input
                                  type="text"
                                  disabled={showEvaluated}
                                  value={showEvaluated ? String(userVal ?? partInputText) : partInputText}
                                  onChange={(e) => setPartInputText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && partInputText.trim() && !showEvaluated) {
                                      handleSelectFillBlankPart(currentPartKey, partInputText);
                                    }
                                  }}
                                  placeholder="Nhập câu trả lời điền vào chỗ trống..."
                                  className={`flex-1 h-14 sm:h-16 px-5 rounded-2xl bg-black/40 border-2 text-white text-base sm:text-xl font-bold focus:outline-none shadow-inner placeholder-white/40 transition-all ${showEvaluated
                                    ? evalRes.isCorrect
                                      ? 'border-[#1cb059] bg-[#1cb059]/25'
                                      : 'border-[#e53e3e] bg-[#e53e3e]/25'
                                    : 'border-white/25 focus:border-pink-500'
                                    }`}
                                  autoFocus={!showEvaluated}
                                />
                                {!showEvaluated && (
                                  <button
                                    type="button"
                                    disabled={!partInputText.trim()}
                                    onClick={() => handleSelectFillBlankPart(currentPartKey, partInputText)}
                                    className="h-14 sm:h-16 px-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold text-sm flex md:hidden items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
                                  >
                                    <Send className="w-4 h-4" />
                                    <span>Xác nhận</span>
                                  </button>
                                )}
                              </div>

                              {showEvaluated && !evalRes.isCorrect && evalRes.expectedDisplay && (
                                <div className="text-xs sm:text-sm text-emerald-300 font-semibold text-center bg-emerald-950/50 border border-emerald-500/30 rounded-xl py-2 px-3">
                                  Đáp án đúng: <span className="font-bold text-white">{evalRes.expectedDisplay}</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            (() => {
                              let trueBtnBg = 'bg-[#9cb800] hover:bg-[#8ca500] border-transparent';
                              let falseBtnBg = 'bg-[#9b51e0] hover:bg-[#8c40d1] border-transparent';
                              let trueExtra = '';
                              let falseExtra = '';

                              if (showEvaluated) {
                                if (userVal === true) {
                                  trueBtnBg = evalRes.expectedBool === true ? 'bg-[#1cb059] border-transparent' : 'bg-[#e53e3e] border-transparent';
                                  trueExtra = 'shadow-2xl scale-[1.01] z-10';
                                } else if (evalRes.expectedBool === true) {
                                  trueBtnBg = 'bg-[#1cb059] border-transparent';
                                  trueExtra = 'shadow-2xl scale-[1.01] z-10';
                                } else {
                                  trueExtra = 'opacity-35 scale-[0.98] border-transparent';
                                }

                                if (userVal === false) {
                                  falseBtnBg = evalRes.expectedBool === false ? 'bg-[#1cb059] border-transparent' : 'bg-[#e53e3e] border-transparent';
                                  falseExtra = 'shadow-2xl scale-[1.01] z-10';
                                } else if (evalRes.expectedBool === false) {
                                  falseBtnBg = 'bg-[#1cb059] border-transparent';
                                  falseExtra = 'shadow-2xl scale-[1.01] z-10';
                                } else {
                                  falseExtra = 'opacity-35 scale-[0.98] border-transparent';
                                }
                              }

                              return (
                                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                  <button
                                    type="button"
                                    disabled={showEvaluated}
                                    onClick={() => handleSelectTrueFalsePart(currentPartKey, true)}
                                    className={`h-24 sm:h-32 md:h-36 lg:h-40 rounded-2xl sm:rounded-3xl text-white font-black text-xl sm:text-2xl md:text-3xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer ${trueBtnBg} ${trueExtra}`}
                                  >
                                    <span>ĐÚNG</span>
                                    {userVal === true && <Check className="w-5 h-5 sm:w-7 sm:h-7 stroke-[3]" />}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={showEvaluated}
                                    onClick={() => handleSelectTrueFalsePart(currentPartKey, false)}
                                    className={`h-24 sm:h-32 md:h-36 lg:h-40 rounded-2xl sm:rounded-3xl text-white font-black text-xl sm:text-2xl md:text-3xl shadow-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer ${falseBtnBg} ${falseExtra}`}
                                  >
                                    <span>SAI</span>
                                    {userVal === false && <Check className="w-5 h-5 sm:w-7 sm:h-7 stroke-[3]" />}
                                  </button>
                                </div>
                              );
                            })()
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>

            </div>
          );
        })()}

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP B: DẠNG PHÂN LOẠI VÀO CỘT (Categorize - TỐI ƯU TOÀN DIỆN CHO DI ĐỘNG & MÁY TÍNH) */}
        {/* ============================================================== */}
        {currentQ.type === 'categorize' && (
          <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex flex-col gap-4">
            {/* Box đề bài */}
            <div className="bg-black/60 border border-white/15 rounded-2xl p-4 sm:p-5 text-center shadow-lg relative">
              <span className="text-xs text-slate-400 block font-mono mb-1">
                {currentIdx + 1}/{questions.length}
              </span>
              {renderQuestionWithMedia(
                currentQ,
                <RichTextContent
                  as="h2"
                  text={currentQ.question}
                  variant="dark"
                  className="text-sm sm:text-lg md:text-xl font-bold text-white leading-relaxed"
                />,
                'max-h-40 sm:max-h-52'
              )}
              {selectedCategorizeItem && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 bg-[#d82a7a]/20 border border-[#d82a7a] text-pink-200 text-xs font-bold rounded-full animate-pulse">
                  <span>Đang chọn: <strong>"<RichTextContent text={selectedCategorizeItem.text} variant="dark" />"</strong></span>
                  <span>➔ Chạm vào 1 nhóm bên dưới để xếp vào</span>
                </div>
              )}
            </div>

            {/* Các nhóm phân loại (Columns) */}
            <div className={`grid grid-cols-1 ${(currentQ.categories?.length || 0) >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : (currentQ.categories?.length || 0) === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5 sm:gap-4`}>
              {(currentQ.categories || []).map((cat, cIdx) => {
                const assigned = columnAssignments[cat.id] || [];
                const catStyle = CATEGORY_STYLES[cIdx % CATEGORY_STYLES.length];
                const catName = cat.name || cat.title || `Nhóm ${cIdx + 1}`;
                const isHighlight = selectedCategorizeItem !== null && !answeredState;

                return (
                  <div
                    key={cat.id}
                    onDragOver={(e) => !answeredState && e.preventDefault()}
                    onDrop={() => !answeredState && handleDropIntoCategory(cat.id, draggedItem)}
                    onClick={() => {
                      if (!answeredState && selectedCategorizeItem) {
                        handleDropIntoCategory(cat.id, selectedCategorizeItem);
                      }
                    }}
                    className={`bg-[#240520] border-2 rounded-2xl sm:rounded-3xl flex flex-col ${isAnimatingAutoCorrect ? 'overflow-visible' : 'overflow-hidden'} shadow-2xl min-h-[160px] sm:min-h-[220px] transition-all ${isHighlight
                      ? 'border-[#d82a7a] ring-2 ring-[#d82a7a]/60 cursor-pointer scale-[1.01]'
                      : 'border-white/15'
                      }`}
                  >
                    <div className={`px-3 sm:px-5 py-2.5 sm:py-3 rounded-t-2xl sm:rounded-t-3xl text-xs sm:text-base font-black text-white shadow-md truncate flex items-center justify-between ${catStyle.header}`}>
                      <RichTextContent text={catName} variant="dark" className="truncate" />
                      <span className="text-[10px] sm:text-xs bg-black/30 px-1.5 py-0.5 rounded-full font-bold shrink-0 ml-1">
                        {assigned.length}
                      </span>
                    </div>

                    <div className={`flex-1 p-2 sm:p-3 ${isAnimatingAutoCorrect ? 'overflow-visible' : 'overflow-y-auto'} space-y-2`}>
                      {assigned.length === 0 ? (
                        <div className={`h-full min-h-[80px] border border-dashed rounded-xl flex items-center justify-center p-2 text-center text-[11px] sm:text-xs transition-colors ${isHighlight ? 'border-[#d82a7a] text-pink-300 font-bold bg-[#d82a7a]/10' : 'border-white/10 text-white/30'
                          }`}>
                          {isHighlight ? '+ Chạm để xếp vào đây' : 'Chưa có mục nào'}
                        </div>
                      ) : (
                        assigned.map(item => {
                          const originalItem = (currentQ.items || []).find(it => it.id === item.id || normalizeComparableText(it.text) === normalizeComparableText(item.text));
                          const distractorTexts = (currentQ.distractors || []).map(d => normalizeComparableText(typeof d === 'string' ? d : (d.text || '')));
                          const isItemCorrect = Boolean(
                            originalItem &&
                            !originalItem.isDistractor &&
                            (originalItem.categoryId || originalItem.targetCategory) === cat.id &&
                            !distractorTexts.includes(normalizeComparableText(item.text))
                          );
                          const isAutoMoved = Boolean(
                            autoCorrectionState?.type === 'categorize' &&
                            autoCorrectionState.autoMovedIds?.includes(item.id)
                          );

                          return (
                            <div
                              key={item.id}
                              data-flip-id={`cat-item-${item.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!answeredState) {
                                  handleReturnToOptions(cat.id, item);
                                }
                              }}
                              title={
                                answeredState
                                  ? (isAutoMoved ? 'Đã tự động di chuyển về cột đúng' : (isItemCorrect ? 'Đáp án đúng' : 'Đáp án sai'))
                                  : 'Bấm vào để bỏ ra ngoài'
                              }
                              className={`p-2 sm:p-2.5 rounded-xl shadow-md transition-all flex items-center justify-between text-xs sm:text-sm font-bold leading-snug border ${answeredState
                                ? isAutoMoved
                                  ? 'bg-[#f59e0b] text-white border-amber-200 shadow-lg shadow-amber-950/40 ring-2 ring-amber-300/80'
                                  : isItemCorrect
                                    ? 'bg-[#1cb059] text-white border-emerald-400 shadow-emerald-900/40 ring-1 ring-emerald-300'
                                    : 'bg-[#e53e3e] text-white border-rose-400 shadow-rose-900/40 ring-1 ring-rose-300'
                                : 'bg-white text-slate-900 border-slate-200 hover:bg-rose-50 cursor-pointer'
                                }`}
                            >
                              <RichTextContent
                                text={item.text}
                                variant={answeredState ? 'dark' : 'light'}
                                className="break-words whitespace-pre-wrap leading-snug pr-1.5 flex-1 text-left"
                              />
                              {answeredState ? (
                                isAutoMoved ? (
                                  <RotateCcw className="w-4 h-4 text-white stroke-[2.75] shrink-0" />
                                ) : isItemCorrect ? (
                                  <Check className="w-4 h-4 text-white stroke-[3.5] shrink-0" />
                                ) : (
                                  <X className="w-4 h-4 text-white stroke-[3.5] shrink-0" />
                                )
                              ) : (
                                <X className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600 shrink-0" />
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Khung chứa các mục cần phân loại (Options) */}
            <div className={`bg-[#230620] border-2 border-white/15 rounded-2xl sm:rounded-3xl flex flex-col ${isAnimatingAutoCorrect ? 'overflow-visible' : 'overflow-hidden'} shadow-2xl`}>
              <div className="px-4 py-2.5 sm:px-5 sm:py-3 border-b border-white/10 text-xs sm:text-sm font-black text-slate-200 flex items-center justify-between">
                <span>Mục cần phân loại ({unassignedItems.length})</span>
              </div>

              <div className={`p-2.5 sm:p-3.5 ${isAnimatingAutoCorrect ? 'overflow-visible' : 'overflow-y-auto max-h-[220px]'}`}>
                {unassignedItems.length === 0 ? (
                  <div className="text-center py-4 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" /> Đã xếp xong tất cả các mục!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {unassignedItems.map(item => {
                      const isSelected = selectedCategorizeItem?.id === item.id;
                      const isReturnedDistractor = Boolean(
                        autoCorrectionState?.type === 'categorize' &&
                        autoCorrectionState.returnedDistractorIds?.includes(item.id)
                      );
                      return (
                        <div
                          key={item.id}
                          data-flip-id={`cat-item-${item.id}`}
                          draggable={!answeredState}
                          onDragStart={() => !answeredState && setDraggedItem(item)}
                          onClick={() => {
                            if (!answeredState) {
                              setSelectedCategorizeItem(isSelected ? null : item);
                            }
                          }}
                          className={`p-2.5 sm:p-3 rounded-xl shadow-lg transition-all flex items-center gap-2.5 border ${answeredState
                            ? isReturnedDistractor
                              ? 'bg-amber-50/95 text-amber-950 border-2 border-amber-400 shadow-amber-900/30 cursor-not-allowed'
                              : 'bg-white/80 text-slate-700 border-slate-300 opacity-60 cursor-not-allowed'
                            : isSelected
                              ? 'bg-pink-50 border-2 border-[#d82a7a] ring-2 ring-[#d82a7a]/60 text-[#d82a7a] scale-[1.01] cursor-pointer'
                              : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50 cursor-pointer'
                            }`}
                        >
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0 group-hover:text-[#d82a7a]" />
                          <RichTextContent
                            text={item.text}
                            variant="light"
                            className="text-xs sm:text-sm font-bold flex-1 leading-snug break-words"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP C: DẠNG KÉO THẢ KHỚP CÂU (Drag & Drop Blank - TỐI ƯU TOÀN DIỆN CHO DI ĐỘNG & MÁY TÍNH) */}
        {/* ============================================================== */}
        {currentQ.type === 'drag_drop' && (() => {
          const normalizedPoolForMeasure = getNormalizedDragDropPool(currentQ);
          const candidateTextsForMeasure = Array.from(
            new Set(
              [
                ...normalizedPoolForMeasure.map(d => d.text),
                ...(currentQ.sentences || []).map(s => s.correctWord || s.correctItemId || s.correctAnswer)
              ]
                .map(t => String(t || '').trim())
                .filter(Boolean)
            )
          );

          return (
          <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex flex-col gap-4 sm:gap-5">
            {/* Hộp đo ẩn để xác định chính xác chiều rộng của thẻ từ khóa dài nhất (kể cả chữ đậm / công thức KaTeX) */}
            <div
              ref={dragDropMeasureRef}
              aria-hidden="true"
              className="fixed -left-[9999px] top-0 pointer-events-none invisible flex flex-col items-start"
            >
              {candidateTextsForMeasure.map((txt, mIdx) => (
                <div
                  key={mIdx}
                  data-dd-measure-item="true"
                  className="inline-flex items-center justify-between gap-2.5 py-2 sm:py-2.5 px-3.5 sm:px-4 border-2 font-bold text-xs sm:text-sm max-w-[480px]"
                >
                  <RichTextContent
                    text={txt}
                    variant="light"
                    className="font-bold text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap text-center"
                  />
                  <span className="w-4 h-4 shrink-0" />
                </div>
              ))}
            </div>

            <div className="w-full bg-[#240520] border-2 border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-2xl space-y-5">
              <div className="text-center">
                <span className="text-xs text-slate-400 block font-mono mb-1.5">
                  {currentIdx + 1}/{questions.length}
                </span>
                {renderQuestionWithMedia(
                  currentQ,
                  <RichTextContent
                    as="h2"
                    text={currentQ.question}
                    variant="dark"
                    className="text-sm sm:text-xl font-black text-slate-200"
                  />,
                  'max-h-40 sm:max-h-52'
                )}
              </div>

              <div className="pt-2 flex justify-center w-full">
                <div className="inline-flex flex-col items-stretch gap-3.5 max-w-full">
                  {(currentQ.sentences || []).map((sent) => {
                    const droppedItemId = sentenceSlots[sent.id];
                    const normalizedPool = normalizedPoolForMeasure;
                    // Lấy thông tin từ khóa đã điền
                    const droppedItemObj = droppedItemId ? (
                      normalizedPool.find(d => (d.id || d.text) === droppedItemId) || { id: droppedItemId, text: droppedItemId }
                    ) : null;

                    const userWord = droppedItemObj?.text || droppedItemId || '';
                    const correctWord = sent.correctWord || sent.correctItemId || sent.correctAnswer || '';
                    const isSlotCorrect = Boolean(
                      userWord && normalizeComparableText(userWord) === normalizeComparableText(correctWord)
                    );
                    const isAutoMovedSlot = Boolean(
                      autoCorrectionState?.type === 'drag_drop' &&
                      autoCorrectionState.autoMovedSlotIds?.includes(sent.id)
                    );

                    const hasPreface = Boolean(sent.prefix && stripRichText(sent.prefix).trim().length > 0);
                    const hasSuffix = Boolean(sent.suffix && stripRichText(sent.suffix).trim().length > 0);

                    return (
                      <div
                        key={sent.id}
                        className="px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-black/30 border border-white/10 flex flex-row flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 text-xs sm:text-base font-semibold text-slate-200 leading-relaxed text-center max-w-full"
                      >
                        {hasPreface && (
                          <RichTextContent
                            text={sent.prefix}
                            variant="dark"
                            className="break-words max-w-full"
                          />
                        )}
                        <div
                          data-flip-id={droppedItemObj ? `dd-item-${droppedItemObj.id}` : undefined}
                          style={
                            dragDropSlotWidth
                              ? { width: `${dragDropSlotWidth}px`, maxWidth: '100%' }
                              : { minWidth: '160px', maxWidth: '480px' }
                          }
                          onDragOver={(e) => !answeredState && e.preventDefault()}
                          onDrop={(e) => {
                            if (answeredState) return;
                            e.preventDefault();
                            const draggedId = e.dataTransfer.getData('text/plain');
                            const dropItem = draggedItem
                              || (draggedId ? normalizedPool.find(d => d.id === draggedId || d.text === draggedId) : null);
                            if (dropItem) {
                              handleDropIntoSlot(sent.id, typeof dropItem === 'string' ? { id: dropItem, text: dropItem } : dropItem);
                            }
                          }}
                          onClick={() => {
                            if (answeredState) return;
                            if (droppedItemId) {
                              handleRemoveFromSlot(sent.id);
                            } else if (selectedDropItem) {
                              handleDropIntoSlot(sent.id, selectedDropItem);
                            }
                          }}
                          title={
                            answeredState && droppedItemObj
                              ? (isAutoMovedSlot ? 'Đã tự động di chuyển về ô đúng' : (isSlotCorrect ? 'Đáp án đúng' : 'Đáp án sai'))
                              : undefined
                          }
                          className={`shrink-0 min-h-[42px] sm:min-h-[46px] h-auto py-2 sm:py-2.5 px-3.5 sm:px-4 rounded-xl border-2 flex items-center justify-center transition-all ${answeredState
                              ? droppedItemObj
                                ? isAutoMovedSlot
                                  ? 'bg-[#f59e0b] text-white border-amber-200 font-bold shadow-xl shadow-amber-950/40 ring-2 ring-amber-300/80'
                                  : isSlotCorrect
                                    ? 'bg-[#1cb059] text-white border-emerald-400 font-bold shadow-xl shadow-emerald-900/40 ring-1 ring-emerald-300'
                                    : 'bg-[#e53e3e] text-white border-rose-400 font-bold shadow-xl shadow-rose-900/40 ring-1 ring-rose-300'
                                : 'bg-rose-950/40 text-rose-300 border-dashed border-rose-500 font-mono text-xs'
                              : droppedItemObj
                                ? 'bg-white text-slate-900 border-white font-bold shadow-xl cursor-pointer'
                                : selectedDropItem
                                  ? 'bg-[#d82a7a]/20 border-dashed border-[#d82a7a] text-pink-200 ring-2 ring-[#d82a7a]/40 animate-pulse cursor-pointer'
                                  : 'bg-black/40 border-dashed border-white/40 text-white/40 hover:border-white/70 cursor-pointer'
                            }`}
                        >
                          {droppedItemObj ? (
                            <div className="flex items-center justify-between gap-2.5 w-full">
                              <RichTextContent
                                text={droppedItemObj.text}
                                variant={answeredState ? 'dark' : 'light'}
                                className="font-bold text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap flex-1 text-center"
                              />
                              {answeredState ? (
                                isAutoMovedSlot ? (
                                  <RotateCcw className="w-4 h-4 text-white stroke-[2.75] shrink-0" />
                                ) : isSlotCorrect ? (
                                  <Check className="w-4 h-4 text-white stroke-[3.5] shrink-0" />
                                ) : (
                                  <X className="w-4 h-4 text-white stroke-[3.5] shrink-0" />
                                )
                              ) : (
                                <X className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600 shrink-0" />
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] sm:text-xs font-mono text-white/50 truncate">
                              {answeredState
                                ? '(Chưa điền)'
                                : selectedDropItem
                                  ? '+ Chạm đặt vào'
                                  : '...........'}
                            </span>
                          )}
                        </div>
                        {hasSuffix && <RichTextContent text={sent.suffix} variant="dark" className="break-words max-w-full" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Danh sách các từ khóa có thể kéo / chạm */}
            <div className="w-full p-3 sm:p-5 bg-black/40 border border-white/15 rounded-2xl sm:rounded-3xl flex flex-col items-center gap-2.5">
              <span className="text-[11px] sm:text-xs text-slate-400 font-semibold">
                Các từ khóa lựa chọn ({availableDropItems.length}):
              </span>

              <div className="flex items-center justify-center flex-wrap gap-2.5">
                {availableDropItems.length === 0 ? (
                  <span className="text-emerald-400 text-xs font-bold py-1 flex items-center gap-1">
                    <Check className="w-4 h-4" /> Đã điền xong tất cả chỗ trống!
                  </span>
                ) : (
                  availableDropItems.map((item, idx) => {
                    const isSelected = selectedDropItem?.id === item.id;
                    const isReturnedDistractor = Boolean(
                      autoCorrectionState?.type === 'drag_drop' &&
                      autoCorrectionState.returnedDistractorIds?.includes(item.id)
                    );
                    return (
                      <div
                        key={item.id || idx}
                        data-flip-id={`dd-item-${item.id}`}
                        draggable={!answeredState}
                        onDragStart={(e) => {
                          if (answeredState) return;
                          const itemId = item.id || item.text;
                          e.dataTransfer.setData('text/plain', String(itemId));
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggedItem(item);
                        }}
                        onDragEnd={() => setDraggedItem(null)}
                        onClick={() => {
                          if (answeredState) return;
                          // Tự động tìm ô trống đầu tiên để điền ngay
                          const sentences = currentQ.sentences || [];
                          const firstEmpty = sentences.find(s => !sentenceSlots[s.id]);
                          if (firstEmpty) {
                            handleDropIntoSlot(firstEmpty.id, item);
                          } else {
                            setSelectedDropItem(isSelected ? null : item);
                          }
                        }}
                        className={`max-w-full px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl shadow-xl border font-bold text-xs sm:text-sm transition-all flex items-center gap-2 active:scale-95 ${answeredState
                          ? isReturnedDistractor
                            ? 'bg-amber-50/95 text-amber-950 border-2 border-amber-400 shadow-amber-900/30 cursor-not-allowed'
                            : 'bg-white/80 text-slate-700 border-slate-300 opacity-60 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#d82a7a] text-white border-white ring-2 ring-white shadow-2xl scale-105 cursor-pointer'
                            : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-100 hover:scale-[1.02] cursor-pointer'
                          }`}
                      >
                        <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <RichTextContent
                          text={item.text}
                          variant={!answeredState && isSelected ? 'dark' : 'light'}
                          className="leading-snug break-words whitespace-pre-wrap text-left"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          );
        })()}

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP D: DẠNG TRẮC NGHIỆM 4 ĐÁP ÁN (RỘNG RÃI TOÀN MÀN HÌNH) */}
        {/* ============================================================== */}
        {(!currentQ.type || currentQ.type === 'single' || currentQ.type === 'multiple') && (
          <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex flex-col items-center relative">
            {/* Box Đề bài: Rộng rãi toàn màn hình, trong suốt mờ nhẹ nhàng */}
            <div className="w-full bg-black/35 backdrop-blur-md border border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 text-center shadow-2xl mb-4 sm:mb-6 relative shrink-0">
              <span className="text-[11px] sm:text-xs text-slate-400 block font-mono mb-1.5 sm:mb-2">
                {currentIdx + 1}/{questions.length}
              </span>
              {renderQuestionWithMedia(
                currentQ,
                <RichTextContent
                  as="h2"
                  text={currentQ.question}
                  variant="dark"
                  className="text-base sm:text-2xl md:text-3xl font-normal text-white leading-relaxed max-w-6xl mx-auto"
                />
              )}
            </div>

            {/* LƯỚI CARD ĐÁP ÁN: TỰ ĐỘNG CHUYỂN DỌC KHI ĐÁP ÁN DÀI HOẶC ĐỒNG BỘ TỪ ADMIN */}
            {(() => {
              const isVerticalLayout = resolveQuestionVerticalLayout(currentQ);
              return (
                <div
                  className={
                    isVerticalLayout
                      ? 'w-full grid grid-cols-1 gap-3 sm:gap-3.5'
                      : 'w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5'
                  }
                >
                  {currentQ.options.map((opt, idx) => {
                    const cardColors = ['bg-[#98b809]', 'bg-[#a359ea]', 'bg-[#f46f1b]', 'bg-[#18baa5]'];
                    const defaultColor = cardColors[idx % 4];
                    const animClass = !answeredState ? `anim-card-${(idx % 4) + 1}` : '';

                    // Trạng thái khi đã bấm hoặc đang chọn
                    const isMulti = currentQ.type === 'multiple';
                    const isSelected = isMulti
                      ? multiSelectedOpts.includes(opt.id)
                      : answeredState?.selectedOptId === opt.id;

                    const isCorrect = Array.isArray(currentQ.correctAnswer)
                      ? currentQ.correctAnswer.includes(opt.id)
                      : opt.id === currentQ.correctAnswer;

                    let cardBg = defaultColor;
                    let extraStyles = '';

                    if (answeredState) {
                      if (isSelected) {
                        // Ô người dùng chọn: nếu đúng thì xanh lá, sai thì đỏ (không kèm viền trắng)
                        cardBg = isCorrect ? 'bg-[#1cb059]' : 'bg-[#e53e3e]';
                        extraStyles = 'shadow-2xl scale-[1.01] sm:scale-[1.02] z-10';
                      } else if (isCorrect) {
                        // Đáp án đúng mà chưa chọn: hiện xanh lá để người học biết
                        cardBg = 'bg-[#1cb059]';
                        extraStyles = 'shadow-2xl scale-[1.01] sm:scale-[1.02] z-10';
                      } else {
                        extraStyles = 'opacity-35 scale-[0.98]';
                      }
                    } else if (isMulti && isSelected) {
                      // Đang trong lúc chọn nhiều đáp án: bỏ viền trắng ring-4 ring-white
                      extraStyles = 'shadow-2xl scale-[1.01] brightness-105';
                    }

                    return (
                      <div key={opt.id} className="relative w-full">
                        <button
                          onClick={() => handleSelectOption(opt.id)}
                          disabled={Boolean(answeredState)}
                          className={`${cardBg} ${animClass} ${extraStyles} w-full ${isVerticalLayout
                            ? `min-h-[68px] sm:min-h-[76px] h-auto rounded-2xl ${isMulti ? 'px-12 sm:px-16' : 'px-4 sm:px-8'} py-3.5 sm:py-4 flex flex-col items-center justify-center text-center text-sm sm:text-base md:text-lg`
                            : 'min-h-[90px] sm:min-h-[170px] md:min-h-[200px] h-auto rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-col items-center justify-center text-center text-sm sm:text-lg md:text-xl lg:text-2xl'
                            } text-white border-2 border-white/20 font-normal shadow-xl transition-all duration-300 cursor-pointer relative ${!answeredState ? 'active:scale-[0.98] hover:brightness-105 hover:-translate-y-1' : ''
                            }`}
                        >
                          {isVerticalLayout ? (
                            <>
                              <div className="flex flex-col items-center justify-center gap-2 w-full">
                                {opt.image && (
                                  <img
                                    src={opt.image}
                                    alt="Option visual"
                                    className="max-h-16 sm:max-h-20 max-w-full rounded-lg object-contain border border-white/20 shadow-xs"
                                  />
                                )}
                                <RichTextContent
                                  text={opt.text}
                                  variant="dark"
                                  className="leading-relaxed break-words whitespace-pre-wrap max-w-full"
                                />
                              </div>
                              {isMulti && (
                                <div
                                  className={`absolute right-3.5 sm:right-5 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-7 sm:h-7 rounded-lg border-2 flex items-center justify-center transition-all shadow-md shrink-0 ${isSelected
                                    ? 'bg-white text-slate-900 border-white'
                                    : 'bg-black/25 border-white/50'
                                    }`}
                                >
                                  {isSelected && <Check className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[3.5]" />}
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              {/* Ô tích vuông nhỏ ở góc phải dành cho câu hỏi có nhiều đáp án đúng */}
                              {isMulti && (
                                <div
                                  className={`absolute top-3 right-3 sm:top-4 sm:right-4 w-6 h-6 sm:w-7 sm:h-7 rounded-lg border-2 flex items-center justify-center transition-all shadow-md ${isSelected
                                    ? 'bg-white text-slate-900 border-white'
                                    : 'bg-black/25 border-white/50'
                                    }`}
                                >
                                  {isSelected && <Check className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[3.5]" />}
                                </div>
                              )}

                              {/* Ảnh minh họa của từng đáp án nếu có */}
                              {opt.image && (
                                <img
                                  src={opt.image}
                                  alt="Option visual"
                                  className="max-h-16 sm:max-h-24 max-w-full rounded-lg object-contain mb-1.5 border border-white/20 shadow-xs"
                                />
                              )}
                              <RichTextContent
                                text={opt.text}
                                variant="dark"
                                className="leading-snug break-words whitespace-pre-wrap max-w-full"
                              />
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP E: DẠNG ĐIỀN VÀO CHỖ TRỐNG (KIỂU ĐỤC LỖ & GÕ TỰ DO) */}
        {/* ============================================================== */}
        {(currentQ.type === 'short_answer' || currentQ.type === 'fill_blank') && (
          <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex flex-col items-center">
            {/* Box Đề bài đục lỗ hoặc câu hỏi */}
            <div className="w-full bg-black/35 backdrop-blur-md border border-white/15 rounded-2xl sm:rounded-3xl p-4 sm:p-10 text-center shadow-2xl mb-4 sm:mb-8 relative">
              <span className="text-[11px] sm:text-xs text-slate-400 block font-mono mb-2">
                {currentIdx + 1}/{questions.length}
              </span>
              {renderQuestionWithMedia(
                currentQ,
                currentQ.blanks && currentQ.template ? (
                  <div className="text-sm sm:text-xl md:text-2xl font-normal text-white leading-loose w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    {currentQ.template.split(/(\[\.\.\.\])/g).map((part, pIdx) => {
                      if (part === '[...]') {
                        // Tìm vị trí blank thứ mấy
                        const blankIndex = currentQ.template.split(/(\[\.\.\.\])/g).slice(0, pIdx).filter(x => x === '[...]').length;
                        const blankObj = currentQ.blanks[blankIndex] || { id: blankIndex + 1 };
                        const isFilled = (clozeAnswers[blankObj.id] || '').trim().length > 0;

                        return (
                          <span key={pIdx} className="inline-flex items-center mx-1 my-0.5 sm:mx-1.5 sm:my-1">
                            <input
                              type="text"
                              disabled={Boolean(answeredState)}
                              value={clozeAnswers[blankObj.id] || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setClozeAnswers(prev => ({ ...prev, [blankObj.id]: val }));
                              }}
                              placeholder={`[chỗ trống ${blankIndex + 1}]`}
                              className={`px-2.5 sm:px-4 py-1.5 sm:py-2 min-w-[110px] sm:min-w-[180px] text-center font-normal text-sm sm:text-lg rounded-xl sm:rounded-2xl border-2 transition-all outline-none ${answeredState
                                ? answeredState.isCorrect
                                  ? 'bg-emerald-600/80 border-emerald-400 text-white'
                                  : 'bg-rose-600/80 border-rose-400 text-white'
                                : isFilled
                                  ? 'bg-black/60 border-amber-400 text-amber-200 ring-2 ring-amber-400/30'
                                  : 'bg-black/40 border-white/30 text-white placeholder:text-slate-400 focus:border-cyan-400 focus:bg-black/70'
                                }`}
                            />
                          </span>
                        );
                      }
                      return <span key={pIdx} className="inline">{part}</span>;
                    })}
                  </div>
                ) : (
                  /* Dạng gõ câu trả lời ngắn tự do */
                  <>
                    <RichTextContent
                      as="h2"
                      text={currentQ.question}
                      variant="dark"
                      className="text-sm sm:text-xl md:text-2xl font-normal text-white mb-4 sm:mb-6 max-w-6xl mx-auto leading-relaxed"
                    />
                    <form onSubmit={handleShortAnswerSubmit} className="w-full">
                      <input
                        type="text"
                        autoFocus
                        disabled={Boolean(answeredState)}
                        value={shortInputText}
                        onChange={(e) => setShortInputText(e.target.value)}
                        placeholder="Gõ đáp án của bạn vào đây..."
                        className="w-full px-4 sm:px-6 py-3 sm:py-4 rounded-xl sm:rounded-2xl text-center text-sm sm:text-base font-normal bg-black/40 border-2 border-white/20 text-white outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/20 shadow-inner"
                      />
                    </form>
                  </>
                ),
                'max-h-40 sm:max-h-52'
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TRƯỜNG HỢP F: DẠNG TỰ LUẬN - CHẤM ĐIỂM BẰNG AI GEMINI */}
        {/* ============================================================== */}
        {currentQ.type === 'essay' && (
          <div className="w-full max-w-full px-2 sm:px-4 md:px-6 flex flex-col items-center">
            {/* Box Đề bài tự luận - Thêm padding và margin an toàn */}
            <div className="w-full bg-black/35 backdrop-blur-md border border-white/15 rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-center shadow-2xl mb-4 sm:mb-6 relative mt-1">
              <span className="text-[11px] sm:text-xs text-slate-400 block font-mono mb-2">
                {currentIdx + 1}/{questions.length}
              </span>
              {renderQuestionWithMedia(
                currentQ,
                <RichTextContent
                  as="h2"
                  text={currentQ.question}
                  variant="dark"
                  className="text-sm sm:text-xl md:text-2xl font-normal text-white leading-relaxed max-w-6xl mx-auto"
                />
              )}
            </div>

            {/* Khung Soạn thảo tự luận TO RỘNG */}
            <div className="w-full bg-black/40 backdrop-blur-md border border-white/15 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-2xl flex flex-col gap-2.5 sm:gap-3">
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span>Khung làm bài:</span>
                <span className="font-mono text-slate-400 text-[11px] sm:text-xs">
                  {essayAnswer.trim().length === 0 ? 0 : essayAnswer.trim().split(/\s+/).length} từ | {essayAnswer.length} ký tự
                </span>
              </div>

              <textarea
                rows={6}
                disabled={Boolean(answeredState) || isGradingEssay}
                value={essayAnswer}
                onChange={(e) => setEssayAnswer(e.target.value)}
                placeholder="Nhập nội dung bài làm tự luận của bạn tại đây..."
                className="w-full p-3 sm:p-5 rounded-xl sm:rounded-2xl text-xs sm:text-base font-normal leading-relaxed bg-[#240620]/90 border-2 border-white/15 text-white placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-400/20 transition-all resize-y min-h-[140px] sm:min-h-[180px]"
              />
            </div>

            {/* Khung kết quả đánh giá của AI nếu đã chấm */}
            {essayAiResult && (
              <div className="w-full mt-3 sm:mt-4 bg-[#230922]/90 border border-emerald-500/40 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-2.5">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
                    <span className="font-semibold text-emerald-300 text-xs sm:text-base">
                      Đánh giá từ AI:
                    </span>
                  </div>
                  <div className="px-2.5 py-0.5 sm:px-3.5 sm:py-1 rounded-lg sm:rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold text-xs sm:text-base">
                    Điểm số: {essayAiResult.score}/{essayAiResult.maxScore || 10}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-2.5">
                  {essayAiResult.feedback}
                </p>

                {essayAiResult.strengths?.length > 0 && (
                  <div className="mb-2">
                    <span className="text-xs font-semibold text-teal-300 block mb-0.5">✓ Điểm mạnh:</span>
                    <ul className="list-disc list-inside text-[11px] sm:text-xs text-slate-300 space-y-0.5">
                      {essayAiResult.strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {essayAiResult.improvements?.length > 0 && (
                  <div>
                    <span className="text-xs font-semibold text-amber-300 block mb-0.5">✎ Góp ý cải thiện:</span>
                    <ul className="list-disc list-inside text-[11px] sm:text-xs text-slate-300 space-y-0.5">
                      {essayAiResult.improvements.map((imp, idx) => (
                        <li key={idx}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </main>

      {/* 3. THANH FOOTER (TỐI ƯU RESPONSIVE CHO MOBILE) */}
      {answeredState ? (
        <footer className={`h-14 sm:h-16 px-4 sm:px-8 ${answeredState.isCorrect ? 'bg-[#1cb059]' : 'bg-[#e53e3e]'} flex items-center justify-center shrink-0 z-30 transition-colors shadow-2xl`}>
          {/* Cụm "Câu đúng" / "Câu sai" được căn chính giữa thanh trạng thái */}
          <div className="flex items-center gap-2 sm:gap-3 text-white font-black text-lg sm:text-2xl tracking-wide">
            {answeredState.isCorrect ? (
              <>
                <Check className="w-5 h-5 sm:w-7 sm:h-7 stroke-[3.5]" />
                <span>Câu đúng</span>
              </>
            ) : (
              <>
                <X className="w-5 h-5 sm:w-7 sm:h-7 stroke-[3.5]" />
                <span>Câu sai</span>
              </>
            )}
          </div>
        </footer>
      ) : (
        <footer className="h-14 sm:h-16 px-4 sm:px-8 bg-transparent border-t border-white/5 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-2">
            {/* Nút BỎ QUA câu hỏi ở góc trái */}
            <button
              onClick={handleSkipQuestion}
              className="h-9 sm:h-10 px-3.5 sm:px-5 bg-white/5 hover:bg-white/10 text-slate-200 text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer border border-white/10 backdrop-blur-xs inline-flex items-center justify-center"
              title="Bỏ qua câu hỏi này để làm sau"
            >
              Bỏ qua
            </button>

            {/* Nút mở danh sách các câu đã bỏ qua (biểu tượng mũi tên xoay ngược kèm số mũ góc trên phải) */}
            {activeSkippedIds.length > 0 && (
              <button
                onClick={() => setShowSkippedModal(true)}
                className="h-9 sm:h-10 px-2.5 sm:px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center backdrop-blur-xs"
                title={`Câu đã bỏ qua (${activeSkippedIds.length})`}
              >
                <span className="inline-flex items-start">
                  <RotateCcw className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-slate-200 mt-1" />
                  <span className="text-[11px] sm:text-xs font-extrabold leading-none text-white ml-0.5 -mt-0.5">
                    {activeSkippedIds.length}
                  </span>
                </span>
              </button>
            )}
          </div>

          <div>
            {/* NÚT GỬI CÂU TRẢ LỜI Ở GÓC PHẢI:
                - Đối với trắc nghiệm 1 đáp án (type === 'single' hoặc không set type): KHÔNG hiển thị nút này (người dùng bấm chọn đáp án là chấm ngay).
                - Đối với tất cả các dạng khác (multiple, short_answer, fill_blank, essay, categorize, drag_drop, true_false_multi): hiển thị nút Gửi câu trả lời.
            */}
            {currentQ.type === 'multiple' ? (
              <button
                onClick={handleSubmitMultipleChoice}
                disabled={multiSelectedOpts.length === 0 || Boolean(answeredState)}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                Gửi câu trả lời
              </button>
            ) : (currentQ.type === 'short_answer' || currentQ.type === 'fill_blank') ? (
              <button
                onClick={handleShortAnswerSubmit}
                disabled={
                  currentQ.blanks
                    ? !currentQ.blanks.every(b => (clozeAnswers[b.id] || '').trim().length > 0)
                    : !shortInputText.trim()
                }
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                Gửi câu trả lời
              </button>
            ) : currentQ.type === 'essay' ? (
              <button
                onClick={essayAiResult ? handleNext : handleGradeEssayWithAI}
                disabled={!essayAnswer.trim() || isGradingEssay}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                {isGradingEssay ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin text-white" />
                    <span>Đang chấm...</span>
                  </>
                ) : (
                  <span>Gửi câu trả lời</span>
                )}
              </button>
            ) : currentQ.type === 'categorize' ? (
              <button
                onClick={handleSubmitCategorize}
                disabled={Boolean(answeredState) || Object.values(columnAssignments).every(arr => !arr || arr.length === 0)}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                Gửi câu trả lời
              </button>
            ) : currentQ.type === 'drag_drop' ? (
              <button
                onClick={handleSubmitDragDrop}
                disabled={Boolean(answeredState) || Object.keys(sentenceSlots).length === 0}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                Gửi câu trả lời
              </button>
            ) : (currentQ.type === 'true_false_multi' || currentQ.type === 'true_false') ? (
              (() => {
                if (!activePartObj) return null;
                const currentPartKey = activePartObj.id || activePartId;
                const evalRes = evaluatePartResult(activePartObj, multiTfAnswers[currentPartKey]);
                if (evalRes.isFillBlank && !evalRes.answered) {
                  return (
                    <button
                      onClick={() => handleSelectFillBlankPart(currentPartKey, partInputText)}
                      disabled={!partInputText.trim() || Boolean(answeredState)}
                      className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
                    >
                      Gửi câu trả lời
                    </button>
                  );
                }
                return null;
              })()
            ) : (!currentQ.type || currentQ.type === 'single') ? (
              /* Trắc nghiệm 1 đáp án: KHÔNG hiển thị nút Gửi câu trả lời */
              null
            ) : (
              <button
                onClick={handleNext}
                disabled={!hasAnsweredCurrent}
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2"
              >
                Gửi câu trả lời
              </button>
            )}
          </div>
        </footer>
      )}

      {/* MODAL DANH SÁCH CÁC CÂU HỎI ĐÃ BỎ QUA ĐỂ LÀM LẠI (TRONG SUỐT GLASSMORPHISM ĐỒNG BỘ) */}
      {showSkippedModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-black/40 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl max-w-lg w-full p-6 text-left shadow-2xl animate-in fade-in zoom-in-95 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0 mb-4">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-white" />
                <h3 className="text-base sm:text-lg font-bold text-white">
                  Danh sách câu hỏi đã bỏ qua ({activeSkippedIds.length})
                </h3>
              </div>
              <button
                onClick={() => setShowSkippedModal(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 mb-3 shrink-0">
              Bấm vào câu hỏi bất kỳ dưới đây để nhảy tới và làm lại:
            </p>

            <div className="overflow-y-auto space-y-2.5 flex-1 pr-1">
              {activeSkippedIds.length === 0 ? (
                <div className="py-8 text-center text-emerald-400 text-xs sm:text-sm font-bold">
                  Bạn đã hoàn thành tất cả các câu hỏi từng bỏ qua!
                </div>
              ) : (
                activeSkippedIds.map((qId) => {
                  const targetIdx = questions.findIndex(q => q.id === qId);
                  const qObj = questions[targetIdx];
                  if (!qObj) return null;

                  return (
                    <div
                      key={qId}
                      onClick={() => handleJumpToQuestion(targetIdx)}
                      className="p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-white/10 text-white font-bold text-xs flex items-center justify-center shrink-0 border border-white/15">
                          {targetIdx + 1}
                        </span>
                        <RichTextContent
                          as="div"
                          text={qObj.question}
                          variant="dark"
                          className="text-xs sm:text-sm text-slate-200 line-clamp-2 font-normal group-hover:text-white"
                        />
                      </div>

                      <button className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 font-semibold text-xs shrink-0 backdrop-blur-xs transition-all cursor-pointer">
                        Làm lại
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-white/10 mt-3 flex items-center justify-between gap-2 shrink-0">
              <button
                onClick={() => {
                  setShowSkippedModal(false);
                  if (isRetryRound) {
                    submitFinalExam();
                  } else {
                    startRetryRoundIfNeededOrSubmit();
                  }
                }}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 transition-all cursor-pointer backdrop-blur-xs"
              >
                {isRetryRound || !exam?.retryWrongAnswers ? 'Nộp bài ngay' : 'Tiếp tục'}
              </button>
              <button
                onClick={() => setShowSkippedModal(false)}
                className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all cursor-pointer backdrop-blur-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP KÍNH MỜ TIẾP TỤC TIẾN ĐỘ ĐANG LÀM DỞ */}
      {showResumeModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-black/45 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl animate-in fade-in zoom-in-95">
            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">Tiếp tục bài kiểm tra?</h3>
            <p className="text-xs sm:text-sm text-slate-300 mb-6 leading-relaxed">
              {isRetryRound ? (
                <>
                  Bạn đang làm dở vòng <span className="text-white font-bold">Làm lại câu sai ({Math.max(1, retryQueueIds.indexOf(currentQ.id) + 1)}/{retryQueueIds.length})</span>.
                </>
              ) : (
                <>
                  Tiến độ đã lưu: <span className="text-white font-bold">{Object.keys(selectedAnswers).length}/{questions.length} câu ({questions.length > 0 ? Math.round((Object.keys(selectedAnswers).length / questions.length) * 100) : 0}%)</span>.
                </>
              )}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={performResetProgress}
                className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/15 transition-all cursor-pointer backdrop-blur-xs"
              >
                Làm lại từ đầu
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setShowResumeModal(false)}
                className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-900 shadow-lg transition-all cursor-pointer"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THOÁT / TẠM DỪNG BÀI KIỂM TRA */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-black/45 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl animate-in fade-in zoom-in-95">
            {!confirmResetInExit ? (
              <>
                <h3 className="text-lg sm:text-xl font-bold text-white mb-2">Tạm dừng bài kiểm tra?</h3>
                <p className="text-xs sm:text-sm text-slate-300 mb-6 leading-relaxed">
                  Tiến độ của bạn <span className="text-white font-bold">({questions.length > 0 ? Math.round((Object.keys(selectedAnswers).length / questions.length) * 100) : 0}%)</span> đã được lưu tự động. Bạn có thể quay lại làm tiếp bất kỳ lúc nào!
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(false)}
                    className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-900 shadow-lg transition-all cursor-pointer"
                  >
                    Tiếp tục
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitConfirm(false);
                      onBack();
                    }}
                    className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all cursor-pointer backdrop-blur-xs"
                  >
                    Lưu & Thoát ra
                  </button>
                </div>

                {(currentIdx > 0 || Object.keys(selectedAnswers).length > 0 || isRetryRound) && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetInExit(true)}
                    className="w-full mt-2.5 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10 hover:border-rose-400/30 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Làm lại từ đầu</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <h3 className="text-lg sm:text-xl font-bold text-white mb-2">Làm lại từ đầu?</h3>
                <p className="text-xs sm:text-sm text-slate-300 mb-6 leading-relaxed">
                  Toàn bộ tiến độ hiện tại sẽ được đặt lại để bạn bắt đầu mới từ <span className="text-white font-bold">Câu 1</span>.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setConfirmResetInExit(false)}
                    className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all cursor-pointer backdrop-blur-xs"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={performResetProgress}
                    className="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-bold bg-rose-500 hover:bg-rose-600 text-white shadow-lg transition-all cursor-pointer"
                  >
                    Làm lại từ đầu
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
