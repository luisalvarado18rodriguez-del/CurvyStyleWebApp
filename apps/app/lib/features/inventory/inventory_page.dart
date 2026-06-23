import 'dart:convert';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/product.dart';
import '../../providers/auth_provider.dart';
import '../../services/inventory_service.dart';
import 'widgets/variants_list_dialog.dart';

class InventoryPage extends StatefulWidget {
  const InventoryPage({super.key});

  @override
  State<InventoryPage> createState() => _InventoryPageState();
}

class _InventoryPageState extends State<InventoryPage> {
  List<Product> _inventory = [];
  List<Map<String, dynamic>> _origins = [];
  bool _loading = true;
  String _searchText = '';
  late InventoryService _service;

  @override
  void initState() {
    super.initState();
    _service = InventoryService(api: context.read<ApiClient>());
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _service.getInventory(),
        _service.getOrigins(),
      ]);
      setState(() {
        _inventory = results[0] as List<Product>;
        _origins = results[1] as List<Map<String, dynamic>>;
      });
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

  List<Product> get _filteredInventory {
    if (_searchText.isEmpty) return _inventory;
    final term = _searchText.toLowerCase();
    return _inventory.where((p) {
      return p.name.toLowerCase().contains(term) ||
          (p.category?.toLowerCase().contains(term) ?? false) ||
          (p.originName?.toLowerCase().contains(term) ?? false);
    }).toList();
  }

  Future<void> _deleteProduct(int id) async {
    try {
      await _service.deleteProduct(id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Producto eliminado correctamente')),
        );
      }
      _fetchData();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    }
  }

  void _openProductForm({Product? product}) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _ProductFormPage(
          service: _service,
          origins: _origins,
          product: product,
          userId: context.read<AuthProvider>().user?.id,
          onSaved: () {
            Navigator.of(context).pop();
            _fetchData();
          },
        ),
      ),
    );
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
                    hintText: 'Buscar por nombre, categoría...',
                    prefixIcon: Icon(Icons.search, color: AppColors.textSecondary),
                  ),
                  onChanged: (val) => setState(() => _searchText = val),
                ),
              ),
              const SizedBox(width: 12),
              FloatingActionButton(
                heroTag: 'add_product',
                onPressed: () => _openProductForm(),
                child: const Icon(Icons.add),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _filteredInventory.isEmpty
                  ? Center(
                      child: Text(
                        _searchText.isEmpty ? 'No hay productos registrados' : 'Sin resultados',
                        style: TextStyle(color: Colors.grey[500]),
                      ),
                    )
                  : GridView.builder(
                      padding: const EdgeInsets.all(12),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 12,
                        mainAxisSpacing: 12,
                        childAspectRatio: 0.62,
                      ),
                      itemCount: _filteredInventory.length,
                      itemBuilder: (context, index) {
                        final product = _filteredInventory[index];
                        return _InventoryCard(
                          product: product,
                          onEdit: () => _openProductForm(product: product),
                          onDelete: () => _confirmDelete(product),
                          onVariants: () => showVariantsDialog(
                            context: context,
                            product: product,
                            service: _service,
                            onStockUpdated: _fetchData,
                          ),
                        );
                      },
                    ),
        ),
      ],
    );
  }

  void _confirmDelete(Product product) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Eliminar producto'),
        content: const Text('¿Estás seguro de eliminar este producto?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('No'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              _deleteProduct(product.id);
            },
            style: FilledButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Sí, eliminar'),
          ),
        ],
      ),
    );
  }
}

class _InventoryCard extends StatelessWidget {
  final Product product;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  final VoidCallback onVariants;

