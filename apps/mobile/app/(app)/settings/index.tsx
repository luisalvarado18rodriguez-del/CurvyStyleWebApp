import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Alert, ActivityIndicator, Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBluetoothStore } from '@/store/bluetoothStore';
import { useAuthStore } from '@/store/authStore';
import { router } from 'expo-router';
import { Colors, FontFamily, Spacing, Radius, Shadow } from '@/constants/theme';
import { printReceipt } from '@/services/printer/receiptBuilder';

export default function SettingsScreen() {
  const { user, logout } = useAuthStore();
  const { status, connectedDevice, availableDevices, scan, connect, disconnect } = useBluetoothStore();
  const [btExpanded, setBtExpanded] = useState(false);
  const [testPrinting, setTestPrinting] = useState(false);

  const handleScan = async () => {
    setBtExpanded(true);
    await scan();
  };

  const handleConnect = async (device: { name: string; address: string }) => {
    try {
      await connect(device);
      Alert.alert('✅ Conectado', `Impresora "${device.name}" lista.`);
    } catch {
      Alert.alert('Error', 'No se pudo conectar con la impresora. Asegúrate de que esté encendida.');
    }
  };

  const handleTestPrint = async () => {
    if (status !== 'connected') {
      Alert.alert('Sin impresora', 'Conecta una impresora Bluetooth primero.');
      return;
    }
    setTestPrinting(true);
    try {
      await printReceipt({
        orderId: 0,
        sellerName: user?.fullName ?? 'Test',
        date: new Date().toLocaleString('es-PE'),
        items: [{ productName: 'Polo Test', size: 'M', quantity: 1, unitPrice: 35, totalPrice: 35 }],
        subtotal: 35,
        discount: 0,
        total: 35,
        payments: [{ method: 'Efectivo', amount: 35 }],
      });
      Alert.alert('✅ Impresión de prueba enviada');
    } catch (e: any) {
      Alert.alert('Error de impresión', e.message ?? 'Error desconocido');
    } finally {
      setTestPrinting(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Estás segura de que deseas salir?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Configuración</Text>
      </View>

      <FlatList
        data={[]}
        ListHeaderComponent={
          <>
            {/* User info */}
            <View style={styles.userCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{user?.fullName?.[0]?.toUpperCase() ?? '?'}</Text>
              </View>
              <View>
                <Text style={styles.userName}>{user?.fullName}</Text>
                <Text style={styles.userEmail}>{user?.email}</Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleText}>{user?.role?.toUpperCase()}</Text>
                </View>
              </View>
            </View>

            {/* Bluetooth section */}
            <View style={styles.section}>
              <TouchableOpacity style={styles.sectionHeader} onPress={() => setBtExpanded(!btExpanded)}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons name="bluetooth" size={20} color={Colors.primary} />
                  <Text style={styles.sectionTitle}>Impresora Bluetooth</Text>
                </View>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, status === 'connected' ? styles.dotGreen : styles.dotGray]} />
                  <Text style={styles.statusText}>
                    {status === 'connected' ? connectedDevice?.name ?? 'Conectada'
                      : status === 'scanning' ? 'Buscando...'
                      : status === 'connecting' ? 'Conectando...'
                      : 'Desconectada'}
                  </Text>
                  <Ionicons name={btExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textDisabled} />
                </View>
              </TouchableOpacity>

              {btExpanded && (
                <View style={styles.btBody}>
                  {status === 'connected' ? (
                    <>
                      <Text style={styles.connectedDevice}>📡 {connectedDevice?.name}</Text>
                      <TouchableOpacity style={[styles.btButton, { backgroundColor: Colors.success }]} onPress={handleTestPrint} disabled={testPrinting}>
                        {testPrinting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btButtonText}>Imprimir prueba</Text>}
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.btButton, { backgroundColor: Colors.error, marginTop: Spacing.xs }]} onPress={disconnect}>
                        <Text style={styles.btButtonText}>Desconectar</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity style={styles.btButton} onPress={handleScan} disabled={status === 'scanning'}>
                        {status === 'scanning'
                          ? <ActivityIndicator color="#fff" />
                          : <><Ionicons name="search" size={16} color="#fff" /><Text style={styles.btButtonText}>Buscar dispositivos</Text></>
                        }
                      </TouchableOpacity>

                      {availableDevices.map((d) => (
                        <TouchableOpacity key={d.address} style={styles.deviceRow} onPress={() => handleConnect(d)}>
                          <Ionicons name="print-outline" size={18} color={Colors.primary} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.deviceName}>{d.name || 'Dispositivo desconocido'}</Text>
                            <Text style={styles.deviceAddress}>{d.address}</Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={Colors.textDisabled} />
                        </TouchableOpacity>
                      ))}
                    </>
                  )}
                </View>
              )}
            </View>

            {/* Logout */}
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color={Colors.error} />
              <Text style={styles.logoutText}>Cerrar sesión</Text>
            </TouchableOpacity>

            <Text style={styles.version}>CurvyStyle POS v1.0.0</Text>
          </>
        }
        renderItem={() => null}
        keyExtractor={() => 'header'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingTop: 50, paddingBottom: Spacing.md },
  headerTitle: { fontFamily: FontFamily.semiBold, fontSize: 20, color: Colors.textOnPrimary },

  userCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.surface, margin: Spacing.md, borderRadius: Radius.md, padding: Spacing.md, ...Shadow.card },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontFamily: FontFamily.bold, fontSize: 24, color: '#fff' },
  userName: { fontFamily: FontFamily.semiBold, fontSize: 16, color: Colors.textPrimary },
  userEmail: { fontFamily: FontFamily.regular, fontSize: 13, color: Colors.textSecondary },
  roleBadge: { marginTop: 4, backgroundColor: Colors.overlay, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full, alignSelf: 'flex-start' },
  roleText: { fontFamily: FontFamily.semiBold, fontSize: 10, color: Colors.primary },

  section: { backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginBottom: Spacing.sm, borderRadius: Radius.md, overflow: 'hidden', ...Shadow.card },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  sectionTitle: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Colors.textPrimary },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dotGreen: { backgroundColor: Colors.success },
  dotGray: { backgroundColor: Colors.textDisabled },
  statusText: { fontFamily: FontFamily.medium, fontSize: 12, color: Colors.textSecondary },
  btBody: { borderTopWidth: 1, borderTopColor: Colors.border, padding: Spacing.md },
  btButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, backgroundColor: Colors.primary, borderRadius: Radius.sm, padding: Spacing.md },
  btButtonText: { fontFamily: FontFamily.semiBold, fontSize: 14, color: '#fff' },
  connectedDevice: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.success, marginBottom: Spacing.sm },
  deviceRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.gray200 },
  deviceName: { fontFamily: FontFamily.medium, fontSize: 14, color: Colors.textPrimary },
  deviceAddress: { fontFamily: FontFamily.regular, fontSize: 11, color: Colors.textSecondary },

  logoutButton: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, margin: Spacing.md, padding: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.error + '40' },
  logoutText: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Colors.error },
  version: { textAlign: 'center', fontFamily: FontFamily.regular, fontSize: 12, color: Colors.textDisabled, marginBottom: Spacing.xl },
});
