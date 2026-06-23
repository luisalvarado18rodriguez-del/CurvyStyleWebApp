import 'package:flutter_test/flutter_test.dart';

import 'package:curvystyle/main.dart';

void main() {
  testWidgets('App renders smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const CurvyStyleApp());
    await tester.pump();
    expect(find.text('CurvyStyle'), findsAny);
  });
}
