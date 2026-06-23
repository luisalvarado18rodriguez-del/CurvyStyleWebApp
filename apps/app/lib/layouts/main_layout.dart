import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../core/theme/app_theme.dart';
import '../providers/auth_provider.dart';
import '../features/users/widgets/profile_drawer.dart';

const _sidebarWidth = 260.0;
const _sidebarBreakpoint = 800.0;

class MainLayout extends StatelessWidget {
  final Widget child;

  const MainLayout({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final location = GoRouterState.of(context).matchedLocation;
    final menuItems = _buildMenuItems(auth.isAdmin);
    final currentItem = menuItems.firstWhere(
      (item) => item.route == location,
      orElse: () => menuItems.first,
    );

    final isWide = MediaQuery.sizeOf(context).width >= _sidebarBreakpoint;

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: !isWide,
        title: Text(currentItem.title),
        actions: [
          IconButton(
            icon: Badge(
              smallSize: 8,
              backgroundColor: AppColors.primary,
              child: const Icon(Icons.notifications_outlined),
            ),
            onPressed: () {},
          ),
          const SizedBox(width: 8),
          _UserChip(
            userName: auth.user?.fullName ?? 'Usuario',
            role: auth.user?.role ?? 'seller',
          ),
          IconButton(
            icon: const Icon(Icons.logout, color: AppColors.error),
            tooltip: 'Cerrar Sesión',
            onPressed: () => _confirmLogout(context, auth),
          ),
          const SizedBox(width: 8),
        ],
      ),
      drawer: isWide
          ? null
          : _SidebarContent(
              menuItems: menuItems,
              currentRoute: location,
              onItemTap: (route) {
                Navigator.of(context).pop();
                context.go(route);
              },
            ),
      body: Row(
        children: [
          if (isWide)
            _SidebarContent(
              menuItems: menuItems,
              currentRoute: location,
              onItemTap: (route) => context.go(route),
            ),
          Expanded(child: child),
        ],
      ),
    );
  }

  List<_MenuItem> _buildMenuItems(bool isAdmin) {
    return [
      _MenuItem(
        route: '/',
        title: 'Dashboard',
        icon: Icons.dashboard_outlined,
        selectedIcon: Icons.dashboard,
      ),
      _MenuItem(
        route: '/pos',
        title: 'Nueva Venta',
        icon: Icons.shopping_bag_outlined,
        selectedIcon: Icons.shopping_bag,
      ),
      _MenuItem(
        route: '/inventory',
        title: 'Inventario',
        icon: Icons.inventory_2_outlined,
        selectedIcon: Icons.inventory_2,
      ),
      _MenuItem(
        route: '/history',
        title: 'Historial',
        icon: Icons.history,
        selectedIcon: Icons.history,
      ),
      _MenuItem(
        route: '/cash',
        title: 'Arqueo de Caja',
        icon: Icons.account_balance_wallet_outlined,
        selectedIcon: Icons.account_balance_wallet,
      ),
      if (isAdmin)
        _MenuItem(
          route: '/users',
          title: 'Usuarios',
          icon: Icons.people_outline,
          selectedIcon: Icons.people,
        ),
    ];
  }

  void _confirmLogout(BuildContext context, AuthProvider auth) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cerrar Sesión'),
        content: const Text('¿Estás seguro que deseas cerrar sesión?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              auth.logout();
              context.go('/login');
            },
            style: FilledButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Cerrar Sesión'),
          ),
        ],
      ),
    );
  }
}

class _SidebarContent extends StatelessWidget {
  final List<_MenuItem> menuItems;
  final String currentRoute;
  final void Function(String route) onItemTap;

  const _SidebarContent({
    required this.menuItems,
    required this.currentRoute,
    required this.onItemTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      child: SizedBox(
        width: _sidebarWidth,
        child: Column(
          children: [
            SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Column(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        borderRadius: BorderRadius.circular(12),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.primary.withValues(alpha: 0.3),
                            blurRadius: 12,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: const Icon(Icons.shopping_bag, color: Colors.white, size: 24),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'CURVYSTYLE',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primary,
                        letterSpacing: 2,
                      ),
                    ),
                    Text(
                      'Luxury Retail POS',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w500,
                        color: AppColors.primary.withValues(alpha: 0.5),
                        letterSpacing: 1,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Divider(height: 1),
            const SizedBox(height: 8),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                children: menuItems.map((item) {
                  final isSelected = item.route == currentRoute;
                  return ListTile(
                    leading: Icon(
                      isSelected ? item.selectedIcon : item.icon,
                      color: isSelected ? AppColors.primary : Colors.grey[600],
                    ),
                    title: Text(
                      item.title,
                      style: TextStyle(
                        fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                        color: isSelected ? AppColors.primary : Colors.grey[700],
                      ),
                    ),
                    selected: isSelected,
                    onTap: () => onItemTap(item.route),
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _UserChip extends StatelessWidget {
  final String userName;
  final String role;

  const _UserChip({required this.userName, required this.role});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: () => showProfileDrawer(context),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: AppColors.primary.withValues(alpha: 0.06),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.08)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  userName,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: AppColors.primary,
                  ),
                ),
                Text(
                  role == 'admin' ? 'ADMINISTRADOR' : 'VENDEDOR',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w500,
                    color: AppColors.primary.withValues(alpha: 0.6),
                  ),
                ),
              ],
            ),
            const SizedBox(width: 8),
            CircleAvatar(
              radius: 16,
              backgroundColor: AppColors.primary,
              child: const Icon(Icons.person, size: 18, color: Colors.white),
            ),
          ],
        ),
      ),
    );
  }
}

class _MenuItem {
  final String route;
  final String title;
  final IconData icon;
  final IconData selectedIcon;

  _MenuItem({
    required this.route,
    required this.title,
    required this.icon,
    required this.selectedIcon,
  });
}
