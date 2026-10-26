import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// HCS's notifications about a member's horse come through Firebase Cloud
// Messaging, set up from google-services.json (see lib/firebase_options.dart).
// Without the file the app still builds and runs, without those notifications.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

// The upload key a Play Store release is signed with: android/key.properties
// (never committed; see key.properties.example and tool/create_upload_key.ps1).
val keyProperties = Properties()
val keyPropertiesFile = rootProject.file("key.properties")
val hasReleaseKey = keyPropertiesFile.exists()
if (hasReleaseKey) keyPropertiesFile.inputStream().use { keyProperties.load(it) }

android {
    namespace = "com.hcs.hcs_app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        // flutter_local_notifications needs the newer Java APIs on older
        // phones too.
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // The app's identity on Google Play and in Firebase
        // (google-services.json): it can never change once published.
        applicationId = "com.hcs.hcs_app"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (hasReleaseKey) {
            create("release") {
                keyAlias = keyProperties.getProperty("keyAlias")
                keyPassword = keyProperties.getProperty("keyPassword")
                storeFile = file(keyProperties.getProperty("storeFile"))
                storePassword = keyProperties.getProperty("storePassword")
            }
        }
    }

    buildTypes {
        release {
            // Native debug symbols go into the bundle, so Google Play can read
            // a crash in native code (the engine, the WebView plugin) instead
            // of warning that none were uploaded.
            ndk {
                debugSymbolLevel = "SYMBOL_TABLE"
            }
            signingConfig = if (hasReleaseKey) {
                signingConfigs.getByName("release")
            } else {
                // Still builds an APK, so `flutter run --release` works; the
                // bundle Google Play takes is refused below instead.
                signingConfigs.getByName("debug")
            }
        }
    }
}

// A bundle signed with the debug key is refused by Google Play only after it
// has been uploaded; fail the build that would make one instead.
if (!hasReleaseKey) {
    gradle.taskGraph.whenReady {
        if (allTasks.any { it.path == ":app:bundleRelease" }) {
            throw GradleException(
                "android/key.properties is missing, so this bundle would be signed with " +
                    "the debug key and Google Play would refuse it. " +
                    "Run tool/create_upload_key.ps1 first."
            )
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
