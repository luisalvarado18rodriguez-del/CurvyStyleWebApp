class ProductVariant {
  final int? id;
  final int? productId;
  final String sku;
  final String barcode;
  final String size;
  final String? color;
  final double price;
  final int stock;

  ProductVariant({
    this.id,
    this.productId,
    required this.sku,
    required this.barcode,
    required this.size,
    this.color,
    required this.price,
    required this.stock,
  });

  factory ProductVariant.fromJson(Map<String, dynamic> json) {
    return ProductVariant(
      id: json['id'] as int?,
      productId: json['product_id'] as int?,
      sku: (json['sku'] ?? '') as String,
      barcode: (json['barcode'] ?? '') as String,
      size: (json['size'] ?? '') as String,
      color: json['color'] as String?,
      price: (json['price'] as num).toDouble(),
      stock: (json['stock'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (id != null) 'id': id,
      'sku': sku,
      'barcode': barcode,
      'size': size,
      if (color != null) 'color': color,
      'price': price,
      'stock': stock,
    };
  }
}
