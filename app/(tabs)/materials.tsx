import { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  TextInput, RefreshControl, Modal, ScrollView,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { rawMaterialService } from '@/src/api/services';
import { RawMaterial } from '@/src/types';
import { useTheme } from '@/src/context/Themecontext';

const CAT_EMOJI: Record<string, string> = {
  PIEDRA: '🪨', BOLSA: '🛍️', CARBON: '🔥', AROMA: '🌿', OTRO: '📦',
};

const STOCK_CFG = {
  OK:         { color: '#34D399', bgKey: 'greenBg', label: '✅ OK'       },
  STOCK_BAJO: { color: '#F59E0B', bgKey: 'amberBg', label: '⚠️ Bajo'     },
  SIN_STOCK:  { color: '#EF4444', bgKey: 'redBg',   label: '🚫 Sin stock' },
};

const STOCK_OPTIONS = [
  { val: 'all',  label: 'Todos' },
  { val: 'low',  label: '⚠️ Stock bajo' },
  { val: 'zero', label: '🚫 Sin stock'  },
];

// ─── Dropdown ─────────────────────────────────────────────────
function Dropdown({ value, onChange, options, placeholder, C }: {
  value: string; onChange: (v: string) => void;
  options: { val: string; label: string }[];
  placeholder: string; C: any;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.val === value);
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Text style={{ color: C.text, fontSize: 13, fontWeight: '600', flex: 1 }} numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </Text>
        <Text style={{ color: C.textMuted, fontSize: 12 }}>▼</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: '#00000060' }} activeOpacity={1} onPress={() => setOpen(false)} />
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32 }}>
          <View style={{ width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 8 }} />
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase', paddingHorizontal: 20, marginBottom: 8 }}>{placeholder}</Text>
          {options.map(opt => (
            <TouchableOpacity
              key={opt.val}
              onPress={() => { onChange(opt.val); setOpen(false); }}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: value === opt.val ? C.orangeBg : 'transparent' }}
            >
              <Text style={{ color: value === opt.val ? C.orange : C.text, fontSize: 15, fontWeight: value === opt.val ? '700' : '500' }}>{opt.label}</Text>
              {value === opt.val && <Text style={{ color: C.orange }}>✓</Text>}
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
    </>
  );
}

