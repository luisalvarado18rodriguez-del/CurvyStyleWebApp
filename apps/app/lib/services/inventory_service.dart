import '../core/api/api_client.dart';
import '../models/product.dart';

class InventoryService {
  final ApiClient api;

  InventoryService({required this.api});

  Future<List<Product>> getInventory() async {
    final data = await api.get('/inventory');
    return (data as List<dynamic>)
        .map((item) => Product.fromJson(item as Map<String, dynamic>))
        .toList();
  }

  Future<List<Map<String, dynamic>>> getOrigins() async {
    final data = await api.get('/inventory/origins');
    return (data as List<dynamic>)
        .map((item) => item as Map<String, dynamic>)
        .toList();
  }

  Future<void> createProduct(Map<String, dynamic> data) async {
    await api.post('/inventory', body: data);
  }

  Future<void> updateProduct(int id, Map<String, dynamic> data) async {
    await api.put('/inventory/$id', body: data);
  }

  Future<void> deleteProduct(int id) async {
    await api.delete('/inventory/$id');
  }

  Future<void> adjustStock({
    required int variantId,
    required int quantityChange,
    required String reason,
  }) async {
    await api.post('/inventory/adjust-stock', body: {
      'variantId': variantId,
      'quantityChange': quantityChange,
      'reason': reason,
    });
  }
}
