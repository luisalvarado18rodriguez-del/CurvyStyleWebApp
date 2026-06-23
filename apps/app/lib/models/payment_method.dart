class PaymentMethod {
  final int id;
  final String name;
  final bool requiresReference;

  PaymentMethod({
    required this.id,
    required this.name,
    this.requiresReference = false,
  });

  factory PaymentMethod.fromJson(Map<String, dynamic> json) {
    return PaymentMethod(
      id: json['id'] as int,
      name: json['name'] as String,
      requiresReference: json['requiresReference'] as bool? ?? false,
    );
  }
}
