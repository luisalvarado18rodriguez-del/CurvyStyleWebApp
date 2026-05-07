import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { financeApi } from '@/services/api/endpoints';
import { useAuthStore } from '@/store/authStore';
import { Colors, FontFamily, Spacing, Radius, Shadow } from '@/constants/theme';

export default function CashScreen() {
  const { user } = useAuthStore();
  const qc = useQueryClient();

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [txModal, setTxModal] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('0');
  const [actualBalance, setActualBalance] = useState('');
  const [txType, setTxType] = useState<'ingreso' | 'egreso'>('ingreso');
  const [txAmount, setTxAmount] = useState('');
  const [txReason, setTxReason] = useState('');

  const { data: sessionData, isLoading, refetch } = useQuery({
    queryKey: ['activeSession', user?.id],
    queryFn: () =>
      financeApi.getActiveSession(user!.id)
        .then((r) => r.data.session)
        .catch((err) => {
          if (err.response?.status === 404) return null;
          throw err;
        }),
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const openMutation = useMutation({
    mutationFn: () => financeApi.openSession({ userId: user!.id, openingBalance: parseFloat(openingBalance) || 0 }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['activeSession'] }); setOpenModal(false); },
    onError: (e: any) => Alert.alert('Error', e.response?.data?.error ?? e.message),
  });

  const closeMutation = useMutation({
    mutationFn: () => financeApi.closeSession(sessionData.id, { actualBalance: parseFloat(actualBalance) || 0 }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['activeSession'] }); setCloseModal(false); },
    onError: (e: any) => Alert.alert('Error', e.response?.data?.error ?? e.message),
  });

  const txMutation = useMutation({
    mutationFn: () => financeApi.addTransaction(sessionData.id, { type: txType, amount: parseFloat(txAmount), reason: txReason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['activeSession'] });
      setTxModal(false); setTxAmount(''); setTxReason('');
    },
    onError: (e: any) => Alert.alert('Error', e.response?.data?.error ?? e.message),
  });

  if (isLoading) return (
    <View style={styles.centered}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Caja</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!sessionData ? (
          // ── No active session ──────────────────────────────────────────
          <View style={styles.noSession}>
            <Ionicons name="lock-closed-outline" size={64} color={Colors.textDisabled} />
            <Text style={styles.noSessionTitle}>Caja cerrada</Text>
            <Text style={styles.noSessionSub}>Abre un turno para comenzar a vender</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setOpenModal(true)}>
              <Ionicons name="unlock-outline" size={20} color={Colors.textOnPrimary} />
              <Text style={styles.primaryButtonText}>Abrir turno</Text>
            </TouchableOpacity>
          </View>
        ) : (
          // ── Active session ─────────────────────────────────────────────
          <>
            <View style={styles.sessionCard}>
              <View style={styles.sessionBadge}>
                <View style={styles.dot} />
                <Text style={styles.sessionBadgeText}>Turno activo</Text>
              </View>
              <Text style={styles.sessionDate}>
                Apertura: {new Date(sessionData.openedAt).toLocaleString('es-PE')}
              </Text>

              <View style={styles.balanceRow}>
                <View style={styles.balanceStat}>
                  <Text style={styles.balanceLabel}>Saldo inicial</Text>
                  <Text style={styles.balanceValue}>S/ {Number(sessionData.openingBalance).toFixed(2)}</Text>
                </View>
                <View style={styles.balanceStat}>
                  <Text style={styles.balanceLabel}>Ventas del día</Text>
                  <Text style={[styles.balanceValue, { color: Colors.success }]}>
                    S/ {Number(sessionData.totalSales).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.balanceStat}>
                  <Text style={styles.balanceLabel}>Saldo esperado</Text>
                  <Text style={[styles.balanceValue, { color: Colors.primary }]}>
                    S/ {Number(sessionData.expectedBalance).toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.success }]} onPress={() => { setTxType('ingreso'); setTxModal(true); }}>
                <Ionicons name="add-circle-outline" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>Ingreso</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.error }]} onPress={() => { setTxType('egreso'); setTxModal(true); }}>
                <Ionicons name="remove-circle-outline" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>Egreso</Text>
              </TouchableOpacity>
            </View>

            {/* Transactions */}
            {sessionData.transactions?.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Movimientos del turno</Text>
                {sessionData.transactions.map((tx: any) => (
                  <View key={tx.id} style={styles.txRow}>
                    <Ionicons
                      name={tx.type === 'ingreso' ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={20} color={tx.type === 'ingreso' ? Colors.success : Colors.error}
                    />
                    <Text style={styles.txReason}>{tx.reason}</Text>
                    <Text style={[styles.txAmount, { color: tx.type === 'ingreso' ? Colors.success : Colors.error }]}>
                      {tx.type === 'ingreso' ? '+' : '-'}S/ {Number(tx.amount).toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Close session */}
            <TouchableOpacity style={styles.closeButton} onPress={() => setCloseModal(true)}>
              <Ionicons name="lock-closed-outline" size={20} color={Colors.textOnPrimary} />
              <Text style={styles.closeButtonText}>Cerrar turno</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Open Session Modal */}
      <Modal visible={openModal} transparent animationType="fade" onRequestClose={() => setOpenModal(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Abrir turno</Text>
            <Text style={styles.modalLabel}>Monto inicial en caja (S/)</Text>
            <TextInput
              style={styles.modalInput} keyboardType="decimal-pad"
              value={openingBalance} onChangeText={setOpeningBalance} placeholder="0.00"
            />
            <TouchableOpacity style={styles.primaryButton} onPress={() => openMutation.mutate()} disabled={openMutation.isPending}>
              {openMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Confirmar apertura</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setOpenModal(false)}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Close Session Modal */}
      <Modal visible={closeModal} transparent animationType="fade" onRequestClose={() => setCloseModal(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Cerrar turno</Text>
            <Text style={styles.modalLabel}>Monto físico en caja (S/)</Text>
            <TextInput
              style={styles.modalInput} keyboardType="decimal-pad"
              value={actualBalance} onChangeText={setActualBalance} placeholder="0.00"
            />
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: Colors.error }]} onPress={() => closeMutation.mutate()} disabled={closeMutation.isPending}>
              {closeMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Cerrar turno</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setCloseModal(false)}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Transaction Modal */}
      <Modal visible={txModal} transparent animationType="fade" onRequestClose={() => setTxModal(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{txType === 'ingreso' ? 'Registrar ingreso' : 'Registrar egreso'}</Text>
            <Text style={styles.modalLabel}>Monto (S/)</Text>
            <TextInput style={styles.modalInput} keyboardType="decimal-pad" value={txAmount} onChangeText={setTxAmount} placeholder="0.00" />
            <Text style={[styles.modalLabel, { marginTop: Spacing.sm }]}>Motivo</Text>
            <TextInput style={styles.modalInput} value={txReason} onChangeText={setTxReason} placeholder="Ej. Compra de bolsas" />
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: txType === 'ingreso' ? Colors.success : Colors.error }]} onPress={() => txMutation.mutate()} disabled={txMutation.isPending}>
              {txMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Confirmar</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setTxModal(false)}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: Colors.primary, paddingHorizontal: Spacing.md,
    paddingTop: 50, paddingBottom: Spacing.md,
  },
  headerTitle: { fontFamily: FontFamily.semiBold, fontSize: 20, color: Colors.textOnPrimary },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  noSession: { alignItems: 'center', paddingTop: Spacing.xxl },
  noSessionTitle: { fontFamily: FontFamily.bold, fontSize: 22, color: Colors.textPrimary, marginTop: Spacing.md },
  noSessionSub: { fontFamily: FontFamily.regular, fontSize: 14, color: Colors.textSecondary, marginBottom: Spacing.xl },
  sessionCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, marginBottom: Spacing.md, ...Shadow.card },
  sessionBadge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.success },
  sessionBadgeText: { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.success, textTransform: 'uppercase' },
  sessionDate: { fontFamily: FontFamily.regular, fontSize: 13, color: Colors.textSecondary, marginBottom: Spacing.md },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  balanceStat: { alignItems: 'center', flex: 1 },
  balanceLabel: { fontFamily: FontFamily.regular, fontSize: 11, color: Colors.textSecondary, marginBottom: 2, textAlign: 'center' },
  balanceValue: { fontFamily: FontFamily.bold, fontSize: 16, color: Colors.textPrimary },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, padding: Spacing.md, borderRadius: Radius.sm },
  actionBtnText: { fontFamily: FontFamily.semiBold, fontSize: 15, color: '#fff' },
  section: { backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md, ...Shadow.card },
  sectionTitle: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Colors.textPrimary, marginBottom: Spacing.sm },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: Colors.gray200 },
  txReason: { flex: 1, fontFamily: FontFamily.regular, fontSize: 13, color: Colors.textSecondary },
  txAmount: { fontFamily: FontFamily.semiBold, fontSize: 14 },
  closeButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, backgroundColor: Colors.error, borderRadius: Radius.sm, padding: Spacing.md, marginTop: Spacing.md },
  closeButtonText: { fontFamily: FontFamily.semiBold, fontSize: 16, color: '#fff' },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, backgroundColor: Colors.primary, borderRadius: Radius.sm, padding: Spacing.md, marginTop: Spacing.sm },
  primaryButtonText: { fontFamily: FontFamily.semiBold, fontSize: 16, color: '#fff' },
  backdrop: { flex: 1, backgroundColor: Colors.backdrop, justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  modal: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.xl, width: '100%', maxWidth: 380, ...Shadow.modal },
  modalTitle: { fontFamily: FontFamily.bold, fontSize: 20, color: Colors.primary, marginBottom: Spacing.md },
  modalLabel: { fontFamily: FontFamily.medium, fontSize: 13, color: Colors.textSecondary, marginBottom: Spacing.xs },
  modalInput: { backgroundColor: Colors.gray100, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, fontFamily: FontFamily.regular, fontSize: 15, color: Colors.textPrimary, marginBottom: Spacing.sm },
  cancelBtn: { alignItems: 'center', padding: Spacing.sm, marginTop: Spacing.xs },
  cancelText: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.textSecondary },
});
