/**
 * Chuẩn hóa id các câu ghép (drag_drop) để đảm bảo mỗi ô trống có id duy nhất.
 * Dữ liệu cũ có thể bị trùng id (do thêm/xóa câu), khiến 1 thẻ kéo vào hiện ở nhiều ô.
 * Hàm có tính xác định (deterministic) theo thứ tự gốc để chấm điểm luôn khớp.
 */
export function normalizeSentences(sentences = []) {
  if (!Array.isArray(sentences)) return [];
  const seen = new Set();
  return sentences.map((s, idx) => {
    let id = s?.id;
    if (id === undefined || id === null || id === '' || seen.has(String(id))) {
      id = `s-${idx + 1}`;
    }
    seen.add(String(id));
    return { ...s, id };
  });
}
