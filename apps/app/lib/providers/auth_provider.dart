import 'package:flutter/foundation.dart';
import '../core/api/api_client.dart';
import '../models/user.dart';

class AuthProvider extends ChangeNotifier {
  final ApiClient api;
  User? _user;
  bool _isLoading = true;

  AuthProvider({required this.api});

  User? get user => _user;
  bool get isAuthenticated => _user != null;
  bool get isLoading => _isLoading;
  bool get isAdmin => _user?.isAdmin ?? false;

  Future<void> init() async {
    await api.loadToken();
    if (api.token != null) {
      await _verifyToken();
    }
    _isLoading = false;
    notifyListeners();
  }

  Future<bool> login(String email, String password) async {
    try {
      final data = await api.post('/auth/login', body: {
        'email': email,
        'password': password,
      });
      final userData = data['user'] as Map<String, dynamic>;
      final token = data['token'] as String;

      _user = User.fromJson(userData);
      await api.setToken(token);
      notifyListeners();
      return true;
    } on ApiException catch (e) {
      throw e.message;
    } catch (_) {
      throw 'Error de conexión con el servidor';
    }
  }

  Future<void> logout() async {
    _user = null;
    await api.clearToken();
    notifyListeners();
  }

  Future<void> _verifyToken() async {
    try {
      final data = await api.post('/auth/verify-token');
      final userData = data['user'] as Map<String, dynamic>;
      final token = data['token'] as String;
      _user = User.fromJson(userData);
      await api.setToken(token);
    } catch (_) {
      await api.clearToken();
      _user = null;
    }
  }
}
