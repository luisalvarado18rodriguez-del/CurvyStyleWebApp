import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';

class CashPage extends StatefulWidget {
  const CashPage({super.key});

  @override
  State<CashPage> createState() => _CashPageState();
}

class _CashPageState extends State<CashPage> {
  bool _isSessionOpen = true;
  double? _actualBalance;

  final _sessionInfo = _SessionInfo(
    openingTime: '2024-03-24 08:30 AM',
    openingBalance: 200.00,
    expectedSales: 1050.40,
  );

  final _history = [
    _CashHistoryRow(date: '2024-03-23', opening: 200, closing: 1450, diff: 0),
    _CashHistoryRow(date: '2024-03-22', opening: 200, closing: 1120, diff: -5),
  ];

  void _closeSession() {
    if (_actualBalance == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Por favor, ingresa el saldo real contado en caja.')),
      );
      return;
    }
    final diff = _actualBalance! - _sessionInfo.totalExpected;
    if (diff.abs() > 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Sesión cerrada con diferencia de S/ ${diff.toStringAsFixed(2)}')),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sesión cerrada con éxito. Caja cuadrada.')),
      );
    }
    setState(() => _isSessionOpen = false);
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Arqueo de Caja',
                    style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.primary),
                  ),
                  Text(
                    'Control de ingresos y cierre de jornada.',
                    style: TextStyle(fontSize: 13, color: Colors.grey),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: (_isSessionOpen ? AppColors.success : AppColors.error).withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      _isSessionOpen ? Icons.lock_open : Icons.lock,
                      size: 14,
                      color: _isSessionOpen ? AppColors.success : AppColors.error,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      _isSessionOpen ? 'ABIERTA' : 'CERRADA',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: _isSessionOpen ? AppColors.success : AppColors.error,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Resumen de Sesión Actual',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 20),
                  Row(
                    children: [
                      _StatColumn(label: 'Saldo Inicial', value: 'S/ ${_sessionInfo.openingBalance.toStringAsFixed(2)}'),
                      _StatColumn(label: 'Ventas', value: 'S/ ${_sessionInfo.expectedSales.toStringAsFixed(2)}'),
                      _StatColumn(
                        label: 'Total Esperado',
                        value: 'S/ ${_sessionInfo.totalExpected.toStringAsFixed(2)}',
                        highlight: true,
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  const Divider(),
                  const SizedBox(height: 16),
                  if (_isSessionOpen) ...[
                    const Text('Cierre de Caja',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 4),
                    Text(
                      'Cuenta el efectivo físico en caja e ingresa el monto total.',
                      style: TextStyle(fontSize: 12, color: Colors.grey[500]),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(
                        labelText: 'Monto Real Contado',
                        prefixText: 'S/ ',
                      ),
                      onChanged: (val) => setState(() => _actualBalance = double.tryParse(val)),
                    ),
                    const SizedBox(height: 12),
                    if (_actualBalance != null)
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.primary.withValues(alpha: 0.05),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              _actualBalance == _sessionInfo.totalExpected
                                  ? Icons.check_circle
                                  : Icons.warning,
                              color: _actualBalance == _sessionInfo.totalExpected
                                  ? AppColors.success
                                  : AppColors.error,
                              size: 20,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Diferencia: S/ ${(_actualBalance! - _sessionInfo.totalExpected).toStringAsFixed(2)}',
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: _closeSession,
                        child: const Text('Cerrar Sesión Hoy'),
                      ),
                    ),
                  ] else ...[
                    Center(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 32),
                        child: Column(
                          children: [
                            const Icon(Icons.check_circle, size: 48, color: AppColors.success),
                            const SizedBox(height: 12),
                            const Text('Día Finalizado',
                                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 12),
                            OutlinedButton(
                              onPressed: () => setState(() => _isSessionOpen = true),
                              child: const Text('Abrir Nueva Sesión'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.history, size: 18, color: AppColors.primary),
                      SizedBox(width: 8),
                      Text('Historial Reciente',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                    ],
                  ),
                  const SizedBox(height: 16),
                  ..._history.map((row) => Container(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        decoration: BoxDecoration(
                          border: Border(bottom: BorderSide(color: Colors.grey[200]!)),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              flex: 2,
                              child: Text(row.date, style: const TextStyle(fontSize: 12)),
                            ),
                            Expanded(
                              flex: 2,
                              child: Text('S/ ${row.opening.toStringAsFixed(2)}',
                                  style: const TextStyle(fontSize: 12)),
                            ),
                            Expanded(
                              flex: 2,
                              child: Text('S/ ${row.closing.toStringAsFixed(2)}',
                                  style: const TextStyle(fontSize: 12)),
                            ),
                            Expanded(
                              flex: 2,
                              child: Text(
                                row.diff == 0 ? 'Cuadrado' : 'S/ ${row.diff.toStringAsFixed(2)}',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: row.diff == 0
                                      ? AppColors.success
                                      : (row.diff < 0 ? AppColors.error : AppColors.warning),
                                ),
                              ),
                            ),
                          ],
                        ),
                      )),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatColumn extends StatelessWidget {
  final String label;
  final String value;
  final bool highlight;

  const _StatColumn({required this.label, required this.value, this.highlight = false});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(label, style: TextStyle(fontSize: 11, color: Colors.grey[500])),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: highlight ? AppColors.primary : Colors.black87,
            ),
          ),
        ],
      ),
    );
  }
}

class _SessionInfo {
  final String openingTime;
  final double openingBalance;
  final double expectedSales;

  _SessionInfo({
    required this.openingTime,
    required this.openingBalance,
    required this.expectedSales,
  });

  double get totalExpected => openingBalance + expectedSales;
}

class _CashHistoryRow {
  final String date;
  final double opening;
  final double closing;
  final double diff;

  _CashHistoryRow({
    required this.date,
    required this.opening,
    required this.closing,
    required this.diff,
  });
}
