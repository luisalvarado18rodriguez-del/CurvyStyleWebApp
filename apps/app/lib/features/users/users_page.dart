import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/user.dart';
import '../../services/user_service.dart';

class UsersPage extends StatefulWidget {
  const UsersPage({super.key});

  @override
  State<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends State<UsersPage> {
  List<User> _users = [];
  bool _loading = true;
  String _searchText = '';
  late UserService _service;

  @override
  void initState() {
    super.initState();
    _service = UserService(api: context.read<ApiClient>());
    _fetchUsers();
  }

  Future<void> _fetchUsers() async {
    setState(() => _loading = true);
    try {
      _users = await _service.getUsers();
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

  List<User> get _filteredUsers {
    if (_searchText.isEmpty) return _users;
    final term = _searchText.toLowerCase();
    return _users.where((u) {
      return u.fullName.toLowerCase().contains(term) ||
          u.email.toLowerCase().contains(term);
    }).toList();
  }

  Future<void> _deleteUser(int id) async {
    try {
      await _service.deleteUser(id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Empleado desactivado')),
        );
      }
      _fetchUsers();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    }
  }

  Future<void> _reactivateUser(int id) async {
    try {
      await _service.updateUser(id, {'enable': true});
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Usuario reactivado')),
        );
      }
      _fetchUsers();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    }
  }

  void _openUserForm({User? user}) {
    showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Cerrar formulario',
      barrierColor: Colors.black54,
      transitionDuration: const Duration(milliseconds: 250),
      pageBuilder: (ctx, anim, secondAnim) {
        return Align(
          alignment: Alignment.centerRight,
          child: _UserFormDrawer(
            service: _service,
            user: user,
            onSaved: () {
              Navigator.of(ctx).pop();
              _fetchUsers();
            },
          ),
        );
      },
      transitionBuilder: (ctx, anim, secondAnim, child) {
        return SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(1, 0),
            end: Offset.zero,
          ).animate(CurvedAnimation(parent: anim, curve: Curves.easeOutCubic)),
          child: child,
        );
      },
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
                    hintText: 'Buscar por nombre o correo...',
                    prefixIcon: Icon(Icons.search, color: AppColors.textSecondary),
                  ),
                  onChanged: (val) => setState(() => _searchText = val),
                ),
              ),
              const SizedBox(width: 12),
              FloatingActionButton(
                heroTag: 'add_user',
                onPressed: () => _openUserForm(),
                child: const Icon(Icons.person_add),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _filteredUsers.isEmpty
                  ? const Center(child: Text('Sin usuarios'))
                  : RefreshIndicator(
                      onRefresh: _fetchUsers,
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        itemCount: _filteredUsers.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, index) {
                          final user = _filteredUsers[index];
                          return ListTile(
                            leading: CircleAvatar(
                              backgroundColor: user.isAdmin ? AppColors.primary : AppColors.textSecondary,
                              child: const Icon(Icons.person, color: Colors.white),
                            ),
                            title: Text(user.fullName, style: const TextStyle(fontWeight: FontWeight.w600)),
                            subtitle: Text(user.email, style: TextStyle(fontSize: 12, color: Colors.grey[500])),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: (user.isAdmin ? AppColors.warning : Colors.blue).withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    user.isAdmin ? 'ADMIN' : 'VENDEDOR',
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700,
                                      color: user.isAdmin ? AppColors.warning : Colors.blue,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: (user.enable ? AppColors.success : AppColors.error).withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    user.enable ? 'ACTIVO' : 'INACTIVO',
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700,
                                      color: user.enable ? AppColors.success : AppColors.error,
                                    ),
                                  ),
                                ),
                                PopupMenuButton<String>(
                                  onSelected: (action) {
                                    switch (action) {
                                      case 'edit':
                                        _openUserForm(user: user);
                                      case 'deactivate':
                                        _confirmDeactivate(user);
                                      case 'reactivate':
                                        _reactivateUser(user.id);
                                    }
                                  },
                                  itemBuilder: (ctx) => [
                                    const PopupMenuItem(value: 'edit', child: Text('Editar')),
                                    if (user.enable)
                                      const PopupMenuItem(
                                        value: 'deactivate',
                                        child: Text('Desactivar', style: TextStyle(color: AppColors.error)),
                                      )
                                    else
                                      const PopupMenuItem(
                                        value: 'reactivate',
                                        child: Text('Reactivar', style: TextStyle(color: AppColors.success)),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
        ),
      ],
    );
  }

  void _confirmDeactivate(User user) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('¿Desactivar empleado?'),
        content: const Text('El usuario no podrá acceder al sistema.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('No'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              _deleteUser(user.id);
            },
            style: FilledButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Sí, desactivar'),
          ),
        ],
      ),
    );
  }
}

