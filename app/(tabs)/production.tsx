import { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  RefreshControl, Modal, ScrollView, ActivityIndicator, Alert, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { productionService } from '@/src/api/services';
import { ProductionOrder } from '@/src/types';
import { useTheme } from '@/src/context/Themecontext';

function formatDate(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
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
      <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, marginTop: 4, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.amber + '50' }}>
        <Text style={{ fontSize: 10, fontWeight: '700', color: C.amber }}>🍬 B.Caramelo</Text>
      </View>
    ) : (
      <View style={{ backgroundColor: C.card, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, marginTop: 4, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.border }}>
        <Text style={{ fontSize: 10, fontWeight: '600', color: C.textMuted }}>Sin B.C.</Text>
      </View>
    );
}
// ─────────────────────────────────────────────────────────────

// ─── OrderDetailModal con B.Caramelo ──────────────────────────
function OrderDetailModal({ order, onClose, onAction, C }: {
  order: ProductionOrder; onClose: () => void;
  onAction: (type: 'start' | 'complete', id: string) => Promise<void>;
  C: any;
}) {
  const [busy, setBusy] = useState(false);
  const bs = orderBolsaStatus(order);

  const confirm = (type: 'start' | 'complete') => {
    const cfg = {
      start:    { title: 'Iniciar Producción',   msg: `¿Confirmar inicio de producción para ${order.order_number}?`,                            btn: 'Iniciar'   },
      complete: { title: 'Completar Producción', msg: `¿Confirmar que ${order.order_number} fue completada? Se descontarán los insumos.`, btn: 'Completar' },
    }[type];
    Alert.alert(cfg.title, cfg.msg, [
      { text: 'Cancelar', style: 'cancel' },
      { text: cfg.btn, onPress: async () => {
        setBusy(true);
        try { await onAction(type, order.id); onClose(); }
        catch (e: any) { Alert.alert('Error', e?.message ?? 'No se pudo procesar'); }
        finally { setBusy(false); }
      }},
    ]);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginTop: 12 }} />

        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', padding: 20, borderBottomWidth: 1, borderBottomColor: C.border, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 2 }}>
              <Text style={{ fontSize: 20, fontWeight: '900', color: C.text, fontFamily: 'monospace' }}>{order.order_number}</Text>
              {bs !== null && <BolsaOrderBadge order={order} C={C} />}
            </View>
            <Text style={{ fontSize: 14, color: C.textSub, fontWeight: '600' }}>{order.customer_name}</Text>
            {order.customer_email ? <Text style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>{order.customer_email}</Text> : null}
          </View>
          <TouchableOpacity onPress={onClose} style={{ padding: 8, backgroundColor: C.card, borderRadius: 20 }}>
            <Text style={{ color: C.textSub, fontWeight: '700' }}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ padding: 20, gap: 20 }}>

            {/* Stats */}
            <View style={{ flexDirection: 'row', gap: 8, backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border }}>
              {[
                { label: 'Total',     val: `$${order.total ? parseFloat(String(order.total)).toLocaleString('es-AR') : '—'}` },
                { label: 'Productos', val: String(order.items?.length ?? order.item_count ?? 0) },
                { label: 'Aprobada',  val: formatDate(order.updated_at ?? order.created_at) },
              ].map(({ label, val }) => (
                <View key={label} style={{ flex: 1 }}>
                  <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{label}</Text>
                  <Text style={{ color: C.text, fontSize: 13, fontWeight: '800' }}>{val}</Text>
                </View>
              ))}
            </View>

            {order.customer_phone ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border }}>
                <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>📞 Teléfono</Text>
                <Text style={{ color: C.text, fontSize: 14, fontWeight: '600' }}>{order.customer_phone}</Text>
              </View>
            ) : null}

            {/* Productos con ItemBolsaBadge */}
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: C.textMuted, letterSpacing: 1.5 }}>PRODUCTOS A FABRICAR</Text>
                {bs !== null && <BolsaOrderBadge order={order} C={C} />}
              </View>
              {order.items?.length > 0 ? order.items.map((item: any) => (
                <View key={item.id} style={{ backgroundColor: C.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: C.text, fontSize: 14, fontWeight: '700' }}>{item.product_name}</Text>
                      <Text style={{ color: C.textMuted, fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>SKU: {item.sku}</Text>
                      {/* Badge B.Caramelo por ítem */}
                      <ItemBolsaBadge item={item} C={C} />
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: '#A78BFA' }}>{item.quantity}</Text>
                      <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700' }}>u.</Text>
                    </View>
                  </View>
                </View>
              )) : <Text style={{ color: C.textMuted, textAlign: 'center', padding: 20 }}>Sin productos cargados</Text>}
            </View>

            {order.order_notes || order.notes ? (
              <View style={{ gap: 10 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: C.textMuted, letterSpacing: 1.5 }}>NOTAS</Text>
                <View style={{ backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amber + '40', borderRadius: 12, padding: 14 }}>
                  <Text style={{ color: C.amber, fontSize: 14, lineHeight: 20 }}>{order.order_notes ?? order.notes}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={{ padding: 20, gap: 10, borderTopWidth: 1, borderTopColor: C.border }}>
          {order.status === 'PENDING' && (
            <TouchableOpacity
              style={{ backgroundColor: '#3B82F6', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
              onPress={() => confirm('start')} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>▶  Iniciar Producción</Text>}
            </TouchableOpacity>
          )}
          {order.status === 'IN_PROGRESS' && (
            <TouchableOpacity
              style={{ backgroundColor: '#10B981', borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
              onPress={() => confirm('complete')} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>✅  Completar Producción</Text>}
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={{ backgroundColor: C.card, borderRadius: 14, paddingVertical: 13, alignItems: 'center', borderWidth: 1, borderColor: C.border }}
            onPress={onClose}>
            <Text style={{ color: C.textSub, fontWeight: '700', fontSize: 14 }}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── OrderCard con B.Caramelo ─────────────────────────────────
function OrderCard({ order, view, onPress, C }: {
  order: ProductionOrder; view: 'pending' | 'inprogress'; onPress: () => void; C: any;
}) {
  const bs = orderBolsaStatus(order);
  return (
    <TouchableOpacity
      style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: C.dark ? 0 : 0.06, shadowRadius: 8, elevation: C.dark ? 0 : 3 }}
      onPress={onPress} activeOpacity={0.75}
    >
      {/* Fila superior: N° orden + estado */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: '900', color: C.text, fontFamily: 'monospace' }}>{order.order_number}</Text>
        {view === 'pending'
          ? <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}><Text style={{ color: C.amber, fontSize: 11, fontWeight: '700' }}>⏳ Pendiente</Text></View>
          : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.blueBg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.blue }} />
              <Text style={{ color: C.blue, fontSize: 11, fontWeight: '700' }}>🏭 En proceso</Text>
            </View>
        }
      </View>

      <Text style={{ color: C.textSub, fontSize: 14, fontWeight: '600', marginBottom: 2 }}>{order.customer_name}</Text>
      {order.customer_email ? <Text style={{ color: C.textMuted, fontSize: 11, marginBottom: 12 }}>{order.customer_email}</Text> : null}

      {/* Stats */}
      <View style={{ flexDirection: 'row', gap: 8, backgroundColor: C.bg, borderRadius: 12, padding: 10, marginBottom: 12 }}>
        {[
          { label: 'Prods.',  val: String(order.items?.length ?? order.item_count ?? 0) },
          { label: 'Total',   val: `$${order.total ? parseFloat(String(order.total)).toLocaleString('es-AR') : '—'}` },
          { label: view === 'pending' ? 'Aprobada' : 'Iniciada', val: formatDate(view === 'pending' ? (order.updated_at ?? order.created_at) : order.started_at) },
        ].map(({ label, val }) => (
          <View key={label} style={{ flex: 1 }}>
            <Text style={{ color: C.textMuted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>{label}</Text>
            <Text style={{ color: C.textSub, fontSize: 12, fontWeight: '700' }}>{val}</Text>
          </View>
        ))}
      </View>

      {/* Fila acción + B.Caramelo badge */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {view === 'pending'
          ? <View style={{ backgroundColor: C.blueBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}><Text style={{ color: C.blue, fontSize: 12, fontWeight: '700' }}>▶ Tap para iniciar</Text></View>
          : <View style={{ backgroundColor: C.greenBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}><Text style={{ color: C.green, fontSize: 12, fontWeight: '700' }}>✅ Tap para completar</Text></View>
        }
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {bs !== null && <BolsaOrderBadge order={order} C={C} />}
          <Text style={{ color: C.textMuted, fontSize: 22 }}>›</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Screen ───────────────────────────────────────────────────
export default function ProductionScreen() {
  const { isDark, toggle, colors: C } = useTheme();
  const [pendingOrders,    setPendingOrders]    = useState<ProductionOrder[]>([]);
  const [inProgressOrders, setInProgressOrders] = useState<ProductionOrder[]>([]);
  const [completedToday,   setCompletedToday]   = useState(0);
  const [loading,          setLoading]          = useState(true);
  const [refreshing,       setRefreshing]       = useState(false);
  const [view,             setView]             = useState<'pending' | 'inprogress'>('pending');
  const [selected,         setSelected]         = useState<ProductionOrder | null>(null);
  const [toast,            setToast]            = useState('');

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [pendRes, inpRes, compRes] = await Promise.all([
        productionService.getOrders({ page: 1, limit: 100, status: 'PENDING'     }),
        productionService.getOrders({ page: 1, limit: 100, status: 'IN_PROGRESS' }),
        productionService.getOrders({ page: 1, limit: 100, status: 'COMPLETED'   }),
      ]);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      setPendingOrders(pendRes.productionOrders ?? []);
      setInProgressOrders(inpRes.productionOrders ?? []);
      setCompletedToday((compRes.productionOrders ?? []).filter(o => o.completed_at && new Date(o.completed_at) >= today).length);
    } catch { showToast('Error al cargar órdenes'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleAction = async (type: 'start' | 'complete', id: string) => {
    try {
      if (type === 'start')    await productionService.start(id);
      if (type === 'complete') await productionService.complete(id);
      showToast(type === 'start' ? '▶ Producción iniciada' : '✅ Producción completada');
      await load(true);
    } catch (e: any) { throw new Error(e?.response?.data?.error ?? 'Error al procesar'); }
  };

  const currentOrders = view === 'pending' ? pendingOrders : inProgressOrders;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>

      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ fontSize: 26, fontWeight: '900', color: C.text }}>Producción 🏭</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 12 }}>{isDark ? '🌙' : '☀️'}</Text>
            <Switch
              value={!isDark}
              onValueChange={toggle}
              trackColor={{ false: '#334155', true: '#FED7AA' }}
              thumbColor={isDark ? '#64748B' : '#EA580C'}
              ios_backgroundColor="#334155"
              style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
            />
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.textSub }}>{isDark ? 'Oscuro' : 'Claro'}</Text>
          </View>
        </View>
        {/* Stats */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <View style={{ backgroundColor: C.amberBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.amber }}>⏳ {pendingOrders.length} pendientes</Text>
          </View>
          <View style={{ backgroundColor: C.blueBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.blue }}>🏭 {inProgressOrders.length} en proceso</Text>
          </View>
          <View style={{ backgroundColor: C.greenBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.green }}>✅ {completedToday} hoy</Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 8, backgroundColor: C.card, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: C.border }}>
        <TouchableOpacity
          style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: view === 'pending' ? C.amberBg : 'transparent' }}
          onPress={() => setView('pending')}
        >
          <Text style={{ color: view === 'pending' ? C.amber : C.textMuted, fontSize: 12, fontWeight: '700' }}>⏳ Para Iniciar ({pendingOrders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: view === 'inprogress' ? C.blueBg : 'transparent' }}
          onPress={() => setView('inprogress')}
        >
          <Text style={{ color: view === 'inprogress' ? C.blue : C.textMuted, fontSize: 12, fontWeight: '700' }}>🏭 En Proceso ({inProgressOrders.length})</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <ActivityIndicator color={C.orange} size="large" />
          <Text style={{ color: C.textMuted, fontSize: 14 }}>Cargando órdenes...</Text>
        </View>
      ) : (
        <FlatList
          data={currentOrders}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <OrderCard order={item} view={view} onPress={() => setSelected(item)} C={C} />}
          contentContainerStyle={currentOrders.length === 0 ? { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 } : { padding: 16, paddingTop: 8, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.orange} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 52 }}>{view === 'pending' ? '🎉' : '🏭'}</Text>
              <Text style={{ color: C.green, fontSize: 16, fontWeight: '800' }}>{view === 'pending' ? '¡Todo al día!' : 'Sin órdenes en proceso'}</Text>
              <Text style={{ color: C.textMuted, fontSize: 13 }}>{view === 'pending' ? 'No hay órdenes pendientes de inicio' : 'Las órdenes iniciadas aparecerán acá'}</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {toast ? (
        <View style={{ position: 'absolute', bottom: 24, left: 24, right: 24, backgroundColor: C.card, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: C.border, elevation: 20 }}>
          <Text style={{ color: C.text, fontWeight: '700', textAlign: 'center', fontSize: 14 }}>{toast}</Text>
        </View>
      ) : null}

      {selected && (
        <OrderDetailModal
          order={selected}
          onClose={() => setSelected(null)}
          onAction={handleAction}
          C={C}
        />
      )}
    </SafeAreaView>
  );
}