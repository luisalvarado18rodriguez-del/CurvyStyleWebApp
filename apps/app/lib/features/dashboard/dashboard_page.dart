import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';

class DashboardPage extends StatelessWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context) {
    final stats = [
      _Stat('Ventas del Día', 'S/ 1,250.40', Icons.trending_up, AppColors.primary),
      _Stat('Productos Vendidos', '42', Icons.shopping_bag_outlined, AppColors.success),
      _Stat('Nuevos Clientes', '8', Icons.person_outline, AppColors.warning),
      _Stat('Caja Actual', 'S/ 350.00', Icons.account_balance_wallet_outlined, AppColors.error),
    ];

    final recentSales = [
      _SaleRow('2024-03-24 14:30', '2', 'S/ 120.00', true),
      _SaleRow('2024-03-24 13:15', '1', 'S/ 85.00', true),
      _SaleRow('2024-03-24 12:45', '3', 'S/ 245.00', false),
    ];

    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Resumen de Actividad',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Bienvenido de nuevo, aquí tienes lo más relevante de hoy.',
            style: TextStyle(fontSize: 13, color: Colors.grey[500]),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              for (int i = 0; i < stats.length; i++) ...[
                if (i > 0) const SizedBox(width: 12),
                Expanded(child: _StatCard(stat: stats[i])),
              ],
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Ventas Recientes',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          ),
                        ),
                        TextButton(
                          onPressed: () {},
                          child: const Text('Ver todo'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    _SalesHeader(),
                    const Divider(height: 1),
                    Expanded(
                      child: ListView(
                        children: recentSales
                            .map((sale) => _SalesRowWidget(sale: sale))
                            .toList(),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Stat {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  _Stat(this.title, this.value, this.icon, this.color);
}

class _StatCard extends StatelessWidget {
  final _Stat stat;

  const _StatCard({required this.stat});

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Stack(
        children: [
          Positioned(
            right: -8,
            bottom: -8,
            child: Icon(stat.icon, size: 64, color: stat.color.withValues(alpha: 0.07)),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Row(
                  children: [
                    Icon(stat.icon, size: 18, color: stat.color),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        stat.title,
                        style: TextStyle(fontSize: 12, color: Colors.grey[500]),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  stat.value,
                  style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: stat.color,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SaleRow {
  final String date;
  final String items;
  final String total;
  final bool confirmed;

  _SaleRow(this.date, this.items, this.total, this.confirmed);
}

class _SalesHeader extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Expanded(flex: 3, child: Text('Fecha/Hora', style: _headerStyle)),
          Expanded(flex: 1, child: Text('Items', style: _headerStyle)),
          Expanded(flex: 2, child: Text('Total', style: _headerStyle)),
          Expanded(flex: 2, child: Text('Estado', style: _headerStyle)),
        ],
      ),
    );
  }

  TextStyle get _headerStyle => TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        color: Colors.grey[400],
        letterSpacing: 0.5,
      );
}

class _SalesRowWidget extends StatelessWidget {
  final _SaleRow sale;

  const _SalesRowWidget({required this.sale});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: Text(sale.date, style: const TextStyle(fontSize: 13)),
          ),
          Expanded(
            flex: 1,
            child: Text(sale.items, style: const TextStyle(fontSize: 13)),
          ),
          Expanded(
            flex: 2,
            child: Text(
              sale.total,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
          Expanded(
            flex: 2,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: (sale.confirmed ? AppColors.success : AppColors.error)
                    .withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                sale.confirmed ? 'CONFIRMADA' : 'CANCELADA',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                  color: sale.confirmed ? AppColors.success : AppColors.error,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
