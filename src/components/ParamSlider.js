import React, { useRef } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

/**
 * Thanh trượt gọn nhẹ tự viết (không thêm dependency), chạy cả web lẫn native.
 *
 * Toạ độ chạm dùng pageX (toạ độ màn hình) + đo vị trí rãnh bằng
 * measureInWindow lúc bắt đầu chạm — KHÔNG dùng locationX vì trên native nó
 * tính tương đối với phần tử con bé nhất bị chạm trúng (núm/vạch màu) làm giá
 * trị nhảy loạn. Con bên trong đặt pointerEvents="none" để không nhận chạm.
 * Kèm nút − / + chỉnh từng nấc cho chính xác trên màn hình nhỏ.
 */
export default function ParamSlider({ label, value, min, max, step = 1, onChange, th }) {
  const trackRef = useRef(null);
  const trackWRef = useRef(0);
  const originXRef = useRef(null);

  const frac = Math.max(0, Math.min(1, (value - min) / ((max - min) || 1)));
  const dec = Math.max(0, -Math.floor(Math.log10(step))); // số chữ số thập phân theo step

  const quant = (v) => {
    v = Math.round(v / step) * step;
    v = Math.max(min, Math.min(max, v));
    return parseFloat(v.toFixed(Math.min(10, dec + 1))); // tránh 0.30000000000000004
  };

  const applyPageX = (pageX) => {
    const w = trackWRef.current, ox = originXRef.current;
    if (!w || ox == null) return;
    const f = Math.max(0, Math.min(1, (pageX - ox) / w));
    const v = quant(min + f * (max - min));
    if (v !== value) onChange(v);
  };

  const onGrant = (evt) => {
    const pageX = evt.nativeEvent.pageX;
    if (trackRef.current && trackRef.current.measureInWindow) {
      trackRef.current.measureInWindow((x, _y, w) => {
        originXRef.current = x;
        if (w) trackWRef.current = w;
        applyPageX(pageX);
      });
    }
  };

  const onMove = (evt) => applyPageX(evt.nativeEvent.pageX);

  const nudge = (dir) => onChange(quant(value + dir * step));

  const fmt = v => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : `${v}`);

  const StepBtn = ({ dir, label: l }) => (
    <TouchableOpacity onPress={() => nudge(dir)} activeOpacity={0.6}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
      style={{
        width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: th.bdr,
        backgroundColor: th.iBg, alignItems: 'center', justifyContent: 'center',
      }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: th.ac, lineHeight: 18 }}>{l}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontSize: 12, color: th.ts, fontWeight: '600' }}>{label}</Text>
        <Text style={{ fontSize: 12, color: th.ac, fontWeight: '700' }}>{fmt(value)}</Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <StepBtn dir={-1} label="−" />

        <View
          ref={trackRef}
          onLayout={e => { trackWRef.current = e.nativeEvent.layout.width; }}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={onGrant}
          onResponderMove={onMove}
          style={{ flex: 1, paddingVertical: 12 }}   /* vùng chạm cao 30px */
        >
          {/* Phần vẽ không nhận chạm → toạ độ luôn tính theo rãnh cha */}
          <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: th.iBg }}>
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${frac * 100}%`, borderRadius: 3, backgroundColor: th.ac }} />
            <View style={{
              position: 'absolute', left: `${frac * 100}%`, top: -6, marginLeft: -9,
              width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff',
              borderWidth: 2, borderColor: th.ac,
            }} />
          </View>
        </View>

        <StepBtn dir={1} label="+" />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 40 }}>
        <Text style={{ fontSize: 10, color: th.ts }}>{fmt(min)}</Text>
        <Text style={{ fontSize: 10, color: th.ts }}>{fmt(max)}</Text>
      </View>
    </View>
  );
}