// ─── Modal agregar stock ──────────────────────────────────────
function AddStockModal({ material, onClose, onDone, C }: {
  material: RawMaterial; onClose: () => void; onDone: () => void; C: any;
}) {
  const [qty,     setQty]     = useState('');
  const [reason,  setReason]  = useState('');
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    const q = parseFloat(qty);
    if (!q || q <= 0) { Alert.alert('Error', 'Ingresá una cantidad válida'); return; }
    setLoading(true);
    try {
      await rawMaterialService.addStock(material.id, q, reason || 'Carga manual');
      Alert.alert('✅ Listo', `${q} ${material.unit} agregados a ${material.name}`);
      onDone(); onClose();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'No se pudo agregar stock');
    } finally { setLoading(false); }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: C.border }}>
          <Text style={{ fontSize: 20, fontWeight: '900', color: C.text }}>Agregar Stock</Text>
          <TouchableOpacity onPress={onClose}><Text style={{ color: C.textSub, fontWeight: '700' }}>✕</Text></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 28 }}>{CAT_EMOJI[material.category] ?? '📦'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{material.name}</Text>
              <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>
                {material.sku} · Stock actual: <Text style={{ color: C.orange }}>{material.stock} {material.unit}</Text>
              </Text>
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Cantidad ({material.unit}) *</Text>
            <TextInput
              style={{ backgroundColor: C.inputBg, borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: C.text, fontSize: 15 }}
              value={qty} onChangeText={setQty}
              keyboardType="numeric" placeholder="Ej: 100" placeholderTextColor={C.textMuted}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Motivo</Text>
            <TextInput
              style={{ backgroundColor: C.inputBg, borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: C.text, fontSize: 15, height: 80, textAlignVertical: 'top' }}
              value={reason} onChangeText={setReason}
              placeholder="Ej: Compra proveedor, Ajuste inventario..." placeholderTextColor={C.textMuted}
              multiline
            />
          </View>
          <TouchableOpacity
            style={{ backgroundColor: C.orange, borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: loading ? 0.6 : 1 }}
            onPress={handle} disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>+ Agregar Stock</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Card de material ─────────────────────────────────────────
function MaterialCard({ item, onAddStock, C }: { item: RawMaterial; onAddStock: (m: RawMaterial) => void; C: any }) {
  const sc  = STOCK_CFG[item.stock_status];
  const pct = item.min_stock > 0 ? Math.min(Math.round((item.stock / (item.min_stock * 2)) * 100), 100) : 100;
  const barColor = item.stock_status === 'OK' ? '#34D399' : item.stock_status === 'STOCK_BAJO' ? '#F59E0B' : '#EF4444';

  return (
    <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 10, borderWidth: item.stock_status === 'SIN_STOCK' ? 1.5 : 1, borderColor: item.stock_status === 'SIN_STOCK' ? '#EF4444' : C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: C.dark ? 0 : 0.06, shadowRadius: 8, elevation: C.dark ? 0 : 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ fontSize: 24 }}>{CAT_EMOJI[item.category] ?? '📦'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{item.name}</Text>
          <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: 'monospace', marginTop: 2 }}>{item.sku} · {item.category}</Text>
        </View>
        <View style={{ backgroundColor: (C as any)[sc.bgKey], paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: sc.color }}>{sc.label}</Text>
        </View>
      </View>
      <View style={{ height: 6, backgroundColor: C.bg, borderRadius: 3, marginBottom: 12, overflow: 'hidden' }}>
        <View style={{ height: 6, borderRadius: 3, width: `${pct}%` as any, backgroundColor: barColor }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {[
          { label: 'Stock',     val: `${item.stock} ${item.unit}`,     color: sc.color },
          { label: 'Mínimo',    val: `${item.min_stock} ${item.unit}`, color: C.textSub },
          { label: 'Consumido', val: `${item.consumed} ${item.unit}`,  color: C.textSub },
        ].map(({ label, val, color }) => (
          <View key={label} style={{ flex: 1, backgroundColor: C.bg, borderRadius: 10, padding: 10 }}>
            <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>{label}</Text>
            <Text style={{ color, fontSize: 14, fontWeight: '800' }}>{val}</Text>
          </View>
        ))}
      </View>
      <TouchableOpacity
        style={{ backgroundColor: C.orangeBg, borderWidth: 1, borderColor: C.orangeBorder, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}
        onPress={() => onAddStock(item)} activeOpacity={0.8}
      >
        <Text style={{ color: C.orange, fontWeight: '800', fontSize: 14 }}>+ Agregar stock</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────
export default function MaterialsScreen() {
  const { colors: C } = useTheme();
  const [materials,   setMaterials]   = useState<RawMaterial[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [search,      setSearch]      = useState('');
  const [catFilter,   setCatFilter]   = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [addTarget,   setAddTarget]   = useState<RawMaterial | null>(null);

  const load = useCallback(async () => {
    try {
      const [mRes] = await Promise.all([rawMaterialService.getAll()]);
      setMaterials(mRes.data ?? []);
    } catch (_) {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const categories = useMemo(() =>
    ['all', ...[...new Set(materials.map(m => m.category))]],
    [materials]
  );

  const catOptions = useMemo(() => categories.map(c => ({
    val: c, label: c === 'all' ? 'Todas las categorías' : `${CAT_EMOJI[c] ?? '📦'} ${c}`,
  })), [categories]);

  const filtered = useMemo(() => {
    let list = materials;
    if (catFilter !== 'all') list = list.filter(m => m.category === catFilter);
    if (stockFilter === 'low')  list = list.filter(m => m.stock_status === 'STOCK_BAJO');
    if (stockFilter === 'zero') list = list.filter(m => m.stock_status === 'SIN_STOCK');
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(m => m.name.toLowerCase().includes(q) || m.sku.toLowerCase().includes(q));
    }
    return list.sort((a, b) => {
      const order = { SIN_STOCK: 0, STOCK_BAJO: 1, OK: 2 };
      return (order[a.stock_status] ?? 2) - (order[b.stock_status] ?? 2);
    });
  }, [materials, catFilter, stockFilter, search]);

  const sinStock  = materials.filter(m => m.stock_status === 'SIN_STOCK').length;
  const stockBajo = materials.filter(m => m.stock_status === 'STOCK_BAJO').length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 }}>
        <Text style={{ fontSize: 26, fontWeight: '900', color: C.text }}>Insumos 📦</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
          <View style={{ backgroundColor: C.redBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.red }}>🚫 {sinStock} sin stock</Text>
          </View>
          <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.amber }}>⚠️ {stockBajo} bajos</Text>
          </View>
        </View>
      </View>

      {/* Búsqueda */}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, marginHorizontal: 16, marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, height: 46 }}>
        <Text style={{ fontSize: 14, marginRight: 8 }}>🔍</Text>
        <TextInput
          style={{ flex: 1, color: C.text, fontSize: 14 }}
          value={search} onChangeText={setSearch}
          placeholder="Nombre o SKU..." placeholderTextColor={C.textMuted}
          autoCapitalize="none" autoCorrect={false}
        />
        {search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={{ color: C.textMuted, fontWeight: '700', paddingLeft: 8 }}>✕</Text></TouchableOpacity> : null}
      </View>

      {/* Filtros — 2 dropdowns */}
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Stock</Text>
          <Dropdown value={stockFilter} onChange={setStockFilter} options={STOCK_OPTIONS} placeholder="Stock" C={C} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Categoría</Text>
          <Dropdown value={catFilter} onChange={setCatFilter} options={catOptions} placeholder="Categoría" C={C} />
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <MaterialCard item={item} onAddStock={setAddTarget} C={C} />}
          contentContainerStyle={filtered.length === 0 ? { flex: 1, justifyContent: 'center', alignItems: 'center' } : { padding: 16, paddingTop: 8, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.orange} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 44 }}>📦</Text>
              <Text style={{ color: C.textMuted, fontSize: 15, fontWeight: '600' }}>Sin resultados</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {addTarget && <AddStockModal material={addTarget} onClose={() => setAddTarget(null)} onDone={load} C={C} />}
    </SafeAreaView>
  );
}