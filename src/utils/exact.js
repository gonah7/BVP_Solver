/**
 * Dựng lại hàm nghiệm chính xác yExact từ metadata server trả về.
 * Function không serialize được (khi lưu lịch sử / truyền route), nên mọi nơi
 * (InputScreen, panel slider, HistoryScreen) đều dựng lại qua helper này.
 *
 * Metadata theo mô hình (đúng các field client đang dùng):
 *  - mdl 1: w, Ac, Bc, mu      → x(t) = Ac·cos(wt) + Bc·sin(wt) + mu
 *  - mdl 2: w, A_amp           → x(t) = A_amp·sin(wt)
 *  - mdl 3: C1, C2             → u(r) = C1/r + C2
 *  - mdl 4: K0, KT (+ Te = điểm lưới cuối) → x(t) = K0 + (KT−K0)·t/Te
 */
export function buildYExact(res) {
  const mdl = res.mdl;
  if (mdl === 1) {
    const { w, Ac, Bc, mu } = res;
    return t => Ac * Math.cos(w * t) + Bc * Math.sin(w * t) + (mu || 0);
  }
  if (mdl === 2) {
    const { w, A_amp } = res;
    return t => A_amp * Math.sin(w * t);
  }
  if (mdl === 3) {
    const { C1, C2 } = res;
    return r => C1 / r + C2;
  }
  // mdl 4 — Te lấy từ điểm lưới cuối (miền [0, Te]) nếu không được echo
  const { K0, KT } = res;
  const Te = res.Te != null ? res.Te : (res.fdm?.t?.length ? res.fdm.t[res.fdm.t.length - 1] : 1);
  return t => K0 + (KT - K0) * (t / (Te || 1));
}

/**
 * Nghiệm chính xác tính CỤC BỘ từ tham số người dùng (không cần server) —
 * dùng cho preview tức thời khi kéo slider. Trả về { yExact, tEx, yEx, meta }.
 *  - mdl 2 (m, k, A):     ω = √(k/m), x(t) = A·sin(ωt) trên [0, 1]
 *  - mdl 3 (r1,T1,r2,T2): C1 = (T1−T2)/(1/r1 − 1/r2), C2 = T1 − C1/r1
 *  - mdl 4 (K0, KT, Te):  tuyến tính K0 → KT trên [0, Te]
 */
export function buildExactPreview(mdl, prm, nPts = 120) {
  let yExact, a, b, meta = {};
  if (mdl === 2) {
    const w = Math.sqrt(prm.k / prm.m);
    yExact = t => prm.A * Math.sin(w * t);
    a = 0; b = 1;
    meta = { w, A_amp: prm.A };
  } else if (mdl === 3) {
    const C1 = (prm.T1 - prm.T2) / (1 / prm.r1 - 1 / prm.r2);
    const C2 = prm.T1 - C1 / prm.r1;
    yExact = r => C1 / r + C2;
    a = prm.r1; b = prm.r2;
    meta = { C1, C2 };
  } else if (mdl === 4) {
    yExact = t => prm.K0 + (prm.KT - prm.K0) * (t / (prm.Te || 1));
    a = 0; b = prm.Te || 1;
    meta = { K0: prm.K0, KT: prm.KT, Te: prm.Te };
  } else {
    return null; // mdl 1: ω từ FFT server, không preview cục bộ được
  }
  const tEx = [], yEx = [];
  for (let i = 0; i <= nPts; i++) {
    const t = a + (i / nPts) * (b - a);
    tEx.push(t); yEx.push(yExact(t));
  }
  return { yExact, tEx, yEx, meta };
}
