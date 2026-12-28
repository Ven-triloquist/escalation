plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// One version for the whole game: read from the Windows project, so the APK, the installer and the
// GitHub release always share it. 0.2.0 -> versionCode 200, 1.4.12 -> 10412.
val appVersion: String = Regex("<Version>([^<]+)</Version>")
    .find(rootProject.file("../src/Escalation/Escalation.csproj").readText())!!.groupValues[1].trim()
val versionParts = appVersion.split(".").map { it.toInt() }

// The game itself is the shared web/ folder at the repo root, copied into the APK's assets as web/.
val copyWeb = tasks.register<Copy>("copyWeb") {
    from(rootProject.file("../web"))
    into(layout.buildDirectory.dir("webassets/web"))
}

android {
    namespace = "dev.escalation"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.escalation"
        minSdk = 33
        targetSdk = 35
        versionCode = versionParts[0] * 10000 + versionParts[1] * 100 + versionParts[2]
        versionName = appVersion
    }

    sourceSets {
        getByName("main") {
            assets.srcDir(layout.buildDirectory.dir("webassets").get().asFile)
        }
    }

    // CI signs with a fixed key from GitHub secrets, so every new APK installs over the old one.
    // Without the env vars (a local build) the normal debug key is used.
    val keystorePath = System.getenv("ESCALATION_KEYSTORE")
    if (keystorePath != null) {
        signingConfigs {
            create("release") {
                storeFile = file(keystorePath)
                storeType = "pkcs12"
                storePassword = System.getenv("ESCALATION_KEYSTORE_PASSWORD")
                keyAlias = "escalation"
                keyPassword = System.getenv("ESCALATION_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
        getByName("debug") {
            signingConfigs.findByName("release")?.let { signingConfig = it }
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

tasks.named("preBuild") { dependsOn(copyWeb) }

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
