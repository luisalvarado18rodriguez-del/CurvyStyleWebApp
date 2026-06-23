import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/product.dart';
import '../../models/product_variant.dart';
import '../../models/payment_method.dart';
import '../../providers/auth_provider.dart';
import '../../services/inventory_service.dart';
import '../../services/sales_service.dart';

class _CartItem {
  final int variantId;
  final String productName;
  final String? imageUrl;
  final String size;
  final double price;
  final int stock;
  int quantity;

  _CartItem({
    required this.variantId,
    required this.productName,
    this.imageUrl,
    required this.size,
    required this.price,
    required this.stock,
    this.quantity = 1,
  });
}

class _ActivePayment {
  final int methodId;
  final String methodName;
  final double amount;
  final String reference;

  _ActivePayment({
    required this.methodId,
    required this.methodName,
    required this.amount,
    this.reference = '',
  });
}

class SalesPage extends StatefulWidget {
  const SalesPage({super.key});

  @override
  State<SalesPage> createState() => _SalesPageState();
}

class _SalesPageState extends State<SalesPage> {
  List<Product> _inventory = [];
  List<PaymentMethod> _paymentMethods = [];
  bool _loading = true;
  String _searchText = '';
  String? _selectedCategory;
  final List<_CartItem> _cart = [];

  late InventoryService _inventoryService;
  late SalesService _salesService;

