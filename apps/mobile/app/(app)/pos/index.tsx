import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, Modal, Alert, ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { inventoryApi, salesApi, SalePayload } from '@/services/api/endpoints';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { printReceipt } from '@/services/printer/receiptBuilder';
import { Colors, FontFamily, Spacing, Radius, Shadow } from '@/constants/theme';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Variant {
  id: number;
  size: string;
  color?: string;
  price: number;
  stock: number;
  barcode: string;
}

interface Product {
  id: number;
  name: string;
  imageUrl?: string;
  variants: Variant[];
}

// ─── POS Screen ─────────────────────────────────────────────────────────────

export default function POSScreen() {
  const { user } = useAuthStore();
  const { items, addItem, removeItem, updateQuantity, setDiscount, clearCart,
          subtotal, total, discount, itemCount } = useCartStore();
  const [search, setSearch] = useState('');
  const [cartVisible, setCartVisible] = useState(false);
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [discountInput, setDiscountInput] = useState('0');

  // Fetch products
  const { data: inventoryData, isLoading } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => inventoryApi.getAll().then((r) => r.data),
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['paymentMethods'],
    queryFn: () => salesApi.getPaymentMethods().then((r) => r.data),
  });

  const products: Product[] = inventoryData ?? [];

  const filtered = search.trim()
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.variants.some((v) => v.barcode.includes(search))
      )
    : products;

  const handleAddVariant = (product: Product, variant: Variant) => {
    if (variant.stock <= 0) {
      Alert.alert('Sin stock', `${product.name} - T.${variant.size} no tiene stock disponible.`);
      return;
    }
    addItem({
      variantId: variant.id,
      productName: product.name,
      size: variant.size,
      color: variant.color,
      barcode: variant.barcode,
      unitPrice: variant.price,
    });
  };

  const handleProcessSale = useCallback(async (payments: { methodId: number; amount: number; reference?: string }[]) => {
    if (!user) return;
    setProcessing(true);
    try {
      const payload: SalePayload = {
        userId: user.id,
        subtotal: subtotal(),
        discount: discount,
        total: total(),
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          totalPrice: i.totalPrice,
        })),
        payments,
      };

      const { data } = await salesApi.processSale(payload);
      if (!data.success) throw new Error(data.error ?? 'Error al procesar la venta');

      // Build receipt data and print
      const now = new Date();
      const date = `${now.toLocaleDateString('es-PE')} ${now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;

      try {
        await printReceipt({
          orderId: data.orderId,
          sellerName: user.fullName,
          date,
          items: items.map((i) => ({
            productName: i.productName,
            size: i.size,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            totalPrice: i.totalPrice,
          })),
          subtotal: subtotal(),
          discount: discount,
          total: total(),
          payments: payments.map((p) => ({
            method: paymentMethods?.find((m: any) => m.id === p.methodId)?.name ?? 'Pago',
            amount: p.amount,
            reference: p.reference,
          })),
        });
      } catch (_) {
        Alert.alert('Venta registrada', 'No se pudo conectar con la impresora. La venta fue registrada correctamente.');
      }

      clearCart();
      setDiscountInput('0');
      setPaymentVisible(false);
      setCartVisible(false);
      Alert.alert('✅ Venta completada', `Boleta #${data.orderId} emitida.`);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error ?? err.message ?? 'Error inesperado');
    } finally {
      setProcessing(false);
    }
  }, [user, items, subtotal, total, discount, paymentMethods, clearCart]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Punto de Venta</Text>
        <TouchableOpacity style={styles.cartBadge} onPress={() => setCartVisible(true)}>
          <Ionicons name="cart" size={24} color={Colors.textOnPrimary} />
          {itemCount() > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{itemCount()}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={Colors.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar producto o código de barras..."
          placeholderTextColor={Colors.textDisabled}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Product list */}
      {isLoading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.xl }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={styles.productList}
          renderItem={({ item: product }) => (
            <View style={styles.productCard}>
              <Text style={styles.productName}>{product.name}</Text>
              <View style={styles.variantsRow}>
                {product.variants.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[styles.variantChip, v.stock === 0 && styles.variantChipEmpty]}
                    onPress={() => handleAddVariant(product, v)}
                    disabled={v.stock === 0}
                  >
                    <Text style={[styles.variantSize, v.stock === 0 && styles.variantTextEmpty]}>
                      T.{v.size}
                    </Text>
                    <Text style={[styles.variantPrice, v.stock === 0 && styles.variantTextEmpty]}>
                      S/ {v.price.toFixed(2)}
                    </Text>
                    {v.stock <= 3 && v.stock > 0 && (
                      <Text style={styles.variantLowStock}>Últ. {v.stock}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        />
      )}

      {/* Cart Modal */}
      <Modal visible={cartVisible} animationType="slide" onRequestClose={() => setCartVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Carrito</Text>
            <TouchableOpacity onPress={() => setCartVisible(false)}>
              <Ionicons name="close" size={26} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          {items.length === 0 ? (
            <View style={styles.emptyCart}>
              <Ionicons name="cart-outline" size={64} color={Colors.textDisabled} />
              <Text style={styles.emptyCartText}>El carrito está vacío</Text>
            </View>
          ) : (
            <>
              <FlatList
                data={items}
                keyExtractor={(i) => String(i.variantId)}
                renderItem={({ item }) => (
                  <View style={styles.cartItem}>
                    <View style={styles.cartItemInfo}>
                      <Text style={styles.cartItemName}>{item.productName} - T.{item.size}</Text>
                      <Text style={styles.cartItemPrice}>S/ {item.unitPrice.toFixed(2)} c/u</Text>
                    </View>
                    <View style={styles.cartItemQty}>
                      <TouchableOpacity onPress={() => updateQuantity(item.variantId, item.quantity - 1)}>
                        <Ionicons name="remove-circle" size={26} color={Colors.primary} />
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{item.quantity}</Text>
                      <TouchableOpacity onPress={() => updateQuantity(item.variantId, item.quantity + 1)}>
                        <Ionicons name="add-circle" size={26} color={Colors.primary} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.cartItemTotal}>S/ {item.totalPrice.toFixed(2)}</Text>
                  </View>
                )}
              />

              {/* Discount */}
              <View style={styles.discountRow}>
                <Text style={styles.discountLabel}>Descuento (S/):</Text>
                <TextInput
                  style={styles.discountInput}
                  keyboardType="decimal-pad"
                  value={discountInput}
                  onChangeText={(v) => {
                    setDiscountInput(v);
                    setDiscount(parseFloat(v) || 0);
                  }}
                />
              </View>

              {/* Totals */}
              <View style={styles.totalsBox}>
                <Text style={styles.totalsRow}>Subtotal: <Text style={styles.totalsValue}>S/ {subtotal().toFixed(2)}</Text></Text>
                {discount > 0 && (
                  <Text style={styles.totalsRow}>Descuento: <Text style={[styles.totalsValue, { color: Colors.success }]}>-S/ {discount.toFixed(2)}</Text></Text>
                )}
                <Text style={[styles.totalsRow, styles.totalHighlight]}>TOTAL: S/ {total().toFixed(2)}</Text>
              </View>

              <TouchableOpacity style={styles.checkoutButton} onPress={() => setPaymentVisible(true)}>
                <Ionicons name="card" size={20} color={Colors.textOnPrimary} />
                <Text style={styles.checkoutButtonText}>Cobrar S/ {total().toFixed(2)}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={paymentVisible} animationType="fade" transparent onRequestClose={() => setPaymentVisible(false)}>
        <View style={styles.paymentBackdrop}>
          <View style={styles.paymentModal}>
            <Text style={styles.paymentTitle}>Método de pago</Text>
            <Text style={styles.paymentTotal}>Total: S/ {total().toFixed(2)}</Text>

            {paymentMethods?.map((pm: any) => (
              <TouchableOpacity
                key={pm.id}
                style={styles.paymentOption}
                onPress={() => handleProcessSale([{ methodId: pm.id, amount: total() }])}
                disabled={processing}
              >
                {processing
                  ? <ActivityIndicator color={Colors.primary} />
                  : (
                    <>
                      <Ionicons
                        name={pm.name === 'Efectivo' ? 'cash' : pm.name === 'Yape/Plin' ? 'phone-portrait' : 'card'}
                        size={22} color={Colors.primary}
                      />
                      <Text style={styles.paymentOptionText}>{pm.name}</Text>
                      <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
                    </>
                  )
                }
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.cancelButton} onPress={() => setPaymentVisible(false)}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Header
  header: {
    backgroundColor: Colors.primary, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingTop: 50, paddingBottom: Spacing.md,
  },
  headerTitle: { fontFamily: FontFamily.semiBold, fontSize: 20, color: Colors.textOnPrimary },
  cartBadge: { position: 'relative', padding: 4 },
  badge: {
    position: 'absolute', top: -2, right: -2,
    backgroundColor: Colors.error, borderRadius: 99,
    minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center',
  },
  badgeText: { fontFamily: FontFamily.bold, fontSize: 10, color: '#fff' },

  // Search
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, margin: Spacing.md,
    borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.sm, ...Shadow.card,
  },
  searchIcon: { marginRight: Spacing.xs },
  searchInput: {
    flex: 1, paddingVertical: Spacing.sm + 2,
    fontFamily: FontFamily.regular, fontSize: 14, color: Colors.textPrimary,
  },

  // Products
  productList: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  productCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.card,
  },
  productName: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Colors.textPrimary, marginBottom: Spacing.sm },
  variantsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  variantChip: {
    backgroundColor: Colors.background, borderRadius: Radius.sm,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.sm, paddingVertical: 6, alignItems: 'center',
  },
  variantChipEmpty: { opacity: 0.4, borderStyle: 'dashed' },
  variantSize: { fontFamily: FontFamily.semiBold, fontSize: 12, color: Colors.primary },
  variantPrice: { fontFamily: FontFamily.regular, fontSize: 11, color: Colors.textSecondary },
  variantTextEmpty: { color: Colors.textDisabled },
  variantLowStock: { fontFamily: FontFamily.medium, fontSize: 10, color: Colors.warning },

  // Cart Modal
  modalContainer: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.surface, paddingHorizontal: Spacing.md,
    paddingTop: 50, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  modalTitle: { fontFamily: FontFamily.bold, fontSize: 20, color: Colors.primary },
  emptyCart: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyCartText: { fontFamily: FontFamily.regular, fontSize: 16, color: Colors.textSecondary, marginTop: Spacing.md },
  cartItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    marginTop: Spacing.sm, borderRadius: Radius.sm, padding: Spacing.sm, ...Shadow.card,
  },
  cartItemInfo: { flex: 1 },
  cartItemName: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.textPrimary },
  cartItemPrice: { fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textSecondary },
  cartItemQty: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  qtyText: { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.primary, minWidth: 24, textAlign: 'center' },
  cartItemTotal: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Colors.primary, minWidth: 70, textAlign: 'right' },
  discountRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end',
    paddingHorizontal: Spacing.md, paddingTop: Spacing.md, gap: Spacing.sm,
  },
  discountLabel: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.textSecondary },
  discountInput: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm, paddingVertical: 4,
    fontFamily: FontFamily.medium, fontSize: 15, color: Colors.primary,
    width: 80, textAlign: 'right',
  },
  totalsBox: { margin: Spacing.md, padding: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.md, ...Shadow.card },
  totalsRow: { fontFamily: FontFamily.regular, fontSize: 14, color: Colors.textSecondary, marginBottom: 4 },
  totalsValue: { fontFamily: FontFamily.semiBold, color: Colors.textPrimary },
  totalHighlight: { fontFamily: FontFamily.bold, fontSize: 18, color: Colors.primary, marginTop: 4 },
  checkoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary, margin: Spacing.md, borderRadius: Radius.sm,
    paddingVertical: Spacing.md, gap: Spacing.sm, ...Shadow.card,
  },
  checkoutButtonText: { fontFamily: FontFamily.bold, fontSize: 17, color: Colors.textOnPrimary },

  // Payment modal
  paymentBackdrop: { flex: 1, backgroundColor: Colors.backdrop, justifyContent: 'flex-end' },
  paymentModal: {
    backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: Spacing.xl, ...Shadow.modal,
  },
  paymentTitle: { fontFamily: FontFamily.bold, fontSize: 20, color: Colors.primary, marginBottom: Spacing.xs },
  paymentTotal: { fontFamily: FontFamily.medium, fontSize: 16, color: Colors.textSecondary, marginBottom: Spacing.lg },
  paymentOption: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  paymentOptionText: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 16, color: Colors.textPrimary },
  cancelButton: { marginTop: Spacing.md, alignItems: 'center', paddingVertical: Spacing.sm },
  cancelText: { fontFamily: FontFamily.medium, fontSize: 15, color: Colors.textSecondary },
});
