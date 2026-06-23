import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/movement.dart';
import '../../services/history_service.dart';

class HistoryPage extends StatefulWidget {
  const HistoryPage({super.key});

  @override
  State<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends State<HistoryPage> {
  List<Movement> _data = [];
  bool _loading = true;
  String _searchText = '';
  late HistoryService _service;

  @override
  void initState() {
    super.initState();
    _service = HistoryService(api: context.read<ApiClient>());
    _fetchHistory();
  }

  Future<void> _fetchHistory() async {
    setState(() => _loading = true);
    try {
      _data = await _service.getMovements();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<Movement> get _filteredData {
    if (_searchText.isEmpty) return _data;
    final term = _searchText.toLowerCase();
    return _data.where((m) {
      return (m.productName?.toLowerCase().contains(term) ?? false) ||
          (m.userName?.toLowerCase().contains(term) ?? false);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  decoration: const InputDecoration(
                    hintText: 'Buscar por producto o usuario...',
                    prefixIcon: Icon(Icons.search, color: AppColors.textSecondary),
                  ),
                  onChanged: (val) => setState(() => _searchText = val),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                icon: const Icon(Icons.refresh),
                onPressed: _fetchHistory,
                tooltip: 'Refrescar',
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _filteredData.isEmpty
                  ? const Center(child: Text('Sin movimientos'))
                  : RefreshIndicator(
                      onRefresh: _fetchHistory,
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        itemCount: _filteredData.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, index) {
                          final m = _filteredData[index];
                          return _MovementTile(movement: m);
                        },
                      ),
                    ),
        ),
      ],
    );
  }
}

class _MovementTile extends StatelessWidget {
  final Movement movement;

  const _MovementTile({required this.movement});

  @override
  Widget build(BuildContext context) {
    final dateStr = movement.createdAt != null
        ? DateFormat('dd/MM/yyyy HH:mm').format(DateTime.parse(movement.createdAt!))
        : '-';

    final typeConfig = _getTypeConfig(movement.type);
    final total = (movement.quantity * (movement.price ?? 0)).abs();

    return ExpansionTile(
      tilePadding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
      leading: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: AppColors.cardBg,
          borderRadius: BorderRadius.circular(8),
        ),
        child: const Icon(Icons.shopping_bag_outlined, size: 20, color: AppColors.primary),
      ),
      title: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  movement.productName ?? '-',
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      decoration: BoxDecoration(
                        color: AppColors.warning.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        'Talla ${movement.size ?? '-'}',
                        style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w600),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(dateStr, style: TextStyle(fontSize: 10, color: Colors.grey[500])),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
      subtitle: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: typeConfig.color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(typeConfig.icon, size: 12, color: typeConfig.color),
                const SizedBox(width: 4),
                Text(
                  typeConfig.label,
                  style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: typeConfig.color),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              color: (movement.quantity > 0 ? AppColors.success : AppColors.error).withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              movement.quantity > 0 ? '+${movement.quantity}' : '${movement.quantity}',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: movement.quantity > 0 ? AppColors.success : AppColors.error,
              ),
            ),
          ),
          const Spacer(),
          Text(
            'S/ ${total.toStringAsFixed(2)}',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: movement.quantity > 0 ? AppColors.success : AppColors.primary,
            ),
          ),
        ],
      ),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (movement.payments.isNotEmpty) ...[
                Text('Pagos:', style: TextStyle(fontSize: 11, color: Colors.grey[500], fontWeight: FontWeight.w600)),
                ...movement.payments.map((p) => Padding(
                      padding: const EdgeInsets.only(left: 8, top: 2),
                      child: Text(
                        '• ${p.method}: S/ ${p.amount.toStringAsFixed(2)}',
                        style: TextStyle(fontSize: 11, color: Colors.grey[600]),
                      ),
                    )),
                const SizedBox(height: 4),
              ],
              Row(
                children: [
                  Icon(Icons.person_outline, size: 14, color: Colors.grey[400]),
                  const SizedBox(width: 4),
                  Text(movement.userName ?? 'Sistema', style: TextStyle(fontSize: 11, color: Colors.grey[600])),
                ],
              ),
              if (movement.notes != null && movement.notes!.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(movement.notes!, style: TextStyle(fontSize: 11, color: Colors.grey[500], fontStyle: FontStyle.italic)),
              ],
            ],
          ),
        ),
      ],
    );
  }

  _TypeConfig _getTypeConfig(String type) {
    switch (type) {
      case 'SALE':
        return _TypeConfig('VENTA', Colors.blue, Icons.shopping_cart);
      case 'ADJUSTMENT':
        return _TypeConfig('AJUSTE', Colors.orange, Icons.build);
      case 'INITIAL':
        return _TypeConfig('INICIAL', AppColors.success, Icons.arrow_upward);
      case 'RETURN':
        return _TypeConfig('DEVOLUCIÓN', Colors.purple, Icons.arrow_downward);
      default:
        return _TypeConfig(type, Colors.grey, Icons.info);
    }
  }
}

class _TypeConfig {
  final String label;
  final Color color;
  final IconData icon;

  _TypeConfig(this.label, this.color, this.icon);
}