  const _InventoryCard({
    required this.product,
    required this.onEdit,
    required this.onDelete,
    required this.onVariants,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 5,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Container(
                  color: AppColors.cardBg,
                  child: product.imageUrl != null && product.imageUrl!.isNotEmpty
                      ? Image.memory(
                          base64Decode(product.imageUrl!.split(',').last),
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) =>
                              const Center(child: Icon(Icons.checkroom, size: 48, color: AppColors.textSecondary)),
                        )
                      : const Center(child: Icon(Icons.checkroom, size: 48, color: AppColors.textSecondary)),
                ),
                if (product.totalStock < 5)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: AppColors.error,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: const Text(
                        'STOCK BAJO',
                        style: TextStyle(color: Colors.white, fontSize: 9, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            flex: 4,
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Icon(Icons.label_outline, size: 12, color: Colors.grey[400]),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          product.category ?? 'Sin categoría',
                          style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  Row(
                    children: [
                      Icon(Icons.inventory_2_outlined, size: 12, color: Colors.grey[400]),
                      const SizedBox(width: 4),
                      Text(
                        '${product.totalStock} uds · ${product.variants.length} var.',
                        style: TextStyle(fontSize: 11, color: Colors.grey[500]),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      _IconAction(icon: Icons.grid_view, onTap: onVariants, tooltip: 'Variantes'),
                      _IconAction(icon: Icons.edit_outlined, onTap: onEdit, tooltip: 'Editar'),
                      _IconAction(
                        icon: Icons.delete_outline,
                        onTap: onDelete,
                        tooltip: 'Eliminar',
                        color: AppColors.error,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _IconAction extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  final String tooltip;
  final Color? color;

  const _IconAction({required this.icon, required this.onTap, required this.tooltip, this.color});

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(icon, size: 20, color: color ?? Colors.grey[600]),
        ),
      ),
    );
  }
}

class _ProductFormPage extends StatefulWidget {
  final InventoryService service;
  final List<Map<String, dynamic>> origins;
  final Product? product;
  final int? userId;
  final VoidCallback onSaved;

  const _ProductFormPage({
    required this.service,
    required this.origins,
    this.product,
    this.userId,
    required this.onSaved,
  });

  @override
  State<_ProductFormPage> createState() => _ProductFormPageState();
}

class _ProductFormPageState extends State<_ProductFormPage> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  String? _category;
  int? _originId;
  String? _imageBase64;
  bool _submitting = false;

  final List<_VariantRow> _variants = [];

  static const _categories = ['Vestidos', 'Pantalones', 'Gala', 'Tops', 'Accesorios', 'Calzado'];

  bool get _isEditing => widget.product != null;

  @override
  void initState() {
    super.initState();
    if (widget.product != null) {
      final p = widget.product!;
      _nameController.text = p.name;
      _category = p.category;
      _originId = p.originId;
      _imageBase64 = p.imageUrl;
      _variants.addAll(p.variants.map((v) => _VariantRow(
            id: v.id,
            size: v.size,
            price: v.price,
            stock: v.stock,
            barcode: v.barcode,
            sku: v.sku,
          )));
    }
    if (_variants.isEmpty) {
      _variants.add(_VariantRow(size: 'M', price: 0, stock: 0, barcode: '', sku: ''));
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }

  void _generateSKU(int index) {
    final name = _nameController.text.length >= 3
        ? _nameController.text.substring(0, 3).toUpperCase()
        : _nameController.text.toUpperCase();
    final cat = (_category ?? 'GEN').length >= 3
        ? (_category ?? 'GEN').substring(0, 3).toUpperCase()
        : (_category ?? 'GEN').toUpperCase();
    final size = _variants[index].size.toUpperCase();
    final suffix = Random().nextInt(900).toString().padLeft(3, '0');
    setState(() {
      _variants[index].sku = '$name-$cat-$size-$suffix';
    });
  }

  void _generateBarcode(int index) {
    final barcode = (Random().nextInt(900000000000) + 100000000000).toString();
    setState(() {
      _variants[index].barcode = barcode;
    });
  }

  Future<void> _pickImage() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.gallery, maxWidth: 800);
    if (file == null) return;

    final bytes = await file.readAsBytes();
    if (bytes.length > 2 * 1024 * 1024) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('La imagen no debe superar 2 MB')),
        );
      }
      return;
    }
    setState(() {
      _imageBase64 = 'data:image/jpeg;base64,${base64Encode(bytes)}';
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _submitting = true);
    try {
      final payload = {
        'name': _nameController.text,
        'userId': widget.userId,
        'originId': _originId,
        'category': _category,
        'imageUrl': _imageBase64,
        'variants': _variants
            .map((v) => {
                  if (v.id != null) 'id': v.id,
                  'size': v.size,
                  'price': v.price,
                  'stock': v.stock,
                  'barcode': v.barcode,
                  'sku': v.sku,
                })
            .toList(),
      };

      if (_isEditing) {
        await widget.service.updateProduct(widget.product!.id, payload);
      } else {
        await widget.service.createProduct(payload);
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(_isEditing ? 'Producto actualizado' : 'Producto creado')),
        );
        widget.onSaved();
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
    return Scaffold(
      appBar: AppBar(
        title: Text(_isEditing ? 'Editar Producto' : 'Nuevo Producto'),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            GestureDetector(
              onTap: _pickImage,
              child: Container(
                height: 180,
                decoration: BoxDecoration(
                  color: AppColors.cardBg,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.textSecondary.withValues(alpha: 0.3)),
                ),
                child: _imageBase64 != null
                    ? Stack(
                        fit: StackFit.expand,
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(15),
                            child: Image.memory(
                              base64Decode(_imageBase64!.split(',').last),
                              fit: BoxFit.cover,
                            ),
                          ),
                          Positioned(
                            top: 8,
                            right: 8,
                            child: CircleAvatar(
                              radius: 16,
                              backgroundColor: Colors.white,
                              child: IconButton(
                                icon: const Icon(Icons.close, size: 16),
                                padding: EdgeInsets.zero,
                                onPressed: () => setState(() => _imageBase64 = null),
                              ),
                            ),
                          ),
                        ],
                      )
                    : Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.cloud_upload_outlined, size: 40, color: AppColors.textSecondary),
                          const SizedBox(height: 8),
                          Text('Toca para subir imagen', style: TextStyle(color: Colors.grey[500], fontSize: 13)),
                          Text('JPG · PNG · Máx. 2 MB', style: TextStyle(color: Colors.grey[400], fontSize: 11)),
                        ],
                      ),
              ),
            ),
            const SizedBox(height: 20),
            TextFormField(
              controller: _nameController,
              decoration: const InputDecoration(labelText: 'Nombre del Producto'),
              validator: (v) => v == null || v.isEmpty ? 'El nombre es obligatorio' : null,
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              initialValue: _category,
              decoration: const InputDecoration(labelText: 'Categoría'),
              items: _categories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
              onChanged: (val) => _category = val,
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<int>(
              initialValue: _originId,
              decoration: const InputDecoration(labelText: 'Procedencia'),
              items: widget.origins
                  .map((o) => DropdownMenuItem(value: o['id'] as int, child: Text(o['name'] as String)))
                  .toList(),
              onChanged: (val) => _originId = val,
            ),
            const SizedBox(height: 24),
            Row(
              children: [
                const Icon(Icons.grid_view, size: 18, color: AppColors.primary),
                const SizedBox(width: 8),
                const Text('Variantes y Tallas', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                const Spacer(),
                TextButton.icon(
                  onPressed: () {
                    setState(() => _variants.add(_VariantRow(size: '', price: 0, stock: 0, barcode: '', sku: '')));
                  },
                  icon: const Icon(Icons.add, size: 18),
                  label: const Text('Añadir'),
                ),
              ],
            ),
            const Divider(),
            ...List.generate(_variants.length, (i) {
              final v = _variants[i];
              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: TextFormField(
                              initialValue: v.size,
                              decoration: const InputDecoration(labelText: 'Talla', isDense: true),
                              onChanged: (val) => v.size = val,
                              validator: (val) => val == null || val.isEmpty ? ' ' : null,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              initialValue: v.price > 0 ? v.price.toStringAsFixed(2) : '',
                              decoration: const InputDecoration(labelText: 'Precio S/', isDense: true),
                              keyboardType: const TextInputType.numberWithOptions(decimal: true),
                              onChanged: (val) => v.price = double.tryParse(val) ?? 0,
                              validator: (val) => val == null || val.isEmpty ? ' ' : null,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              initialValue: v.stock > 0 ? v.stock.toString() : '',
                              decoration: const InputDecoration(labelText: 'Stock', isDense: true),
                              keyboardType: TextInputType.number,
                              onChanged: (val) => v.stock = int.tryParse(val) ?? 0,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: TextFormField(
                              initialValue: v.barcode,
                              decoration: InputDecoration(
                                labelText: 'Cód. Barras',
                                isDense: true,
                                suffixIcon: IconButton(
                                  icon: const Icon(Icons.qr_code, size: 18),
                                  onPressed: () => _generateBarcode(i),
                                ),
                              ),
                              onChanged: (val) => v.barcode = val,
                              validator: (val) => val == null || val.isEmpty ? 'Requerido' : null,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              initialValue: v.sku,
                              decoration: InputDecoration(
                                labelText: 'SKU',
                                isDense: true,
                                suffixIcon: IconButton(
                                  icon: const Icon(Icons.bolt, size: 18),
                                  onPressed: () => _generateSKU(i),
                                ),
                              ),
                              onChanged: (val) => v.sku = val,
                            ),
                          ),
                          if (_variants.length > 1)
                            IconButton(
                              icon: const Icon(Icons.remove_circle, color: AppColors.error, size: 20),
                              onPressed: () => setState(() => _variants.removeAt(i)),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
            const SizedBox(height: 24),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Cancelar'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    onPressed: _submitting ? null : _submit,
                    child: _submitting
                        ? const SizedBox(
                            width: 20, height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : Text(_isEditing ? 'Guardar Cambios' : 'Crear Producto'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }
}

class _VariantRow {
  int? id;
  String size;
  double price;
  int stock;
  String barcode;
  String sku;

  _VariantRow({
    this.id,
    required this.size,
    required this.price,
    required this.stock,
    required this.barcode,
    required this.sku,
  });
}
