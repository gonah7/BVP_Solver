/**
 * Lưu lịch sử các lần giải. Web dùng localStorage (bền vững); native chưa cài
 * AsyncStorage nên rơi về bộ nhớ tạm trong phiên (đủ dùng, không thêm dependency).
 * Lưu bản JSON của kết quả — JSON.stringify tự bỏ qua yExact (function),
 * khi mở lại dựng lại bằng buildYExact().
 */
const KEY = 'bvpsolver_history_v1';
const MAX_ENTRIES = 20;
let mem = null; // fallback trong RAM khi không có localStorage

function readRaw() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage.getItem(KEY);
  } catch (e) { /* localStorage bị chặn → dùng RAM */ }
  return mem;
}

function writeRaw(val) {
  try {
    if (typeof localStorage !== 'undefined') { localStorage.setItem(KEY, val); return; }
  } catch (e) { /* rơi xuống RAM */ }
  mem = val;
}

export function loadHistory() {
  try {
    const raw = readRaw();
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

export function saveRun(res) {
  try {
    const list = loadHistory();
    const paramsKey = JSON.stringify(res.inputParams || {});
    // Không lưu trùng lần giải giống hệt lần mới nhất
    if (list[0] && list[0].mdl === res.mdl && JSON.stringify(list[0].res?.inputParams || {}) === paramsKey) return;
    const entry = {
      // id phải duy nhất kể cả 2 lần lưu trong cùng 1ms (Date.now() trùng)
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: new Date().toISOString(),
      mdl: res.mdl,
      res: JSON.parse(JSON.stringify(res)), // bỏ yExact (function) tự động
    };
    list.unshift(entry);
    if (list.length > MAX_ENTRIES) list.length = MAX_ENTRIES;
    writeRaw(JSON.stringify(list));
  } catch (e) { /* lưu thất bại (đầy quota…) → bỏ qua, không chặn luồng giải */ }
}

export function removeRun(id) {
  const list = loadHistory().filter(e => e.id !== id);
  writeRaw(JSON.stringify(list));
  return list;
}

export function clearHistory() {
  writeRaw(JSON.stringify([]));
  return [];
}