  @override
  void initState() {
    super.initState();
    final api = context.read<ApiClient>();
    _inventoryService = InventoryService(api: api);
    _salesService = SalesService(api: api);
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _inventoryService.getInventory(),
        _salesService.getPaymentMethods(),
      ]);
      setState(() {
        _inventory = results[0] as List<Product>;
        _paymentMethods = results[1] as List<PaymentMethod>;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error al cargar datos: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<String> get _categories {
    return _inventory
        .map((p) => p.category)
        .whereType<String>()
        .toSet()
        .toList();
  }

  List<Product> get _filteredCatalog {
    return _inventory.where((p) {
      final matchesSearch = p.name.toLowerCase().contains(_searchText.toLowerCase()) ||
          p.variants.any((v) => v.barcode == _searchText);
      final matchesCat = _selectedCategory == null || p.category == _selectedCategory;
      return matchesSearch && matchesCat;
    }).toList();
  }

  double get _cartTotal => _cart.fold(0, (sum, item) => sum + item.price * item.quantity);

  void _addToCart(ProductVariant variant, Product product) {
    if (variant.stock <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sin stock disponible')),
      );
      return;
    }

    setState(() {
      final existing = _cart.where((i) => i.variantId == variant.id).toList();
      if (existing.isNotEmpty) {
        if (existing.first.quantity >= variant.stock) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Máximo stock alcanzado')),
          );
          return;
        }
        existing.first.quantity++;
      } else {
        _cart.add(_CartItem(
          variantId: variant.id!,
          productName: product.name,
          imageUrl: product.imageUrl,
          size: variant.size,
          price: variant.price,
          stock: variant.stock,
        ));
      }
    });

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('${product.name} (${variant.size}) añadido'),
        duration: const Duration(seconds: 1),
      ),
    );
  }

  void _updateQuantity(int variantId, int delta) {
    setState(() {
      final item = _cart.firstWhere((i) => i.variantId == variantId);
      final newQty = item.quantity + delta;
      if (newQty <= 0) {
        _cart.removeWhere((i) => i.variantId == variantId);
      } else if (newQty <= item.stock) {
        item.quantity = newQty;
      }
    });
  }

  void _showSizeSelector(Product product) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Seleccionar talla: ${product.name}',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: product.variants.map((v) {
                final disabled = v.stock <= 0;
                return SizedBox(
                  width: (MediaQuery.of(ctx).size.width - 72) / 2,
                  child: OutlinedButton(
                    onPressed: disabled
                        ? null
                        : () {
                            Navigator.of(ctx).pop();
                            _addToCart(v, product);
                          },
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Column(
                      children: [
                        Text(
                          'Talla ${v.size}',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        Text(
                          'S/ ${v.price.toStringAsFixed(2)} · ${v.stock} uds',
                          style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  void _showCheckout() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => _CheckoutSheet(
        cartTotal: _cartTotal,
        cart: _cart,
        paymentMethods: _paymentMethods,
        salesService: _salesService,
        userId: context.read<AuthProvider>().user?.id,
        onSaleComplete: () {
          setState(() => _cart.clear());
          _fetchData();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: TextField(
            decoration: const InputDecoration(
              hintText: 'Escanear o buscar producto...',
              prefixIcon: Icon(Icons.search, color: AppColors.textSecondary),
              filled: true,
              fillColor: Colors.white,
            ),
            onChanged: (val) => setState(() => _searchText = val),
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            children: [
              _FilterChip(
                label: 'Todos',
                selected: _selectedCategory == null,
                onTap: () => setState(() => _selectedCategory = null),
              ),
              ..._categories.map((cat) => _FilterChip(
                    label: cat,
                    selected: _selectedCategory == cat,
                    onTap: () => setState(() => _selectedCategory = cat),
                  )),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _filteredCatalog.isEmpty
                  ? const Center(child: Text('Sin productos'))
                  : GridView.builder(
                      padding: const EdgeInsets.all(12),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: 0.78,
                      ),
                      itemCount: _filteredCatalog.length,
                      itemBuilder: (context, index) {
                        final product = _filteredCatalog[index];
                        return _ProductCard(
                          product: product,
                          onTap: () => _showSizeSelector(product),
                        );
                      },
                    ),
        ),
        _CartBar(
          itemCount: _cart.fold(0, (sum, item) => sum + item.quantity),
          total: _cartTotal,
          cart: _cart,
          onCheckout: _showCheckout,
          onUpdateQuantity: _updateQuantity,
        ),
      ],
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _FilterChip({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          decoration: BoxDecoration(
            color: selected ? AppColors.primary : Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: selected ? AppColors.primary : Colors.grey[300]!,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: selected ? Colors.white : Colors.grey[600],
            ),
          ),
        ),
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  final Product product;
  final VoidCallback onTap;

  const _ProductCard({required this.product, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Container(
                width: double.infinity,
                color: AppColors.cardBg,
                child: product.imageUrl != null && product.imageUrl!.isNotEmpty
                    ? Image.memory(
                        base64Decode(product.imageUrl!.split(',').last),
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) =>
                            const Center(child: Icon(Icons.checkroom, size: 40, color: AppColors.textSecondary)),
                      )
                    : const Center(child: Icon(Icons.checkroom, size: 40, color: AppColors.textSecondary)),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                  Text(
                    '${product.variants.length} tallas',
                    style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CartBar extends StatelessWidget {
  final int itemCount;
  final double total;
  final List<_CartItem> cart;
  final VoidCallback onCheckout;
  final void Function(int variantId, int delta) onUpdateQuantity;

  const _CartBar({
    required this.itemCount,
    required this.total,
    required this.cart,
    required this.onCheckout,
    required this.onUpdateQuantity,
  });

  void _showCartDetail(BuildContext context) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Carrito de Venta',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 16),
              if (cart.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Text('El carrito está vacío'),
                )
              else
                ConstrainedBox(
                  constraints: BoxConstraints(
                    maxHeight: MediaQuery.of(ctx).size.height * 0.4,
                  ),
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: cart.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (_, i) {
                      final item = cart[i];
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: CircleAvatar(
                          backgroundColor: AppColors.cardBg,
                          child: const Icon(Icons.checkroom, color: AppColors.textSecondary),
                        ),
                        title: Text(item.productName, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                        subtitle: Text('Talla ${item.size}', style: const TextStyle(fontSize: 11)),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(
                              icon: const Icon(Icons.remove, size: 18),
                              onPressed: () {
                                onUpdateQuantity(item.variantId, -1);
                                setSheetState(() {});
                              },
                            ),
                            Text('${item.quantity}', style: const TextStyle(fontWeight: FontWeight.w600)),
                            IconButton(
                              icon: const Icon(Icons.add, size: 18),
                              onPressed: () {
                                onUpdateQuantity(item.variantId, 1);
                                setSheetState(() {});
                              },
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'S/ ${(item.price * item.quantity).toStringAsFixed(2)}',
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              const SizedBox(height: 12),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 12,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: Row(
        children: [
          GestureDetector(
            onTap: cart.isNotEmpty ? () => _showCartDetail(context) : null,
            child: Badge(
              label: Text('$itemCount'),
              isLabelVisible: itemCount > 0,
              child: const Icon(Icons.shopping_cart, color: AppColors.primary, size: 28),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text('Total', style: TextStyle(fontSize: 12, color: Colors.grey)),
                Text(
                  'S/ ${total.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primary,
                  ),
                ),
              ],
            ),
          ),
          SizedBox(
            height: 52,
            child: FilledButton(
              onPressed: cart.isEmpty ? null : onCheckout,
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              child: const Text('COBRAR', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
            ),
          ),
        ],
      ),
    );
  }
}

class _CheckoutSheet extends StatefulWidget {
  final double cartTotal;
  final List<_CartItem> cart;
  final List<PaymentMethod> paymentMethods;
  final SalesService salesService;
  final int? userId;
  final VoidCallback onSaleComplete;

  const _CheckoutSheet({
    required this.cartTotal,
    required this.cart,
    required this.paymentMethods,
    required this.salesService,
    required this.userId,
    required this.onSaleComplete,
  });

  @override
  State<_CheckoutSheet> createState() => _CheckoutSheetState();
}

class _CheckoutSheetState extends State<_CheckoutSheet> {
  final List<_ActivePayment> _payments = [];
  final _amountController = TextEditingController();
  final _referenceController = TextEditingController();
  int? _selectedMethodId;
  bool _submitting = false;

  double get _totalPaid => _payments.fold(0, (sum, p) => sum + p.amount);
  double get _pending => (widget.cartTotal - _totalPaid).clamp(0, double.infinity);

  @override
  void initState() {
    super.initState();
    if (widget.paymentMethods.isNotEmpty) {
      _selectedMethodId = widget.paymentMethods.first.id;
    }
    _amountController.text = widget.cartTotal.toStringAsFixed(2);
  }

  @override
  void dispose() {
    _amountController.dispose();
    _referenceController.dispose();
    super.dispose();
  }

  void _addPayment() {
    if (_selectedMethodId == null) return;
    final amount = double.tryParse(_amountController.text) ?? 0;
    if (amount <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ingresa un monto válido')),
      );
      return;
    }
    if (amount > _pending + 0.01) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('El monto supera el total pendiente')),
      );
      return;
    }

    final method = widget.paymentMethods.firstWhere((m) => m.id == _selectedMethodId);
    setState(() {
      _payments.add(_ActivePayment(
        methodId: method.id,
        methodName: method.name,
        amount: amount,
        reference: _referenceController.text,
      ));
      _referenceController.clear();
      _amountController.text = _pending > 0 ? (_pending - amount).clamp(0, double.infinity).toStringAsFixed(2) : '0.00';
    });
  }

  void _removePayment(int index) {
    setState(() => _payments.removeAt(index));
  }

  Future<void> _processSale() async {
    if (_pending > 0.01) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Aún falta cobrar S/ ${_pending.toStringAsFixed(2)}')),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final saleData = {
        'userId': widget.userId,
        'subtotal': widget.cartTotal,
        'total': widget.cartTotal,
        'items': widget.cart
            .map((i) => {
                  'variantId': i.variantId,
                  'quantity': i.quantity,
                  'unitPrice': i.price,
                  'totalPrice': i.price * i.quantity,
                })
            .toList(),
        'payments': _payments
            .map((p) => {
                  'methodId': p.methodId,
                  'amount': p.amount,
                  'reference': p.reference,
                })
            .toList(),
      };

      final res = await widget.salesService.processSale(saleData);
      if (mounted) {
        Navigator.of(context).pop();
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('¡Venta Exitosa!'),
            content: Text('Orden #${res['orderId']} procesada exitosamente.'),
            actions: [
              FilledButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  widget.onSaleComplete();
                },
                child: const Text('Aceptar'),
              ),
            ],
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.75,
      minChildSize: 0.5,
      maxChildSize: 0.92,
      expand: false,
      builder: (context, scrollController) {
        return SingleChildScrollView(
          controller: scrollController,
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: Colors.grey[300],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'Total: S/ ${widget.cartTotal.toStringAsFixed(2)}',
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: 4),
              _pending > 0
                  ? Text.rich(
                      TextSpan(children: [
                        const TextSpan(text: 'Pendiente: ', style: TextStyle(color: Colors.grey)),
                        TextSpan(
                          text: 'S/ ${_pending.toStringAsFixed(2)}',
                          style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.error),
                        ),
                      ]),
                    )
                  : const Text(
                      '¡Pago completo!',
                      style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.success),
                    ),
              const SizedBox(height: 20),
              if (_payments.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.cardBg,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'PAGOS REGISTRADOS',
                        style: TextStyle(fontSize: 11, color: Colors.grey[500], fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 8),
                      ...List.generate(_payments.length, (i) {
                        final p = _payments[i];
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.primary.withValues(alpha: 0.1),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  p.methodName,
                                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.primary),
                                ),
                              ),
                              if (p.reference.isNotEmpty) ...[
                                const SizedBox(width: 8),
                                Text('(${p.reference})', style: TextStyle(fontSize: 11, color: Colors.grey[500])),
                              ],
                              const Spacer(),
                              Text('S/ ${p.amount.toStringAsFixed(2)}', style: const TextStyle(fontWeight: FontWeight.w600)),
                              const SizedBox(width: 4),
                              GestureDetector(
                                onTap: () => _removePayment(i),
                                child: const Icon(Icons.close, size: 16, color: AppColors.error),
                              ),
                            ],
                          ),
                        );
                      }),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
              if (_pending > 0) ...[
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.grey[200]!),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Agregar método de pago',
                        style: TextStyle(fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 12),
                      DropdownButtonFormField<int>(
                        initialValue: _selectedMethodId,
                        decoration: const InputDecoration(labelText: 'Método'),
                        items: widget.paymentMethods
                            .map((m) => DropdownMenuItem(value: m.id, child: Text(m.name)))
                            .toList(),
                        onChanged: (val) => setState(() => _selectedMethodId = val),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            flex: 3,
                            child: TextField(
                              controller: _amountController,
                              keyboardType: const TextInputType.numberWithOptions(decimal: true),
                              decoration: const InputDecoration(
                                labelText: 'Monto',
                                prefixText: 'S/ ',
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            flex: 2,
                            child: OutlinedButton.icon(
                              onPressed: _addPayment,
                              icon: const Icon(Icons.add),
                              label: const Text('Agregar'),
                            ),
                          ),
                        ],
                      ),
                      if (_selectedMethodId != null &&
                          widget.paymentMethods.any(
                            (m) => m.id == _selectedMethodId && m.requiresReference,
                          )) ...[
                        const SizedBox(height: 12),
                        TextField(
                          controller: _referenceController,
                          decoration: const InputDecoration(
                            labelText: 'Referencia / Operación',
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                height: 56,
                child: FilledButton(
                  onPressed: _pending > 0.01 || _submitting ? null : _processSale,
                  style: FilledButton.styleFrom(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                  ),
                  child: _submitting
                      ? const SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text(
                          'FINALIZAR VENTA',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                        ),
                ),
              ),
              const SizedBox(height: 16),
            ],
          ),
        );
      },
    );
  }
}
