/**
 * Module đánh giá kết quả bài thi trắc nghiệm đa định dạng
 * Hỗ trợ 7 dạng câu hỏi: single, multiple, true_false_multi, short_answer/fill_blank, drag_drop, categorize, essay
 */

import { normalizeSentences } from '../utils/dragDrop';
import { normalizeComparableText } from '../utils/richText';

export function evaluateUserAnswers(questions = [], selectedAnswers = {}) {
  const safeQuestions = Array.isArray(questions) ? questions : [];
  let correctCount = 0;

  const evaluatedQuestions = safeQuestions.map(q => {
    const userAns = selectedAnswers[q.id];
    let isCorrect = false;

    if (!q.type || q.type === 'single') {
      const correctPossible = Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer];
      isCorrect = userAns !== undefined && userAns !== null && userAns !== '' &&
        correctPossible.some(c => c === userAns || String(c).trim() === String(userAns).trim());
    } else if (q.type === 'multiple') {
      const correctList = Array.isArray(q.correctAnswer)
        ? [...q.correctAnswer].map(c => String(c).trim()).filter(Boolean).sort()
        : [String(q.correctAnswer || '').trim()].filter(Boolean);
      const userList = Array.isArray(userAns)
        ? [...userAns].map(c => String(c).trim()).filter(Boolean).sort()
        : [];
      isCorrect = correctList.length > 0 && JSON.stringify(correctList) === JSON.stringify(userList);
    } else if (q.type === 'true_false_multi' || q.type === 'true_false') {
      const subAns = typeof userAns === 'object' && userAns !== null ? userAns : {};
      const seenPartIds = new Set();
      const parts = (q.parts || []).map((p, idx) => {
        let id = p?.id;
        if (id === undefined || id === null || id === '' || seenPartIds.has(String(id))) {
          id = String.fromCharCode(65 + idx);
        }
        seenPartIds.add(String(id));
        return { ...p, id };
      });
      const correctParts = parts.filter(p => {
        const isFill = p.type === 'fill_blank' || (p.correctAnswer !== undefined && p.correctAnswer !== '' && p.type !== 'true_false');
        if (isFill) {
          const userVal = String(subAns[p.id] || '').trim().toLowerCase();
          const accepted = Array.isArray(p.correctAnswer)
            ? p.correctAnswer.map(c => String(c).trim().toLowerCase())
            : String(p.correctAnswer || '').split(/[,|]/).map(c => c.trim().toLowerCase()).filter(Boolean);
          return userVal.length > 0 && accepted.includes(userVal);
        } else {
          const expected = p.isCorrect !== undefined ? Boolean(p.isCorrect) : (p.correct !== undefined ? Boolean(p.correct) : true);
          return subAns[p.id] !== undefined && Boolean(subAns[p.id]) === expected;
        }
      });
      isCorrect = parts.length > 0 && correctParts.length === parts.length;
    } else if (q.type === 'short_answer' || q.type === 'fill_blank') {
      if (q.blanks && q.blanks.length > 0) {
        const clozeAns = typeof userAns === 'object' && userAns !== null ? userAns : {};
        isCorrect = q.blanks.every(b => {
          const val = (clozeAns[b.id] || '').trim().toLowerCase();
          const accepted = Array.isArray(b.correctAnswer)
            ? b.correctAnswer.map(c => String(c).toLowerCase().trim())
            : [String(b.correctAnswer || '').toLowerCase().trim()];
          return val.length > 0 && accepted.includes(val);
        });
      } else {
        const formattedUser = (userAns || '').toString().trim().toLowerCase();
        const correctPossible = Array.isArray(q.correctAnswer)
          ? q.correctAnswer.map(c => String(c).trim().toLowerCase())
          : [String(q.correctAnswer || '').trim().toLowerCase()];
        isCorrect = formattedUser.length > 0 && correctPossible.includes(formattedUser);
      }
    } else if (q.type === 'drag_drop') {
      const userSlots = typeof userAns === 'object' && userAns !== null ? userAns : {};
      const sentences = normalizeSentences(q.sentences || []);
      isCorrect = sentences.length > 0 && sentences.every(s => {
        const userChoice = normalizeComparableText(userSlots[s.id] || '');
        const correctChoice = normalizeComparableText(s.correctWord || s.correctItemId || s.correctAnswer || '');
        return userChoice.length > 0 && userChoice === correctChoice;
      });
    } else if (q.type === 'categorize') {
      const userAssignments = typeof userAns === 'object' && userAns !== null ? userAns : {};
      const items = q.items || [];
      const distractorTexts = (q.distractors || [])
        .map(d => normalizeComparableText(typeof d === 'string' ? d : (d?.text || '')))
        .filter(Boolean);

      const validItems = items.filter(it => !it.isDistractor && (it.categoryId || it.targetCategory) && it.categoryId !== 'distractor');
      const allValidMatch = validItems.length > 0 && validItems.every(it => {
        const targetColId = it.categoryId || it.targetCategory;
        const targetCol = userAssignments[targetColId] || [];
        return targetCol.some(cItem => cItem.id === it.id || normalizeComparableText(cItem.text) === normalizeComparableText(it.text));
      });

      let hasDistractorOrWrong = false;
      Object.entries(userAssignments).forEach(([colId, colItems]) => {
        (colItems || []).forEach(cItem => {
          const cText = normalizeComparableText(cItem.text);
          if (cItem.isDistractor || !cItem.categoryId || cItem.categoryId === 'distractor' || distractorTexts.includes(cText)) {
            hasDistractorOrWrong = true;
          } else if (cItem.categoryId !== colId) {
            hasDistractorOrWrong = true;
          }
        });
      });

      isCorrect = allValidMatch && !hasDistractorOrWrong;
    } else if (q.type === 'essay') {
      const essayObj = typeof userAns === 'object' && userAns !== null ? userAns : { text: userAns };
      const aiScore = essayObj?.aiResult?.score ?? (essayObj?.score ?? 0);
      const maxScore = q.maxScore || 10;
      isCorrect = aiScore >= (maxScore * 0.5);
    } else {
      isCorrect = Boolean(userAns);
    }

    if (isCorrect) correctCount += 1;

    return {
      ...q,
      userAns,
      isCorrect
    };
  });

  const totalQuestions = safeQuestions.length;
  const incorrectCount = Math.max(0, totalQuestions - correctCount);
  const accuracyPercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // Tính chuỗi câu đúng liên tiếp dài nhất (Max Streak)
  let currentRun = 0;
  let maxStreak = 0;
  evaluatedQuestions.forEach(q => {
    if (q.isCorrect) {
      currentRun += 1;
      if (currentRun > maxStreak) maxStreak = currentRun;
    } else {
      currentRun = 0;
    }
  });

  return {
    evaluatedQuestions,
    correctCount,
    totalQuestions,
    incorrectCount,
    accuracyPercent,
    maxStreak
  };
}

