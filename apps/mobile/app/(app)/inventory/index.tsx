import React from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { inventoryApi } from '@/services/api/endpoints';
import { Colors, FontFamily, Spacing, Radius, Shadow } from '@/constants/theme';

export default function InventoryScreen() {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => inventoryApi.getAll().then((r) => r.data),
  });

  const products = data ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Inventario</Text>
        <Text style={styles.headerSub}>{products.length} productos</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.xl }} size="large" />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(p) => String(p.id)}
          refreshing={isRefetching}
          onRefresh={refetch}
          contentContainerStyle={styles.list}
          renderItem={({ item: product }) => (
            <View style={styles.card}>
              <Text style={styles.productName}>{product.name}</Text>
              {product.category && (
                <Text style={styles.category}>{product.category}</Text>
              )}
              <View style={styles.variantsGrid}>
                {product.variants?.map((v: any) => (
                  <View key={v.id} style={[styles.variantPill, v.stock === 0 && styles.variantPillEmpty]}>
                    <Text style={[styles.variantLabel, v.stock === 0 && styles.variantLabelEmpty]}>
                      T.{v.size}
                    </Text>
                    <Text style={[styles.variantStock, v.stock <= 3 && v.stock > 0 && { color: Colors.warning }]}>
                      {v.stock} uds
                    </Text>
                    <Text style={styles.variantPrice}>S/ {Number(v.price).toFixed(2)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingTop: 50, paddingBottom: Spacing.md },
  headerTitle: { fontFamily: FontFamily.semiBold, fontSize: 20, color: Colors.textOnPrimary },
  headerSub: { fontFamily: FontFamily.regular, fontSize: 13, color: Colors.textOnPrimary + 'CC', marginTop: 2 },
  list: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.card },
  productName: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Colors.textPrimary, marginBottom: 2 },
  category: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary, marginBottom: Spacing.sm },
  variantsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  variantPill: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 6, alignItems: 'center', minWidth: 60 },
  variantPillEmpty: { opacity: 0.4 },
  variantLabel: { fontFamily: FontFamily.semiBold, fontSize: 13, color: Colors.primary },
  variantLabelEmpty: { color: Colors.textDisabled },
  variantStock: { fontFamily: FontFamily.medium, fontSize: 11, color: Colors.success },
  variantPrice: { fontFamily: FontFamily.regular, fontSize: 11, color: Colors.textSecondary },
});
