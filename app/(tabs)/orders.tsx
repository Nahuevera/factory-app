import { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  TextInput, RefreshControl, Modal, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { productionService } from '@/src/api/services';
import { ProductionOrder, ProductionStatus } from '@/src/types';
import { useTheme } from '@/src/context/Themecontext';

const STATUS_CFG: Record<ProductionStatus, { label: string; emoji: string; color: string; bgKey: string }> = {
  PENDING:     { label: 'Pendiente',  emoji: '⏳', color: '#F59E0B', bgKey: 'amberBg'  },
  IN_PROGRESS: { label: 'En proceso', emoji: '🏭', color: '#60A5FA', bgKey: 'blueBg'   },
  COMPLETED:   { label: 'Completada', emoji: '✅', color: '#34D399', bgKey: 'greenBg'  },
  CANCELLED:   { label: 'Cancelada',  emoji: '❌', color: '#F87171', bgKey: 'redBg'    },
};

const STATUS_OPTIONS = [
  { val: 'all',         label: 'Todas'          },
  { val: 'PENDING',     label: '⏳ Pendientes'  },
  { val: 'IN_PROGRESS', label: '🏭 En proceso'  },
  { val: 'COMPLETED',   label: '✅ Completadas' },
  { val: 'CANCELLED',   label: '❌ Canceladas'  },
];

function fmt(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── B.Caramelo ───────────────────────────────────────────────
const BOLSA_WEIGHTS = ['4kg', '8kg', '16kg'];
const isBolsaWeight = (w?: string) =>
  !!w && BOLSA_WEIGHTS.some(bw => w.toLowerCase().replace(/\s/g, '').includes(bw));

function orderBolsaStatus(order: ProductionOrder): 'con' | 'sin' | null {
  const items = (order as any).items ?? [];
  const eligible = items.filter((i: any) => isBolsaWeight(i.weight || i.product_weight));
  if (!eligible.length) return null;
  return eligible.some((i: any) => i.bolsa_caramelo === true || i.bolsa_caramelo === 1) ? 'con' : 'sin';
}

function BolsaOrderBadge({ order, C }: { order: ProductionOrder; C: any }) {
  const bs = orderBolsaStatus(order);
  if (bs === null) return null;
  return bs === 'con'
    ? (
      <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: C.amber + '60' }}>
        <Text style={{ fontSize: 10, fontWeight: '700', color: C.amber }}>🍬 Con B.C.</Text>
      </View>
    ) : (
      <View style={{ backgroundColor: C.card, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: C.border }}>
        <Text style={{ fontSize: 10, fontWeight: '600', color: C.textMuted }}>Sin B.C.</Text>
      </View>
    );
}

function ItemBolsaBadge({ item, C }: { item: any; C: any }) {
  if (!isBolsaWeight(item.weight || item.product_weight)) return null;
  const hasBolsa = item.bolsa_caramelo === true || item.bolsa_caramelo === 1;
  return hasBolsa
    ? (
      <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, marginTop: 3, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.amber + '50' }}>
        <Text style={{ fontSize: 10, fontWeight: '700', color: C.amber }}>🍬 B.Caramelo</Text>
      </View>
    ) : (
      <View style={{ backgroundColor: C.card, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, marginTop: 3, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.border }}>
        <Text style={{ fontSize: 10, fontWeight: '600', color: C.textMuted }}>Sin B.C.</Text>
      </View>
    );
}
// ─────────────────────────────────────────────────────────────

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
        style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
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

