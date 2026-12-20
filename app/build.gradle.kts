plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "ir.farsiaval.game"
    compileSdk = 34

    defaultConfig {
        applicationId = "ir.saeidhemati.farsiaval1405"
        minSdk = 24
        targetSdk = 34
        versionCode = 12
        versionName = "12.0.0"
    }

    signingConfigs {
        create("release") {
            storeFile = file("myket-release.jks")
            storePassword = System.getenv("KEYSTORE_PASSWORD") ?: "FarsiAval@1405!"
            keyAlias = System.getenv("KEY_ALIAS") ?: "farsiaval"
            keyPassword = System.getenv("KEY_PASSWORD") ?: "FarsiAval@1405!"
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.appcompat:appcompat:1.6.1")
    implementation("androidx.webkit:webkit:1.10.0")
}
