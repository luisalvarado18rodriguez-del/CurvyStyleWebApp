import '../core/api/api_client.dart';
import '../models/payment_method.dart';

class SalesService {
  final ApiClient api;

  SalesService({required this.api});

  Future<List<PaymentMethod>> getPaymentMethods() async {
    final data = await api.get('/sales/payment-methods');
    return (data as List<dynamic>)
        .map((item) => PaymentMethod.fromJson(item as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> processSale(Map<String, dynamic> saleData) async {
    final result = await api.post('/sales', body: saleData);
    return result as Map<String, dynamic>;
  }
}
