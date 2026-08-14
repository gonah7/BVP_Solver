export const SERVER = 'https://bvp-final.onrender.com';

// Gọi server giải BVP một lần với payload cho trước; trả null nếu lỗi mạng.
// Dùng chung cho InputScreen, panel slider tương tác và màn hình Lịch sử.
export function solveOnce(payload) {
  return fetch(`${SERVER}/solve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).then(r => r.json()).catch(() => null);
}
