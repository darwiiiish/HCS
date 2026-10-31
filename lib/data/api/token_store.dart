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

  // A push can wake the app on a locked iPhone and the session refresh
  // there. The Keychain's default only opens while unlocked, so the new
  // token was never saved and the next launch sent the old, spent one,
  // which HCS ends every session for. After the first unlock since a
  // restart it stays open; this device only, as a backup must not carry
  // the session to another phone.
  static const _storage = FlutterSecureStorage(
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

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
