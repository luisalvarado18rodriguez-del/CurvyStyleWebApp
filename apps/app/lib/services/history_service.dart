import '../core/api/api_client.dart';
import '../models/movement.dart';

class HistoryService {
  final ApiClient api;

  HistoryService({required this.api});

  Future<List<Movement>> getMovements() async {
    final data = await api.get('/history/movements');
    return (data as List<dynamic>)
        .map((item) => Movement.fromJson(item as Map<String, dynamic>))
        .toList();
  }
}
