import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useApp, useTheme } from '../context/AppContext';
import { loadHistory, removeRun, clearHistory } from '../utils/storage';
import { buildYExact } from '../utils/exact';

const icons = { 1: '📈', 2: '⚙️', 3: '🌍', 4: '💼' };
const bCols = { 1: '#10b981', 2: '#f59e0b', 3: '#ef4444', 4: '#8b5cf6' };

// Tóm tắt tham số đầu vào thành 1 dòng, ví dụ "m=147.8 · k=1460 · A=0.045 · N=30"
function paramsLine(inputParams) {
  if (!inputParams) return '';
  return Object.entries(inputParams)
    .filter(([k]) => k !== 'modelId')
    .map(([k, v]) => `${k}=${v}`)
    .join(' · ');
}

function fmtTs(iso, lang) {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${mi}`;
}

export default function HistoryScreen({ navigation }) {
  const { lang, T } = useApp();
  const th = useTheme();
  const [list, setList] = useState([]);

  // Nạp lại mỗi lần màn hình được focus (sau khi giải bài mới rồi quay lại)
  useFocusEffect(useCallback(() => { setList(loadHistory()); }, []));

  const names = { 1: T.m1, 2: T.m2, 3: T.m3, 4: T.m4 };

  const openEntry = (entry) => {
    const res = { ...entry.res };
    res.yExact = buildYExact(res); // dựng lại function từ metadata đã lưu
    navigation.navigate('Result', { results: res });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: th.bdr }}>
        <TouchableOpacity onPress={() => navigation.goBack()}
          style={{ padding: 8, borderRadius: 10, borderWidth: 1, borderColor: th.bdr, backgroundColor: th.cBg }}>
          <Text style={{ color: th.tx }}>‹ {T.home}</Text>
        </TouchableOpacity>
        <Text style={{ flex: 1, textAlign: 'right', fontWeight: '600', fontSize: 15, color: th.tx }}>🕘 {T.historyTitle}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {list.length === 0 && (
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>🗂</Text>
            <Text style={{ fontSize: 14, color: th.ts }}>{T.historyEmpty}</Text>
          </View>
        )}

        {list.length > 0 && (
          <Text style={{ fontSize: 12, color: th.ts, marginBottom: 12 }}>{T.historyHint}</Text>
        )}

        {list.map(entry => (
          <TouchableOpacity key={entry.id} onPress={() => openEntry(entry)} activeOpacity={0.7}
            style={{
              backgroundColor: th.cBg, borderRadius: 14, padding: 14, marginBottom: 10,
              borderWidth: 1, borderColor: th.bdr, borderLeftWidth: 4, borderLeftColor: bCols[entry.mdl] || th.ac,
              flexDirection: 'row', alignItems: 'center', gap: 12,
            }}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: (bCols[entry.mdl] || th.ac) + '18', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20 }}>{icons[entry.mdl] || '📊'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 14, color: th.tx, marginBottom: 2 }}>{names[entry.mdl] || `Model ${entry.mdl}`}</Text>
              {!!paramsLine(entry.res?.inputParams) && (
                <Text style={{ fontSize: 11, color: th.ts, marginBottom: 2 }} numberOfLines={1}>{paramsLine(entry.res.inputParams)}</Text>
              )}
              <Text style={{ fontSize: 11, color: th.ts }}>{fmtTs(entry.ts, lang)}</Text>
            </View>
            <TouchableOpacity onPress={() => setList(removeRun(entry.id))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ padding: 8, borderRadius: 8, backgroundColor: th.iBg }}>
              <Text style={{ fontSize: 13 }}>🗑</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}

        {list.length > 0 && (
          <TouchableOpacity onPress={() => setList(clearHistory())} activeOpacity={0.7}
            style={{ alignSelf: 'center', marginTop: 8, paddingVertical: 9, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, borderColor: '#ef4444' + '55' }}>
            <Text style={{ fontSize: 13, color: '#ef4444', fontWeight: '600' }}>🗑 {T.historyClear}</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
