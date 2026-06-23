class User {
  final int id;
  final String fullName;
  final String email;
  final String role;
  final bool enable;
  final String? createdAt;

  User({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    required this.enable,
    this.createdAt,
  });

  bool get isAdmin => role == 'admin';

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'] as int,
      fullName: (json['fullName'] ?? json['full_name'] ?? '') as String,
      email: json['email'] as String,
      role: json['role'] as String,
      enable: json['enable'] as bool? ?? true,
      createdAt: json['createdAt'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'fullName': fullName,
      'email': email,
      'role': role,
      'enable': enable,
      'createdAt': createdAt,
    };
  }
}
