import React from 'react';
import { View, Text, Dimensions } from 'react-native';
import Svg, {
  Polyline, Circle, Line, Rect, Text as SvgText, Defs, LinearGradient, Stop, Path,
} from 'react-native-svg';

// Nội suy tuyến tính (fallback khi không có yExact).
function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] >= x) {
      const t = (x - xs[i - 1]) / ((xs[i] - xs[i - 1]) || 1);
      return ys[i - 1] + t * (ys[i] - ys[i - 1]);
    }
  }
  return ys[ys.length - 1];
}

// Màu nhiệt: 0 = nguội (xanh) → 1 = nóng (đỏ).
function heatColor(f) {
  const stops = [[59, 130, 246], [16, 185, 129], [245, 158, 11], [239, 68, 68]];
  const g = Math.max(0, Math.min(1, f)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(g));
  const t = g - i;
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Zigzag lò-xo NẰM NGANG từ (xL,cy) tới (xR,cy).
function springPtsH(cy, xL, xR, coils, h) {
  const pts = [`${xL},${cy}`];
  const n = coils * 2;
  const seg = (xR - xL) / n;
  for (let i = 1; i < n; i++) {
    const x = xL + seg * i;
    const y = cy + (i % 2 ? h : -h);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push(`${xR},${cy}`);
  return pts.join(' ');
}

const fmt = v => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString()
  : Math.abs(v) >= 1 ? v.toFixed(3) : v.toFixed(4));

/**
 * Mô phỏng vật lý theo mô hình, đồng bộ với marker biểu đồ qua currentT.
 */
export default function PhysViz({ res, currentT, xMn, xMx, isDark, th, T }) {
  const W = Dimensions.get('window').width - 64;
  const H = 210;
  const cx = W / 2;

  const yAt = typeof res.yExact === 'function'
    ? res.yExact
    : (t) => interp(res.fdm.t, res.fdm.y, t);

  // Lấy mẫu miền để có min/max cho scale.
  const NS = 80;
  const ts = [], ys = [];
  for (let i = 0; i <= NS; i++) {
    const t = xMn + (i / NS) * (xMx - xMn);
    ts.push(t); ys.push(yAt(t));
  }
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const cur = yAt(currentT);

  const tc = isDark ? '#8899aa' : '#7a8a9a';
  const accent = th.ac;

  // ---- Nhãn dưới mỗi mô phỏng ----
  const labelUnit = { 1: '', 2: ' m', 3: ' K', 4: ` ${T.bil || ''}` }[res.mdl] || '';
  const timeUnit = { 1: ' ' + (T.days || ''), 2: ' s', 3: ' km', 4: ' ' + (T.years || '') }[res.mdl] || '';
  const timeSym = res.mdl === 3 ? 'r' : 't';
  const valSym = res.mdl === 3 ? 'u' : 'x';

  const Labels = () => (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 8 }}>
      <Text style={{ fontSize: 12, color: tc }}>
        {timeSym} = <Text style={{ color: accent, fontWeight: '700' }}>{res.mdl === 3 ? Math.round(currentT) : currentT.toFixed(2)}{timeUnit}</Text>
      </Text>
      <Text style={{ fontSize: 12, color: tc }}>
        {valSym}({timeSym}) = <Text style={{ color: accent, fontWeight: '700' }}>{fmt(cur)}{labelUnit}</Text>
      </Text>
    </View>
  );

  // ================= Mô hình 2 — Pít-tông lò-xo (NẰM NGANG) =================
  if (res.mdl === 2) {
    const A = res.A_amp || Math.max(Math.abs(yMin), Math.abs(yMax)) || 1;
    const H2 = 160;
    const yMid = 84;               // trục ngang của hệ
    const wallX = 22;              // mặt tường bên trái
    const blockW = 48, blockH = 46;
    const dieX = W - 32;           // mặt khuôn dập bên phải
    const eqX = wallX + (dieX - wallX) * 0.55;  // vị trí cân bằng của tâm khối
    const range = 44;              // biên độ pixel
    const massX = eqX + (cur / A) * range;      // x > 0 → tiến về khuôn dập
    const nearFeed = Math.abs(cur) < A * 0.06;  // gần vị trí cân bằng = thời điểm cấp phôi
    const railY = yMid + blockH / 2 + 6;

    return (
      <View>
        <Svg width={W} height={H2}>
          {/* Tường cố định bên trái */}
          <Rect x={wallX - 10} y={yMid - 44} width={10} height={88} rx={2} fill={isDark ? '#334155' : '#64748b'} />
          <Line x1={wallX} y1={yMid - 46} x2={wallX} y2={yMid + 46} stroke={tc} strokeWidth={1} />
          {/* Ray trượt */}
          <Line x1={wallX} y1={railY} x2={dieX + 12} y2={railY} stroke={tc} strokeWidth={1.5} strokeOpacity={0.6} />
          {/* Đường cân bằng (dọc) */}
          <Line x1={eqX} y1={yMid - 60} x2={eqX} y2={railY} stroke={accent} strokeWidth={1} strokeDasharray="4,4" strokeOpacity={0.4} />
          <SvgText x={eqX} y={railY + 12} fill={tc} fontSize={9} textAnchor="middle">0</SvgText>
          {/* Lò-xo nằm ngang: tường → khối m */}
          <Polyline points={springPtsH(yMid, wallX, massX - blockW / 2, 7, 13)} fill="none"
            stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth={2.5} strokeLinejoin="round" />
          {/* Khối m (pít-tông) trượt ngang */}
          <Rect x={massX - blockW / 2} y={yMid - blockH / 2} width={blockW} height={blockH} rx={6}
            fill={nearFeed ? '#ef4444' : accent} />
          <SvgText x={massX} y={yMid + 4} fill="#fff" fontSize={13} fontWeight="bold" textAnchor="middle">m</SvgText>
          {/* Khuôn dập bên phải */}
          <Rect x={dieX} y={yMid - 34} width={12} height={68} rx={2} fill={isDark ? '#3f2530' : '#7f1d1d'} opacity={0.55} />
          {nearFeed && (
            <SvgText x={(eqX + dieX) / 2} y={yMid - 52} fill="#ef4444" fontSize={11} fontWeight="bold" textAnchor="middle">
              {T.stampMark || '⭐'}
            </SvgText>
          )}
        </Svg>
        <Labels />
      </View>
    );
  }

  // ================= Mô hình 3 — Lát cắt nhiệt Trái Đất =================
  if (res.mdl === 3) {
    const cyc = H / 2 + 4;
    const maxR = 82;
    const r2 = xMx || 1;
    const pr = r => (r / r2) * maxR;               // bán kính pixel
    const uMin = Math.min(yMin, yMax), uMax = Math.max(yMin, yMax);
    const uNorm = u => (uMax === uMin ? 0.5 : (u - uMin) / (uMax - uMin));
    const rings = 34;
    const curPr = pr(currentT);

    return (
      <View>
        <Svg width={W} height={H}>
          {/* Các vòng nhiệt từ ngoài vào trong */}
          {Array.from({ length: rings }).map((_, i) => {
            const r = xMn + ((rings - i) / rings) * (xMx - xMn);
            const rad = pr(r);
            return <Circle key={i} cx={cx} cy={cyc} r={rad} fill="none"
              stroke={heatColor(uNorm(yAt(r)))} strokeWidth={maxR / rings + 1.2} />;
          })}
          {/* Lỗ lõi trong */}
          <Circle cx={cx} cy={cyc} r={pr(xMn)} fill={th.cBg} />
          <Circle cx={cx} cy={cyc} r={pr(xMn)} fill="none" stroke={tc} strokeWidth={1} strokeDasharray="3,3" />
          {/* Vòng đang xét (currentR) */}
          <Circle cx={cx} cy={cyc} r={curPr} fill="none" stroke="#fff" strokeWidth={2} strokeOpacity={0.9} />
          <Circle cx={cx + curPr} cy={cyc} r={4.5} fill="#fff" stroke={accent} strokeWidth={1.5} />
          <SvgText x={cx} y={cyc + 4} fill={tc} fontSize={9} textAnchor="middle">r₁</SvgText>
        </Svg>

        {/* Chú thích: màu = nhiệt độ u(r), thang từ uMin (xanh) → uMax (đỏ) */}
        <View style={{ marginTop: 6, alignItems: 'center' }}>
          <Text style={{ fontSize: 11, color: tc, marginBottom: 4 }}>🎨 {T.physM3LegendTemp}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 10, color: '#3b82f6', fontWeight: '700' }}>{Math.round(uMin).toLocaleString()} K</Text>
            <Svg width={Math.max(90, W - 190)} height={12}>
              <Defs>
                <LinearGradient id="heatLegend" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#3b82f6" />
                  <Stop offset="0.33" stopColor="#10b981" />
                  <Stop offset="0.66" stopColor="#f59e0b" />
                  <Stop offset="1" stopColor="#ef4444" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={Math.max(90, W - 190)} height={12} rx={6} fill="url(#heatLegend)" />
            </Svg>
            <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: '700' }}>{Math.round(uMax).toLocaleString()} K</Text>
          </View>
          <Text style={{ fontSize: 10, color: tc, marginTop: 4 }}>⚪ {T.physM3LegendRing}</Text>
        </View>
        <Labels />
      </View>
    );
  }

  // ================= Mô hình 4 — Tăng trưởng vốn =================
  if (res.mdl === 4) {
    const base = H - 26;
    const top = 22;
    const lo = Math.min(yMin, yMax), hi = Math.max(yMin, yMax);
    const frac = hi === lo ? 1 : (cur - lo) / (hi - lo);
    const barW = 96;
    const barH = (base - top) * (0.12 + 0.88 * frac);
    const barY = base - barH;

    return (
      <View>
        <Svg width={W} height={H}>
          <Defs>
            <LinearGradient id="capGrad" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#10b981" />
              <Stop offset="1" stopColor="#34d399" />
            </LinearGradient>
          </Defs>
          {/* Mốc K_T (đỉnh) và K₀ (đáy) */}
          <Line x1={cx - 80} y1={top} x2={cx + 80} y2={top} stroke={tc} strokeWidth={1} strokeDasharray="4,4" strokeOpacity={0.4} />
          <SvgText x={cx - 84} y={top + 3} fill={tc} fontSize={9} textAnchor="end">K_T</SvgText>
          <Line x1={cx - 80} y1={base} x2={cx + 80} y2={base} stroke={tc} strokeWidth={1.5} />
          <SvgText x={cx - 84} y={base + 3} fill={tc} fontSize={9} textAnchor="end">K₀</SvgText>
          {/* Cột vốn */}
          <Rect x={cx - barW / 2} y={barY} width={barW} height={barH} rx={8} fill="url(#capGrad)" />
          <SvgText x={cx} y={barY - 6} fill="#10b981" fontSize={13} fontWeight="bold" textAnchor="middle">
            {fmt(cur)}
          </SvgText>
          <SvgText x={cx} y={base + 3 - barH / 2} fill="#fff" fontSize={16} textAnchor="middle">₫</SvgText>
        </Svg>
        <Labels />
      </View>
    );
  }

  // ================= Mô hình 1 — Dao động giá =================
  {
    const midY = H / 2;
    const A = Math.max(Math.abs(yMin), Math.abs(yMax)) || 1;
    const range = 60;
    const bobY = midY - (cur / A) * range;
    // Sóng nền: mẫu đã có (ts, ys)
    const tX = t => 30 + ((t - xMn) / ((xMx - xMn) || 1)) * (W - 60);
    const yToPx = v => midY - (v / A) * range;
    const wavePts = ts.map((t, i) => `${tX(t).toFixed(1)},${yToPx(ys[i]).toFixed(1)}`).join(' ');
    const up = cur >= 0;

    return (
      <View>
        <Svg width={W} height={H}>
          <Line x1={20} y1={midY} x2={W - 20} y2={midY} stroke={accent} strokeWidth={1} strokeDasharray="4,4" strokeOpacity={0.35} />
          <Polyline points={wavePts} fill="none" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth={2} />
          {/* stem + bob */}
          <Line x1={tX(currentT)} y1={midY} x2={tX(currentT)} y2={bobY} stroke={up ? '#10b981' : '#ef4444'} strokeWidth={2} />
          <Circle cx={tX(currentT)} cy={bobY} r={9} fill={up ? '#10b981' : '#ef4444'} fillOpacity={0.2} />
          <Circle cx={tX(currentT)} cy={bobY} r={5} fill={up ? '#10b981' : '#ef4444'} />
          <SvgText x={tX(currentT)} y={bobY - 12} fill={up ? '#10b981' : '#ef4444'} fontSize={13} textAnchor="middle">
            {up ? '▲' : '▼'}
          </SvgText>
        </Svg>
        <Labels />
      </View>
    );
  }
}
