import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../../../models/product.dart';
import '../../../models/product_variant.dart';
import '../../../services/inventory_service.dart';

void showVariantsDialog({
  required BuildContext context,
  required Product product,
  required InventoryService service,
  required VoidCallback onStockUpdated,
}) {
  showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => _VariantsListContent(
      product: product,
      service: service,
      onStockUpdated: onStockUpdated,
    ),
  );
}

class _VariantsListContent extends StatelessWidget {
  final Product product;
  final InventoryService service;
  final VoidCallback onStockUpdated;

  const _VariantsListContent({
    required this.product,
    required this.service,
    required this.onStockUpdated,
  });

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.55,
      minChildSize: 0.3,
      maxChildSize: 0.8,
      expand: false,
      builder: (context, scrollController) {
        return Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Variantes — ${product.name}',
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 16),
              Expanded(
                child: product.variants.isEmpty
                    ? const Center(child: Text('Sin variantes registradas'))
                    : ListView.separated(
                        controller: scrollController,
                        itemCount: product.variants.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (ctx, i) {
                          final variant = product.variants[i];
                          return ListTile(
                            leading: CircleAvatar(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                              child: Text(variant.size, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            ),
                            title: Row(
                              children: [
                                Text(
                                  variant.sku.isNotEmpty ? variant.sku : '—',
                                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                                ),
                                const SizedBox(width: 8),
                                Icon(Icons.qr_code, size: 12, color: Colors.grey[400]),
                                const SizedBox(width: 4),
                                Text(variant.barcode, style: TextStyle(fontSize: 11, color: Colors.grey[500])),
                              ],
                            ),
                            subtitle: Text(
                              'Stock: ${variant.stock} uds  ·  Precio: S/ ${variant.price.toStringAsFixed(2)}',
                              style: const TextStyle(fontSize: 12),
                            ),
                            trailing: TextButton.icon(
                              icon: const Icon(Icons.tune, size: 16),
                              label: const Text('Ajustar', style: TextStyle(fontSize: 12)),
                              onPressed: () => _showAdjustDialog(ctx, variant),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _showAdjustDialog(BuildContext context, ProductVariant variant) {
    final qtyController = TextEditingController();
    String? reason;

    const reasons = [
      'Ingreso manual',
      'Devolución',
      'Error de conteo',
      'Venta manual',
      'Merma / Pérdida',
    ];

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Ajustar stock — Talla ${variant.size}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: qtyController,
                keyboardType: const TextInputType.numberWithOptions(signed: true),
                decoration: const InputDecoration(
                  labelText: 'Cantidad (+ sumar / - restar)',
                  hintText: 'Ej: 5 ó -2',
                ),
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                decoration: const InputDecoration(labelText: 'Motivo del ajuste'),
                items: reasons.map((r) => DropdownMenuItem(value: r, child: Text(r))).toList(),
                onChanged: (val) => setDialogState(() => reason = val),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              onPressed: () async {
                final qty = int.tryParse(qtyController.text);
                if (qty == null || reason == null) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Completa todos los campos')),
                  );
                  return;
                }
                try {
                  await service.adjustStock(
                    variantId: variant.id!,
                    quantityChange: qty,
                    reason: reason!,
                  );
                  if (context.mounted) {
                    Navigator.of(ctx).pop();
                    Navigator.of(context).pop();
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Stock actualizado correctamente')),
                    );
                    onStockUpdated();
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Error: $e')),
                    );
                  }
                }
              },
              child: const Text('Confirmar Ajuste'),
            ),
          ],
        ),
      ),
    );
  }
}
