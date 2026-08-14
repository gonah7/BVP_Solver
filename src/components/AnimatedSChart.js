import React, { useRef } from 'react';
import { View, Text, Dimensions } from 'react-native';
import Svg, { Polyline, Circle, Line, Text as SvgText, Defs, ClipPath, Rect, G } from 'react-native-svg';

// Nội suy y tại vị trí x = xCut trên chuỗi (xs, ys) tăng dần theo x.
function valueAt(xs, ys, xCut) {
  if (xCut <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] >= xCut) {
      const x0 = xs[i - 1], x1 = xs[i];
      const t = x1 === x0 ? 0 : (xCut - x0) / (x1 - x0);
      return ys[i - 1] + t * (ys[i] - ys[i - 1]);
    }
  }
  return ys[ys.length - 1];
}

// Chuỗi điểm polyline của phần đường đã "vẽ dần" tới x = xCut.
function partialPoints(xs, ys, xCut, tX, tY) {
  const pts = [];
  for (let i = 0; i < xs.length; i++) {
    if (xs[i] <= xCut) {
      pts.push(`${tX(xs[i])},${tY(ys[i])}`);
    } else {
      if (i > 0) {
        const x0 = xs[i - 1], x1 = xs[i];
        const t = x1 === x0 ? 0 : (xCut - x0) / (x1 - x0);
        const yc = ys[i - 1] + t * (ys[i] - ys[i - 1]);
        pts.push(`${tX(xCut)},${tY(yc)}`);
      }
      break;
    }
  }
  return pts.join(' ');
}

/**
 * Biểu đồ nghiệm "vẽ dần" theo progress (0..1) + marker chạy dọc đường.
 * - Chạm/kéo trên biểu đồ → onSeek(fraction) để tra giá trị tại vị trí đó
 *   (đồng thời mô phỏng vật lý nhảy theo, vì dùng chung đồng hồ).
 * - vMn/vMx: cửa sổ nhìn (thu phóng/pan) trên trục x; dữ liệu ngoài cửa sổ
 *   được cắt bằng ClipPath. xMn/xMx luôn là toàn miền (để quy đổi progress).
 * - Bảng giá trị dưới biểu đồ hiển thị ĐỦ các đường tại x hiện tại.
 */
