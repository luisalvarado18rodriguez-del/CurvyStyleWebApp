import React from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { historyApi } from '@/services/api/endpoints';
import { Colors, FontFamily, Spacing, Radius, Shadow } from '@/constants/theme';

const TYPE_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  SALE:       { label: 'Venta',     icon: 'cart-outline',     color: Colors.success },
  ADJUSTMENT: { label: 'Ajuste',    icon: 'construct-outline', color: Colors.warning },
  ERROR:      { label: 'Error',     icon: 'warning-outline',   color: Colors.error   },
};

export default function HistoryScreen() {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['history'],
    queryFn: () => historyApi.getMovements().then((r) => r.data),
    staleTime: 1000 * 60,
  });

  const movements = data ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Historial</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.xl }} size="large" />
      ) : (
        <FlatList
          data={movements}
          keyExtractor={(item) => String(item.id)}
          refreshing={isRefetching}
          onRefresh={refetch}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const config = TYPE_CONFIG[item.type] ?? { label: item.type, icon: 'ellipse-outline', color: Colors.gray500 };
            return (
              <View style={styles.card}>
                <View style={[styles.iconBox, { backgroundColor: config.color + '20' }]}>
                  <Ionicons name={config.icon} size={20} color={config.color} />
                </View>
                <View style={styles.info}>
                  <Text style={styles.productName}>{item.productName}</Text>
                  <Text style={styles.meta}>T.{item.size} • {item.userName}</Text>
                  <Text style={styles.date}>{new Date(item.createdAt).toLocaleString('es-PE')}</Text>
                  {item.notes && <Text style={styles.notes}>{item.notes}</Text>}
                </View>
                <View style={styles.right}>
                  <Text style={[styles.qty, { color: config.color }]}>
                    {item.type === 'SALE' ? `-${item.quantity}` : `+${item.quantity}`}
                  </Text>
                  {item.payments && (
                    <Text style={styles.price}>S/ {Number(item.price).toFixed(2)}</Text>
                  )}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="time-outline" size={64} color={Colors.textDisabled} />
              <Text style={styles.emptyText}>Sin movimientos aún</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingTop: 50, paddingBottom: Spacing.md },
  headerTitle: { fontFamily: FontFamily.semiBold, fontSize: 20, color: Colors.textOnPrimary },
  list: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  card: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm, gap: Spacing.sm, ...Shadow.card },
  iconBox: { width: 40, height: 40, borderRadius: Radius.sm, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  info: { flex: 1 },
  productName: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Colors.textPrimary },
  meta: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  date: { fontFamily: FontFamily.regular, fontSize: 11, color: Colors.textDisabled, marginTop: 2 },
  notes: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary, fontStyle: 'italic', marginTop: 4 },
  right: { alignItems: 'flex-end' },
  qty: { fontFamily: FontFamily.bold, fontSize: 18 },
  price: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary },
  empty: { flex: 1, alignItems: 'center', paddingTop: Spacing.xxl },
  emptyText: { fontFamily: FontFamily.regular, fontSize: 16, color: Colors.textSecondary, marginTop: Spacing.md },
});
