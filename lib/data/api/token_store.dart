import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Where a remembered session's refresh token is kept between launches.
abstract interface class TokenStore {
  Future<String?> read();

  /// Keeps [token], or forgets the stored one when it is null.
  Future<void> write(String? token);
}

/// The platform keystore: Keychain on iOS, an encrypted store on Android.
class SecureTokenStore implements TokenStore {
  const SecureTokenStore();

  static const _key = 'hcs.refreshToken';
  static const _storage = FlutterSecureStorage();

  @override
  Future<String?> read() async {
    try {
      return await _storage.read(key: _key);
    } on Exception {
      // A keystore that cannot be read (wiped, or restored onto another
      // device) is the same as no remembered session.
      return null;
    }
  }

  @override
  Future<void> write(String? token) async {
    if (token == null) {
      await _storage.delete(key: _key);
    } else {
      await _storage.write(key: _key, value: token);
    }
  }
}