// ─── Modal detalle con B.Caramelo ─────────────────────────────
function DetailModal({ order, onClose, C }: { order: ProductionOrder; onClose: () => void; C: any }) {
  const sc = STATUS_CFG[order.status];
  const bs = orderBolsaStatus(order);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 }} />

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: C.border }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={{ fontSize: 20, fontWeight: '900', color: C.text, fontFamily: 'monospace' }}>{order.order_number}</Text>
              {bs !== null && <BolsaOrderBadge order={order} C={C} />}
            </View>
            <Text style={{ fontSize: 13, color: C.textSub, marginTop: 4 }}>{order.customer_name}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={{ padding: 8, backgroundColor: C.card, borderRadius: 20 }}>
            <Text style={{ color: C.textSub, fontWeight: '700' }}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 20 }}>

          {/* Estado */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, backgroundColor: (C as any)[sc.bgKey] }}>
            <Text style={{ fontSize: 20 }}>{sc.emoji}</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: sc.color }}>{sc.label}</Text>
          </View>

          {/* Timeline */}
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: C.textMuted, letterSpacing: 1.5 }}>TIMELINE</Text>
            {[
              { label: 'Creada',     val: order.created_at,   color: '#A78BFA' },
              { label: 'Iniciada',   val: order.started_at,   color: C.blue    },
              { label: 'Completada', val: order.completed_at, color: C.green   },
            ].map(row => (
              <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: row.val ? row.color : C.border }} />
                <Text style={{ color: C.textSub, fontSize: 12, fontWeight: '700', width: 80 }}>{row.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: row.val ? C.text : C.border }}>
                  {row.val ? new Date(row.val).toLocaleString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                </Text>
              </View>
            ))}
          </View>

          {/* Productos con ItemBolsaBadge */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: C.textMuted, letterSpacing: 1.5 }}>PRODUCTOS</Text>
              {bs !== null && <BolsaOrderBadge order={order} C={C} />}
            </View>
            {order.items?.length > 0 ? order.items.map((item: any) => (
              <View key={item.id} style={{ backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: C.text, fontSize: 14, fontWeight: '700' }}>{item.product_name}</Text>
                    <Text style={{ color: C.textMuted, fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>{item.sku}</Text>
                    {/* Badge por ítem */}
                    <ItemBolsaBadge item={item} C={C} />
                  </View>
                  <Text style={{ fontSize: 20, fontWeight: '900', color: C.orange }}>×{item.quantity}</Text>
                </View>
              </View>
            )) : <Text style={{ color: C.textMuted, textAlign: 'center', padding: 20 }}>Sin productos</Text>}
          </View>

          {(order.notes || order.order_notes) ? (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: C.textMuted, letterSpacing: 1.5 }}>NOTAS</Text>
              <Text style={{ color: C.textSub, fontSize: 14, lineHeight: 20 }}>{order.notes ?? order.order_notes}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={{ padding: 20, borderTopWidth: 1, borderTopColor: C.border }}>
          <TouchableOpacity onPress={onClose} style={{ backgroundColor: C.card, borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border }}>
            <Text style={{ color: C.textSub, fontWeight: '700', fontSize: 15 }}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────
export default function OrdersScreen() {
  const { colors: C } = useTheme();
  const [orders,     setOrders]     = useState<ProductionOrder[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');
  const [filter,     setFilter]     = useState<'all' | ProductionStatus>('all');
  const [dateFrom,   setDateFrom]   = useState('');
  const [dateTo,     setDateTo]     = useState('');
  const [selected,   setSelected]   = useState<ProductionOrder | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await productionService.getOrders({ page: 1, limit: 500 });
      setOrders(res.productionOrders ?? []);
    } catch (_) {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => {
    let list = orders;
    if (filter !== 'all') list = list.filter(o => o.status === filter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(o => o.order_number.toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q));
    }
    if (dateFrom) list = list.filter(o => new Date(o.created_at) >= new Date(dateFrom));
    if (dateTo)   list = list.filter(o => new Date(o.created_at) <= new Date(dateTo + 'T23:59:59'));
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [orders, filter, search, dateFrom, dateTo]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>

      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 }}>
        <Text style={{ fontSize: 26, fontWeight: '900', color: C.text }}>Historial 📋</Text>
        <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>{filtered.length} órdenes</Text>
      </View>

      {/* Búsqueda */}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, marginHorizontal: 16, marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, height: 46 }}>
        <Text style={{ fontSize: 14, marginRight: 8 }}>🔍</Text>
        <TextInput
          style={{ flex: 1, color: C.text, fontSize: 14 }}
          value={search} onChangeText={setSearch}
          placeholder="N° orden o cliente..." placeholderTextColor={C.textMuted}
          autoCapitalize="none" autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ color: C.textMuted, fontWeight: '700', paddingLeft: 8 }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros */}
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 10, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 }}>Estado</Text>
          <Dropdown value={filter} onChange={v => setFilter(v as any)} options={STATUS_OPTIONS} placeholder="Estado" C={C} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 }}>Desde</Text>
          <TextInput
            style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 12 }}
            value={dateFrom} onChangeText={setDateFrom} placeholder="YYYY-MM-DD" placeholderTextColor={C.textMuted}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 }}>Hasta</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <TextInput
              style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 12 }}
              value={dateTo} onChangeText={setDateTo} placeholder="YYYY-MM-DD" placeholderTextColor={C.textMuted}
            />
            {(dateFrom || dateTo) && (
              <TouchableOpacity onPress={() => { setDateFrom(''); setDateTo(''); }}>
                <Text style={{ color: C.red, fontSize: 16, fontWeight: '700' }}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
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
          renderItem={({ item }) => {
            const sc = STATUS_CFG[item.status];
            const bs = orderBolsaStatus(item);
            return (
              <TouchableOpacity
                style={{ backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: C.dark ? 0 : 0.06, shadowRadius: 8, elevation: C.dark ? 0 : 2 }}
                onPress={() => setSelected(item)} activeOpacity={0.75}
              >
                {/* Fila superior: N° orden + estado */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 16, fontWeight: '900', color: C.text, fontFamily: 'monospace' }}>{item.order_number}</Text>
                  <View style={{ backgroundColor: (C as any)[sc.bgKey], paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: sc.color }}>{sc.emoji} {sc.label}</Text>
                  </View>
                </View>

                <Text style={{ color: C.textSub, fontSize: 13, fontWeight: '600', marginBottom: 8 }}>{item.customer_name}</Text>

                {/* Fechas */}
                <View style={{ flexDirection: 'row', gap: 16, marginBottom: 6 }}>
                  <Text style={{ color: C.textMuted, fontSize: 11 }}>📅 Creada: {fmt(item.created_at)}</Text>
                  {item.completed_at && <Text style={{ color: C.textMuted, fontSize: 11 }}>✅ {fmt(item.completed_at)}</Text>}
                </View>

                {/* Fila inferior: productos + B.Caramelo badge */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: C.textMuted, fontSize: 11, fontWeight: '600' }}>
                    {item.items?.length ?? item.item_count ?? 0} producto{(item.items?.length ?? 1) !== 1 ? 's' : ''}
                  </Text>
                  {bs !== null && <BolsaOrderBadge order={item} C={C} />}
                </View>
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={filtered.length === 0 ? { flex: 1, justifyContent: 'center', alignItems: 'center' } : { padding: 16, paddingTop: 8, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.orange} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 44 }}>📋</Text>
              <Text style={{ color: C.textMuted, fontSize: 15, fontWeight: '600' }}>Sin resultados</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {selected && <DetailModal order={selected} onClose={() => setSelected(null)} C={C} />}
    </SafeAreaView>
  );
}