class _UserFormDrawer extends StatefulWidget {
  final UserService service;
  final User? user;
  final VoidCallback onSaved;

  const _UserFormDrawer({
    required this.service,
    this.user,
    required this.onSaved,
  });

  @override
  State<_UserFormDrawer> createState() => _UserFormDrawerState();
}

class _UserFormDrawerState extends State<_UserFormDrawer> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  String _role = 'seller';
  bool _enable = true;
  bool _submitting = false;
  bool _showPassword = false;
  bool _saved = false;
  bool _copied = false;
  String? _errorMessage;

  bool get _isEditing => widget.user != null;

  @override
  void initState() {
    super.initState();
    if (widget.user != null) {
      _nameController.text = widget.user!.fullName;
      _emailController.text = widget.user!.email;
      _role = widget.user!.role;
      _enable = widget.user!.enable;
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _generatePassword() async {
    try {
      final pwd = await widget.service.generatePassword();
      _passwordController.text = pwd;
      if (mounted) setState(() => _showPassword = true);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Row(
              children: [
                Icon(Icons.error_outline, color: Colors.white, size: 20),
                SizedBox(width: 8),
                Text('Error al generar contraseña'),
              ],
            ),
            backgroundColor: AppColors.error,
          ),
        );
      }
    }
  }

  Future<void> _submit() async {
    setState(() => _errorMessage = null);
    if (!_formKey.currentState!.validate()) return;

    setState(() => _submitting = true);
    try {
      final data = {
        'fullName': _nameController.text,
        'email': _emailController.text,
        'role': _role,
        'enable': _enable,
        if (!_isEditing) 'password': _passwordController.text,
      };

      if (_isEditing) {
        await widget.service.updateUser(widget.user!.id, data);
      } else {
        await widget.service.createUser(data);
      }

      if (mounted) {
        if (_isEditing) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: const Row(
                children: [
                  Icon(Icons.check_circle_outline, color: Colors.white, size: 20),
                  SizedBox(width: 8),
                  Text('Usuario actualizado'),
                ],
              ),
              backgroundColor: AppColors.success,
            ),
          );
          widget.onSaved();
        } else {
          setState(() {
            _saved = true;
            _showPassword = true;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _errorMessage = e.toString());
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final drawerWidth = screenWidth < 500
        ? screenWidth * 0.9
        : (screenWidth < 1200 ? 480.0 : 540.0);

    return Material(
      elevation: 16,
      shadowColor: Colors.black26,
      borderRadius: const BorderRadius.only(
        topLeft: Radius.circular(20),
        bottomLeft: Radius.circular(20),
      ),
      clipBehavior: Clip.antiAlias,
      child: Container(
        width: drawerWidth,
        height: double.infinity,
        color: Colors.white,
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              // --- Header ---
              Container(
                padding: const EdgeInsets.fromLTRB(28, 24, 16, 24),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.04),
                  border: Border(bottom: BorderSide(color: AppColors.primary.withValues(alpha: 0.1))),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        _isEditing ? Icons.edit_outlined : Icons.person_add_outlined,
                        color: AppColors.primary,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _isEditing ? 'Editar Empleado' : 'Nuevo Empleado',
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _isEditing
                                ? 'Modifica los datos del empleado'
                                : 'Completa los datos para registrar',
                            style: TextStyle(fontSize: 13, color: Colors.grey[500]),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      tooltip: 'Cerrar',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ],
                ),
              ),

              // --- Body ---
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (_errorMessage != null) ...[
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppColors.error.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppColors.error.withValues(alpha: 0.2)),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.error_outline, color: AppColors.error, size: 20),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  _errorMessage!,
                                  style: const TextStyle(fontSize: 13, color: AppColors.error),
                                ),
                              ),
                              InkWell(
                                onTap: () => setState(() => _errorMessage = null),
                                child: const Icon(Icons.close, size: 18, color: AppColors.error),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],

                      _SectionLabel(label: 'INFORMACIÓN PERSONAL'),
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _nameController,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Nombre Completo',
                          prefixIcon: Icon(Icons.person_outline),
                        ),
                        validator: (v) => v == null || v.trim().isEmpty ? 'Ingresa el nombre' : null,
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _emailController,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Correo Electrónico',
                          prefixIcon: Icon(Icons.email_outlined),
                        ),
                        validator: (v) {
                          if (v == null || v.trim().isEmpty) return 'Ingresa un correo';
                          if (!v.contains('@')) return 'Ingresa un correo válido';
                          return null;
                        },
                      ),

                      const SizedBox(height: 28),
                      _SectionLabel(label: 'ROL Y ACCESO'),
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        initialValue: _role,
                        decoration: const InputDecoration(
                          labelText: 'Rol',
                          prefixIcon: Icon(Icons.badge_outlined),
                        ),
                        items: const [
                          DropdownMenuItem(value: 'admin', child: Text('Administrador')),
                          DropdownMenuItem(value: 'seller', child: Text('Vendedor')),
                        ],
                        onChanged: (val) => _role = val ?? 'seller',
                      ),
                      const SizedBox(height: 16),
                      Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: _enable
                                ? AppColors.success.withValues(alpha: 0.3)
                                : AppColors.error.withValues(alpha: 0.3),
                          ),
                          color: _enable
                              ? AppColors.success.withValues(alpha: 0.04)
                              : AppColors.error.withValues(alpha: 0.04),
                        ),
                        child: SwitchListTile(
                          title: const Text('Acceso al Sistema', style: TextStyle(fontWeight: FontWeight.w500)),
                          subtitle: Text(
                            _enable ? 'ACTIVO' : 'INACTIVO',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: _enable ? AppColors.success : AppColors.error,
                            ),
                          ),
                          value: _enable,
                          onChanged: (val) => setState(() => _enable = val),
                          activeThumbColor: AppColors.success,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),

                      if (!_isEditing) ...[
                        const SizedBox(height: 28),
                        _SectionLabel(label: 'SEGURIDAD'),
                        const SizedBox(height: 12),
                        if (_saved) ...[
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: AppColors.success.withValues(alpha: 0.06),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: AppColors.success.withValues(alpha: 0.25)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Row(
                                  children: [
                                    Icon(Icons.check_circle, color: AppColors.success, size: 20),
                                    SizedBox(width: 8),
                                    Text(
                                      'Empleado creado exitosamente',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.success,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  'Copia la contraseña antes de cerrar. No podrás verla después.',
                                  style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                                ),
                                const SizedBox(height: 12),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: Colors.grey.shade300),
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(Icons.key, size: 18, color: AppColors.primary),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: SelectableText(
                                          _passwordController.text,
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w600,
                                            fontFamily: 'monospace',
                                            letterSpacing: 1,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      FilledButton.tonalIcon(
                                        onPressed: () {
                                          Clipboard.setData(ClipboardData(text: _passwordController.text));
                                          setState(() => _copied = true);
                                        },
                                        icon: Icon(
                                          _copied ? Icons.check : Icons.copy,
                                          size: 18,
                                        ),
                                        label: Text(_copied ? 'Copiado' : 'Copiar'),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ] else
                          TextFormField(
                            controller: _passwordController,
                            obscureText: !_showPassword,
                            decoration: InputDecoration(
                              labelText: 'Contraseña Temporal',
                              prefixIcon: const Icon(Icons.lock_outline),
                              suffixIcon: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    icon: Icon(
                                      _showPassword ? Icons.visibility_off : Icons.visibility,
                                      size: 20,
                                    ),
                                    tooltip: _showPassword ? 'Ocultar' : 'Mostrar',
                                    onPressed: () => setState(() => _showPassword = !_showPassword),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.only(right: 4),
                                    child: TextButton(
                                      onPressed: _generatePassword,
                                      child: const Text('Generar', style: TextStyle(fontSize: 13)),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            validator: (v) => v == null || v.isEmpty ? 'Asigna una contraseña' : null,
                          ),
                      ],
                    ],
                  ),
                ),
              ),

              // --- Footer ---
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 20),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.02),
                  border: Border(top: BorderSide(color: AppColors.primary.withValues(alpha: 0.1))),
                ),
                child: _saved
                    ? SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: () {
                            widget.onSaved();
                          },
                          icon: const Icon(Icons.close),
                          label: const Text('Cerrar'),
                        ),
                      )
                    : Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: _submitting ? null : () => Navigator.of(context).pop(),
                              child: const Text('Cancelar'),
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            flex: 2,
                            child: FilledButton.icon(
                              onPressed: _submitting ? null : _submit,
                              icon: _submitting
                                  ? const SizedBox(
                                      width: 18, height: 18,
                                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                    )
                                  : Icon(_isEditing ? Icons.save_outlined : Icons.person_add),
                              label: Text(_isEditing ? 'Guardar Cambios' : 'Crear Empleado'),
                            ),
                          ),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  final String label;
  const _SectionLabel({required this.label});

  @override
  Widget build(BuildContext context) {
    return Text(
      label,
      style: TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        color: Colors.grey[400],
        letterSpacing: 1,
      ),
    );
  }
}
