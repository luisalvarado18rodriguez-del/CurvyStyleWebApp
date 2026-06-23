import 'product_variant.dart';

class Product {
  final int id;
  final String name;
  final String? description;
  final int? originId;
  final String? originName;
  final String? category;
  final String? imageUrl;
  final int totalStock;
  final List<ProductVariant> variants;

  Product({
    required this.id,
    required this.name,
    this.description,
    this.originId,
    this.originName,
    this.category,
    this.imageUrl,
    required this.totalStock,
    required this.variants,
  });

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      id: json['id'] as int,
      name: json['name'] as String,
      description: json['description'] as String?,
      originId: json['originId'] as int?,
      originName: json['originName'] as String?,
      category: json['category'] as String?,
      imageUrl: json['imageUrl'] as String?,
      totalStock: (json['totalStock'] as num?)?.toInt() ?? 0,
      variants: (json['variants'] as List<dynamic>?)
              ?.map((v) => ProductVariant.fromJson(v as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}
