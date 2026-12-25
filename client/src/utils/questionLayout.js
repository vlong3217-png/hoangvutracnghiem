import { stripRichText } from './richText';

/**
 * Kiểm tra xem danh sách đáp án có nên tự động chuyển sang bố cục dọc hay không
 * để tránh tràn chữ khi đáp án dài hoặc có nhiều phương án.
 */
export function shouldUseVerticalLayout(options = []) {
  if (!Array.isArray(options) || options.length === 0) return false;
  if (options.length > 4) return true;

  const totalLength = options.reduce((sum, opt) => {
    const raw = typeof opt === 'string' ? opt : opt?.text;
    const text = stripRichText(raw || '');
    return sum + text.length;
  }, 0);

  if (totalLength > 150) return true;

  return options.some((opt) => {
    const raw = typeof opt === 'string' ? opt : opt?.text;
    const text = stripRichText(raw || '');
    return text.length > 55 || text.includes('\n');
  });
}

/**
 * Xác định bố cục hiển thị của câu hỏi trắc nghiệm (ưu tiên cài đặt đã lưu, nếu chưa có thì tự động).
 */
export function resolveQuestionVerticalLayout(question) {
  if (!question) return false;
  if (typeof question.isVerticalLayout === 'boolean') return question.isVerticalLayout;
  if (question.layout === 'vertical') return true;
  if (question.layout === 'horizontal') return false;
  return shouldUseVerticalLayout(question.options);
}
