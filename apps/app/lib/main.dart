import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/api/api_client.dart';
import 'core/theme/app_theme.dart';
import 'core/router/app_router.dart';
import 'providers/auth_provider.dart';

void main() {
  runApp(const CurvyStyleApp());
}

class CurvyStyleApp extends StatefulWidget {
  const CurvyStyleApp({super.key});

  @override
  State<CurvyStyleApp> createState() => _CurvyStyleAppState();
}

class _CurvyStyleAppState extends State<CurvyStyleApp> {
  late final ApiClient _apiClient;
  late final AuthProvider _authProvider;

  @override
  void initState() {
    super.initState();
    _apiClient = ApiClient(baseUrl: 'http://localhost:3000');
    _authProvider = AuthProvider(api: _apiClient);
    _authProvider.init();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: _apiClient),
        ChangeNotifierProvider<AuthProvider>.value(value: _authProvider),
      ],
      child: Consumer<AuthProvider>(
        builder: (context, auth, _) {
          if (auth.isLoading) {
            return MaterialApp(
              debugShowCheckedModeBanner: false,
              theme: AppTheme.light,
              home: const Scaffold(
                body: Center(
                  child: CircularProgressIndicator(),
                ),
              ),
            );
          }

          final router = createRouter(auth);

          return MaterialApp.router(
            title: 'CurvyStyle',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.light,
            routerConfig: router,
          );
        },
      ),
    );
  }
}
