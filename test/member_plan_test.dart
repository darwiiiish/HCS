import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/models/member.dart';

void main() {
  Map<String, dynamic> json([Map<String, dynamic> extra = const {}]) => {
    'id': 'm',
    'email': 'sara@example.com',
    'role': 'member',
    ...extra,
  };

  test('reads the plan the API names', () {
    expect(
      Member.fromJson(json({'plan': 'diagnosing'})).plan,
      MembershipPlan.diagnosing,
    );
    expect(
      Member.fromJson(json({'plan': 'caring'})).plan,
      MembershipPlan.caring,
    );
  });

  test(
    'falls back to the Caring Plan with no plan, or one it does not know',
    () {
      expect(Member.fromJson(json()).plan, MembershipPlan.caring);
      expect(
        Member.fromJson(json({'plan': 'premium'})).plan,
        MembershipPlan.caring,
      );
    },
  );

  test('keeps the plan when the member picks another language', () {
    final member = Member.fromJson(json({'plan': 'diagnosing'}));

    expect(
      member.withLanguage(member.language).plan,
      MembershipPlan.diagnosing,
    );
  });
}
