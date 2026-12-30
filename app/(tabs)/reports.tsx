import { useState, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Modal, FlatList, ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { inventoryService, stockReportService } from '@/src/api/services';
import { Product, StockReport, ReportPriority, ReportStatus } from '@/src/types';
import { useTheme } from '@/src/context/Themecontext';

const STATUS_CFG: Record<ReportStatus, { label: string; color: string; bgKey: string; dot: string }> = {
  PENDIENTE: { label: 'Pendiente', color: '#F59E0B', bgKey: 'amberBg', dot: '#F59E0B' },
  LEIDO:     { label: 'Leído',     color: '#60A5FA', bgKey: 'blueBg',  dot: '#3B82F6' },
  RESUELTO:  { label: 'Resuelto',  color: '#34D399', bgKey: 'greenBg', dot: '#10B981' },
  RECHAZADO: { label: 'Rechazado', color: '#F87171', bgKey: 'redBg',   dot: '#EF4444' },
};

const PRIORITY_CFG: Record<ReportPriority, { label: string; emoji: string; color: string; bgKey: string }> = {
  ALTA:  { label: 'Alta',  emoji: '🔴', color: '#EF4444', bgKey: 'redBg'   },
  MEDIA: { label: 'Media', emoji: '🟡', color: '#F59E0B', bgKey: 'amberBg' },
  BAJA:  { label: 'Baja',  emoji: '🟢', color: '#34D399', bgKey: 'greenBg' },
};

const STATUS_OPTIONS = [
  { val: 'all',       label: 'Todos'          },
  { val: 'PENDIENTE', label: '⏳ Pendientes'  },
  { val: 'LEIDO',     label: '👁️ Leídos'      },
  { val: 'RESUELTO',  label: '✅ Resueltos'   },
  { val: 'RECHAZADO', label: '❌ Rechazados'  },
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

// ─── Modal nuevo reporte ──────────────────────────────────────
function NewReportModal({ onClose, onDone, C }: { onClose: () => void; onDone: () => void; C: any }) {
  const [products,    setProducts]    = useState<Product[]>([]);
  const [search,      setSearch]      = useState('');
  const [selected,    setSelected]    = useState<Product | null>(null);
  const [qty,         setQty]         = useState('');
  const [priority,    setPriority]    = useState<ReportPriority>('MEDIA');
  const [notes,       setNotes]       = useState('');
  const [loading,     setLoading]     = useState(false);
  const [loadingProd, setLoadingProd] = useState(true);

  useFocusEffect(useCallback(() => {
    inventoryService.getProducts({ page: 1, limit: 1000 })
      .then(res => setProducts(res.products ?? []))
      .catch(() => setProducts([]))
      .finally(() => setLoadingProd(false));
  }, []));

  const criticalFirst = useMemo(() => {
    let list = products;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      const aLow = a.stock <= a.min_stock ? 0 : 1;
      const bLow = b.stock <= b.min_stock ? 0 : 1;
      return aLow - bLow;
    });
  }, [products, search]);

  const handleSubmit = async () => {
    if (!selected) { Alert.alert('Error', 'Seleccioná un producto'); return; }
    const q = parseInt(qty);
    if (!q || q <= 0) { Alert.alert('Error', 'Ingresá una cantidad válida'); return; }
    setLoading(true);
    try {
      await stockReportService.create({ product_id: selected.id, needed_quantity: q, priority, notes: notes.trim() || undefined });
      Alert.alert('✅ Enviado', 'El reporte fue enviado a Administración');
      onDone(); onClose();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error ?? 'No se pudo enviar el reporte');
    } finally { setLoading(false); }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 }} />

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 20, backgroundColor: '#EA580C', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: '#fff' }}>📋 Nuevo Reporte</Text>
            <Text style={{ fontSize: 12, color: '#FED7AA', marginTop: 2 }}>Notificá un faltante a Administración</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={{ padding: 8, backgroundColor: '#fff3', borderRadius: 20 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">

          {/* Producto */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Producto *</Text>
            {selected ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.blueBg, borderWidth: 1.5, borderColor: C.blue + '40', borderRadius: 14, padding: 14, gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{selected.name}</Text>
                  <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                    {selected.sku} · Stock: <Text style={{ color: selected.stock === 0 ? C.red : C.amber, fontWeight: '700' }}>{selected.stock}</Text>
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSelected(null)} style={{ padding: 8 }}>
                  <Text style={{ color: C.blue, fontSize: 12, fontWeight: '700' }}>Cambiar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Buscador */}
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.inputBg, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, height: 44 }}>
                  <Text style={{ fontSize: 14, marginRight: 8 }}>🔍</Text>
                  <TextInput
                    style={{ flex: 1, color: C.text, fontSize: 14 }}
                    value={search} onChangeText={setSearch}
                    placeholder="Buscar producto o SKU..." placeholderTextColor={C.textMuted}
                    autoCapitalize="none" autoCorrect={false}
                  />
                  {search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={{ color: C.textMuted, fontWeight: '700' }}>✕</Text></TouchableOpacity> : null}
                </View>

                {/* Lista scrollable de productos */}
                {loadingProd ? (
                  <ActivityIndicator color={C.orange} style={{ padding: 20 }} />
                ) : (
                  <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: 'hidden', maxHeight: 320 }}>
                    <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                      {criticalFirst.length === 0 ? (
                        <Text style={{ color: C.textMuted, textAlign: 'center', padding: 20, fontSize: 13 }}>Sin productos</Text>
                      ) : criticalFirst.map((prod, idx) => {
                        const isLow  = prod.stock <= prod.min_stock;
                        const isZero = prod.stock === 0;
                        return (
                          <TouchableOpacity
                            key={prod.id}
                            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 13, borderBottomWidth: idx < criticalFirst.length - 1 ? 1 : 0, borderBottomColor: C.border }}
                            onPress={() => { setSelected(prod); setSearch(''); if (isZero) setPriority('ALTA'); }}
                            activeOpacity={0.7}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={{ color: C.text, fontSize: 14, fontWeight: '700' }}>{prod.name}</Text>
                              <Text style={{ color: C.textMuted, fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>{prod.sku}</Text>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 4 }}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: isZero ? C.red : isLow ? C.amber : C.textMuted }}>Stock: {prod.stock}</Text>
                              {isZero && <View style={{ backgroundColor: C.redBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}><Text style={{ color: C.red, fontSize: 10, fontWeight: '700' }}>Sin stock</Text></View>}
                              {!isZero && isLow && <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}><Text style={{ color: C.amber, fontSize: 10, fontWeight: '700' }}>Stock bajo</Text></View>}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Cantidad */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Cantidad necesaria *</Text>
            <TextInput
              style={{ backgroundColor: C.inputBg, borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: C.text, fontSize: 15 }}
              value={qty} onChangeText={setQty}
              keyboardType="numeric" placeholder="Ej: 100" placeholderTextColor={C.textMuted}
            />
          </View>

          {/* Prioridad */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Prioridad *</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(['BAJA', 'MEDIA', 'ALTA'] as ReportPriority[]).map(p => {
                const pc = PRIORITY_CFG[p];
                const active = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 14, backgroundColor: active ? (C as any)[pc.bgKey] : C.inputBg, borderWidth: 1.5, borderColor: active ? pc.color : C.border }}
                    onPress={() => setPriority(p)}
                  >
                    <Text style={{ fontSize: 16 }}>{pc.emoji}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? pc.color : C.textMuted }}>{pc.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Notas */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub, textTransform: 'uppercase', letterSpacing: 0.8 }}>Notas adicionales</Text>
            <TextInput
              style={{ backgroundColor: C.inputBg, borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: C.text, fontSize: 15, height: 90, textAlignVertical: 'top' }}
              value={notes} onChangeText={setNotes}
              placeholder="Información adicional sobre el faltante..." placeholderTextColor={C.textMuted}
              multiline
            />
          </View>

          {/* Botones */}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <TouchableOpacity style={{ flex: 1, backgroundColor: C.inputBg, borderRadius: 14, paddingVertical: 15, alignItems: 'center', borderWidth: 1, borderColor: C.border }} onPress={onClose}>
              <Text style={{ color: C.textSub, fontWeight: '700', fontSize: 15 }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1.5, backgroundColor: '#EA580C', borderRadius: 14, paddingVertical: 15, alignItems: 'center', opacity: (loading || !selected) ? 0.6 : 1 }}
              onPress={handleSubmit} disabled={loading || !selected}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>📤 Enviar</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── ReportCard ───────────────────────────────────────────────
