class MovementPayment {
  final String method;
  final double amount;

  MovementPayment({required this.method, required this.amount});

  factory MovementPayment.fromJson(Map<String, dynamic> json) {
    return MovementPayment(
      method: json['method'] as String,
      amount: (json['amount'] as num).toDouble(),
    );
  }
}

class Movement {
  final int? id;
  final String? createdAt;
  final String? productName;
  final String? size;
  final String? sku;
  final String type;
  final int quantity;
  final double? price;
  final String? userName;
  final String? notes;
  final List<MovementPayment> payments;

  Movement({
    this.id,
    this.createdAt,
    this.productName,
    this.size,
    this.sku,
    required this.type,
    required this.quantity,
    this.price,
    this.userName,
    this.notes,
    this.payments = const [],
  });

  factory Movement.fromJson(Map<String, dynamic> json) {
    return Movement(
      id: json['id'] as int?,
      createdAt: json['createdAt'] as String?,
      productName: json['productName'] as String?,
      size: json['size'] as String?,
      sku: json['sku'] as String?,
      type: json['type'] as String,
      quantity: (json['quantity'] as num).toInt(),
      price: (json['price'] as num?)?.toDouble(),
      userName: json['userName'] as String?,
      notes: json['notes'] as String?,
      payments: (json['payments'] as List<dynamic>?)
              ?.map((p) => MovementPayment.fromJson(p as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}
