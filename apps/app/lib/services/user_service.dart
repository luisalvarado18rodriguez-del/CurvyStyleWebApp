import '../core/api/api_client.dart';
import '../models/user.dart';

class UserService {
  final ApiClient api;

  UserService({required this.api});

  Future<List<User>> getUsers() async {
    final data = await api.get('/users');
    return (data as List<dynamic>)
        .map((item) => User.fromJson(item as Map<String, dynamic>))
        .toList();
  }

  Future<void> createUser(Map<String, dynamic> data) async {
    await api.post('/users', body: data);
  }

  Future<void> updateUser(int id, Map<String, dynamic> data) async {
    await api.put('/users/$id', body: data);
  }

  Future<void> deleteUser(int id) async {
    await api.delete('/users/$id');
  }

  Future<String> generatePassword() async {
    final data = await api.get('/auth/generate-password');
    return (data as Map<String, dynamic>)['password'] as String;
  }
}