export default function AnimatedSChart({ datasets, progress = 1, isDark, xMn, xMx, vMn: vMnP, vMx: vMxP, onSeek }) {
  const W = Dimensions.get('window').width - 64, H = 220;
  const p = { l: 58, r: 12, t: 12, b: 26 };
  const cW = W - p.l - p.r, cH = H - p.t - p.b;

  let aY = [];
  datasets.forEach(d => { aY.push(...d.y); });
  const vMn = vMnP != null ? vMnP : xMn;
  const vMx = vMxP != null ? vMxP : xMx;
  const yMn = Math.min(...aY), yMx = Math.max(...aY);
  const vR = vMx - vMn || 1;
  const xR = xMx - xMn || 1;
  const yP = (yMx - yMn) * 0.08 || 1;
  const yLo = yMn - yP, yHi = yMx + yP, yR = yHi - yLo;

  const tX = v => p.l + ((v - vMn) / vR) * cW;
  const tY = v => p.t + cH - ((v - yLo) / yR) * cH;
  const gc = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
  const tc = isDark ? '#8899aa' : '#7a8a9a';
  const cols = ['#94a3b8', '#2563eb', '#10b981', '#f59e0b'];

  const xCut = xMn + progress * xR;
  const mx = tX(xCut);
  const markerY = datasets[0] ? valueAt(datasets[0].x, datasets[0].y, xCut) : 0;
  const my = tY(markerY);
  const markerInView = xCut >= vMn - 1e-12 && xCut <= vMx + 1e-12;

  const fmt = v => (Math.abs(v) >= 100 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(3) : v.toFixed(4));

  // Chạm/kéo → quy toạ độ chạm ra x trong cửa sổ nhìn → fraction toàn miền.
  // Dùng pageX + measureInWindow (KHÔNG dùng locationX — trên native nó tính
  // tương đối với phần tử SVG con bị chạm trúng nên toạ độ nhảy loạn).
  const wrapRef = useRef(null);
  const originXRef = useRef(null);
  const applyPageX = (pageX) => {
    if (originXRef.current == null) return;
    const lx = pageX - originXRef.current;
    const xVal = vMn + ((lx - p.l) / cW) * vR;
    onSeek((xVal - xMn) / xR);
  };
  const onGrant = (evt) => {
    if (!onSeek) return;
    const pageX = evt.nativeEvent.pageX;
    if (wrapRef.current && wrapRef.current.measureInWindow) {
      wrapRef.current.measureInWindow((x) => {
        originXRef.current = x;
        applyPageX(pageX);
      });
    }
  };
  const onMove = (evt) => { if (onSeek) applyPageX(evt.nativeEvent.pageX); };

  return (
    <View>
      <View
        ref={wrapRef}
        onStartShouldSetResponder={() => !!onSeek}
        onMoveShouldSetResponder={() => !!onSeek}
        onResponderTerminationRequest={() => false}
        onResponderGrant={onGrant}
        onResponderMove={onMove}
      >
        <Svg width={W} height={H} pointerEvents="none">
          <Defs>
            <ClipPath id="plotClip">
              <Rect x={p.l} y={p.t} width={cW} height={cH} />
            </ClipPath>
          </Defs>

          {[0, 1, 2, 3, 4].map(i => {
            const y = p.t + (i / 4) * cH, val = yHi - (i / 4) * yR;
            return (
              <React.Fragment key={i}>
                <Line x1={p.l} y1={y} x2={W - p.r} y2={y} stroke={gc} strokeWidth={1} />
                <SvgText x={p.l - 5} y={y + 4} fill={tc} fontSize={9} textAnchor="end">
                  {Math.abs(val) > 100 ? Math.round(val) : val.toFixed(3)}
                </SvgText>
              </React.Fragment>
            );
          })}
          {[0, 1, 2, 3, 4].map(i => {
            const x = p.l + (i / 4) * cW, val = vMn + (i / 4) * vR;
            return (
              <SvgText key={i} x={x} y={H - 6} fill={tc} fontSize={9} textAnchor="middle">
                {Math.abs(val) > 100 ? Math.round(val) : val.toFixed(1)}
              </SvgText>
            );
          })}

          <G clipPath="url(#plotClip)">
            {/* Đường nghiệm — vẽ dần tới xCut, cắt theo cửa sổ nhìn */}
            {datasets.map((d, di) => {
              const pts = partialPoints(d.x, d.y, xCut, tX, tY);
              if (!pts) return null;
              return (
                <React.Fragment key={di}>
                  <Polyline points={pts} fill="none" stroke={d.color || cols[di]}
                    strokeWidth={d.thick || 2} strokeDasharray={d.dash ? '6,4' : undefined} />
                  {d.dots && d.x.map((xv, i) => (
                    xv <= xCut
                      ? <Circle key={i} cx={tX(xv)} cy={tY(d.y[i])} r={2.5} fill={d.color || cols[di]} />
                      : null
                  ))}
                </React.Fragment>
              );
            })}

            {/* Đường dóng + marker */}
            {markerInView && progress > 0.001 && (
              <>
                <Line x1={mx} y1={p.t} x2={mx} y2={p.t + cH} stroke={'#2563eb'} strokeWidth={1} strokeDasharray="3,3" strokeOpacity={0.5} />
                <Circle cx={mx} cy={my} r={6} fill={'#2563eb'} fillOpacity={0.18} />
                <Circle cx={mx} cy={my} r={3.5} fill={'#2563eb'} />
              </>
            )}
          </G>
        </Svg>
      </View>

      {/* Bảng giá trị tại x hiện tại — đủ các đường */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
        <Text style={{ fontSize: 11, color: tc }}>x = <Text style={{ color: isDark ? '#e8ecf4' : '#1a2030', fontWeight: '700' }}>{fmt(xCut)}</Text></Text>
        {datasets.map((d, i) => (
          <Text key={i} style={{ fontSize: 11, color: tc }}>
            {d.label}: <Text style={{ color: d.color || cols[i], fontWeight: '700' }}>{fmt(valueAt(d.x, d.y, xCut))}</Text>
          </Text>
        ))}
      </View>
    </View>
  );
}