function ReportCard({ report, C }: { report: StockReport; C: any }) {
  const [expanded, setExpanded] = useState(false);
  const sc = STATUS_CFG[report.status];
  const pc = PRIORITY_CFG[report.priority];

  return (
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: C.dark ? 0 : 0.06, shadowRadius: 8, elevation: C.dark ? 0 : 2 }}>
      <TouchableOpacity onPress={() => setExpanded(e => !e)} activeOpacity={0.8}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 6 }} numberOfLines={1}>{report.product_name}</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: (C as any)[sc.bgKey], paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: sc.dot }} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: sc.color }}>{sc.label}</Text>
              </View>
              <View style={{ backgroundColor: (C as any)[pc.bgKey], paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: pc.color }}>{pc.emoji} {pc.label}</Text>
              </View>
            </View>
          </View>
          <Text style={{ color: C.textMuted, fontSize: 18 }}>{expanded ? '∧' : '∨'}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, backgroundColor: C.bg, borderRadius: 10, padding: 10 }}>
          {[
            { label: 'Stock actual', val: String(report.current_stock), color: report.current_stock === 0 ? C.red : C.amber },
            { label: 'Solicitado',   val: String(report.needed_quantity), color: C.blue },
            { label: 'Fecha',        val: new Date(report.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }), color: C.textSub },
          ].map(({ label, val, color }) => (
            <View key={label} style={{ flex: 1 }}>
              <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>{label}</Text>
              <Text style={{ color, fontSize: 15, fontWeight: '800' }}>{val}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
      {expanded && (
        <View style={{ marginTop: 12, gap: 8 }}>
          {report.notes ? (
            <View style={{ backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amber + '30', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: C.amber, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>📝 Mis notas</Text>
              <Text style={{ color: C.text, fontSize: 13, lineHeight: 18 }}>{report.notes}</Text>
            </View>
          ) : null}
          {report.admin_notes ? (
            <View style={{ backgroundColor: C.blueBg, borderWidth: 1, borderColor: C.blue + '40', borderRadius: 12, padding: 12 }}>
              <Text style={{ color: C.blue, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>💬 Respuesta Admin</Text>
              <Text style={{ color: C.text, fontSize: 13, lineHeight: 18 }}>{report.admin_notes}</Text>
            </View>
          ) : null}
          {report.reviewed_at ? (
            <Text style={{ color: C.textMuted, fontSize: 11, marginTop: 4 }}>
              📅 Revisado: {new Date(report.reviewed_at).toLocaleString('es-AR')}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

// ─── CriticalCard ─────────────────────────────────────────────
function CriticalCard({ product, onReport, C }: { product: Product; onReport: (p: Product) => void; C: any }) {
  const pct    = product.min_stock > 0 ? Math.min((product.stock / (product.min_stock * 2)) * 100, 100) : 0;
  const isZero = product.stock === 0;
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: isZero ? C.red : C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: C.dark ? 0 : 0.06, shadowRadius: 8, elevation: C.dark ? 0 : 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>{product.name}</Text>
          <Text style={{ fontSize: 11, color: C.textMuted, fontFamily: 'monospace', marginTop: 2 }}>{product.sku}</Text>
        </View>
        <View style={{ backgroundColor: isZero ? C.redBg : C.amberBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: isZero ? C.red : C.amber }}>{isZero ? '🚫 Sin stock' : '⚠️ Bajo'}</Text>
        </View>
      </View>
      <View style={{ height: 5, backgroundColor: C.bg, borderRadius: 3, marginBottom: 10, overflow: 'hidden' }}>
        <View style={{ height: 5, borderRadius: 3, width: `${pct}%` as any, backgroundColor: isZero ? C.red : C.amber }} />
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        <Text style={{ color: C.textSub, fontSize: 12, fontWeight: '600' }}>
          Stock: <Text style={{ color: isZero ? C.red : C.amber, fontWeight: '800' }}>{product.stock}</Text>
        </Text>
        <Text style={{ color: C.textMuted, fontSize: 12, fontWeight: '600' }}> / mín: {product.min_stock}</Text>
      </View>
      <TouchableOpacity
        style={{ backgroundColor: C.orangeBg, borderWidth: 1, borderColor: C.orangeBorder, borderRadius: 12, paddingVertical: 11, alignItems: 'center' }}
        onPress={() => onReport(product)} activeOpacity={0.8}
      >
        <Text style={{ color: C.orange, fontWeight: '800', fontSize: 13 }}>📋 Reportar faltante</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────
export default function ReportsScreen() {
  const { colors: C } = useTheme();
  const [reports,      setReports]      = useState<StockReport[]>([]);
  const [criticals,    setCriticals]    = useState<Product[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [showModal,    setShowModal]    = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [tab,          setTab]          = useState<'reports' | 'critical'>('critical');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [reportsRes, productsRes] = await Promise.all([
        stockReportService.getAll({ page: 1, limit: 100 }),
        inventoryService.getProducts({ page: 1, limit: 500 }),
      ]);
      setReports(reportsRes.reports ?? []);
      const crits = (productsRes.products ?? []).filter(p => p.stock <= p.min_stock);
      crits.sort((a, b) => a.stock - b.stock);
      setCriticals(crits);
    } catch (_) {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filteredReports = useMemo(() =>
    filterStatus === 'all' ? reports : reports.filter(r => r.status === filterStatus),
    [reports, filterStatus]
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: C.text }}>Reportes 📋</Text>
          <Text style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>
            {criticals.length} producto{criticals.length !== 1 ? 's' : ''} con stock crítico
          </Text>
        </View>
        <TouchableOpacity
          style={{ backgroundColor: C.orange, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 14, elevation: 6 }}
          onPress={() => setShowModal(true)}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>+ Nuevo</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, backgroundColor: C.card, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: C.border }}>
        {[
          { val: 'critical', label: `⚠️ Críticos${criticals.length > 0 ? ` (${criticals.length})` : ''}` },
          { val: 'reports',  label: `📋 Mis reportes${reports.length > 0 ? ` (${reports.length})` : ''}` },
        ].map(t => (
          <TouchableOpacity
            key={t.val}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: tab === t.val ? C.orangeBg : 'transparent' }}
            onPress={() => setTab(t.val as any)}
          >
            <Text style={{ color: tab === t.val ? C.orange : C.textMuted, fontSize: 12, fontWeight: '700' }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      ) : tab === 'critical' ? (
        <FlatList
          data={criticals}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <CriticalCard product={item} onReport={p => { setShowModal(true); }} C={C} />}
          contentContainerStyle={criticals.length === 0 ? { flex: 1, justifyContent: 'center', alignItems: 'center' } : { padding: 16, paddingTop: 8, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.orange} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 48 }}>✅</Text>
              <Text style={{ color: C.green, fontSize: 16, fontWeight: '800' }}>¡Todo el stock está OK!</Text>
              <Text style={{ color: C.textMuted, fontSize: 13 }}>No hay productos bajo el mínimo</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <>
          {/* Dropdown filtro estado */}
          <View style={{ paddingHorizontal: 16, marginBottom: 10, gap: 4 }}>
            <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>Estado</Text>
            <Dropdown value={filterStatus} onChange={setFilterStatus} options={STATUS_OPTIONS} placeholder="Estado" C={C} />
          </View>
          <FlatList
            data={filteredReports}
            keyExtractor={i => i.id}
            renderItem={({ item }) => <ReportCard report={item} C={C} />}
            contentContainerStyle={filteredReports.length === 0 ? { flex: 1, justifyContent: 'center', alignItems: 'center' } : { padding: 16, paddingTop: 8, paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.orange} />}
            ListEmptyComponent={
              <View style={{ alignItems: 'center', gap: 10 }}>
                <Text style={{ fontSize: 48 }}>📭</Text>
                <Text style={{ color: C.textMuted, fontSize: 15, fontWeight: '600' }}>
                  {filterStatus === 'all' ? 'No hay reportes todavía' : 'Sin reportes con este estado'}
                </Text>
              </View>
            }
            showsVerticalScrollIndicator={false}
          />
        </>
      )}

      {/* Info */}
      <View style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: C.card, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border }}>
        <Text style={{ color: C.textMuted, fontSize: 12, textAlign: 'center' }}>
          💡 Los reportes notifican a Administración automáticamente
        </Text>
      </View>

      {showModal && <NewReportModal onClose={() => setShowModal(false)} onDone={() => load(true)} C={C} />}
    </SafeAreaView>
  );
}