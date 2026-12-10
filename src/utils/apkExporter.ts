import JSZip from 'jszip';

function buildMainActivityJava(entryUrl: string): string {
  return `package com.leonida.campus;

import android.annotation.SuppressLint;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;
import androidx.webkit.WebViewAssetLoader;

public class MainActivity extends AppCompatActivity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUI();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#090514"));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("appassets.androidplatform.net".equals(url.getHost())) {
                    return assetLoader.shouldInterceptRequest(url);
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        webView.loadUrl("${entryUrl}");
    }

    private void hideSystemUI() {
        View decorView = getWindow().getDecorView();
        decorView.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUI();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
`;
}

const ANDROID_MANIFEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="true">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|locale|layoutDirection|fontScale|screenLayout|density|uiMode"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="fullSensor">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

const APP_BUILD_GRADLE = `plugins {
    id 'com.android.application'
}

android {
    namespace 'com.leonida.campus'
    compileSdk 34

    defaultConfig {
        applicationId "com.leonida.campus"
        minSdk 24
        targetSdk 34
        versionCode 1
        versionName "1.0.0"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation 'androidx.webkit:webkit:1.12.1'
}
`;

const ROOT_BUILD_GRADLE = `plugins {
    id 'com.android.application' version '8.5.2' apply false
}
`;

const SETTINGS_GRADLE = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "PoloLicealeScaleaPraiaPacman"
include ':app'
`;

const GRADLE_PROPERTIES = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
`;

const STRINGS_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Polo Liceale Scalea-Praia</string>
</resources>
`;

const STYLES_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowContentOverlay">@null</item>
        <item name="android:windowBackground">#090514</item>
    </style>
</resources>
`;

const GITHUB_WORKFLOW_YML = `name: Build Liceo Leonida APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'
      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'
      - name: Build Debug APK
        run: gradle assembleDebug
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Liceo-Leonida-Pacman-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`;

const README_APK = `POLO LICEALE SCALEA-PRAIA: FUGA DAI PROFESSORI - PROGETTO ANDROID APK
======================================================================

Questo pacchetto contiene il progetto Android nativo (WebView con WebViewAssetLoader)
pronto per compilare il file .APK di "Polo Liceale Scalea-Praia: Fuga dai Professori".

OPZIONE 1 - Android Studio (PC / Mac / Linux):
1. Estrai questa cartella ZIP.
2. Apri Android Studio -> "Open" -> seleziona la cartella estratta.
3. Attendi il sync di Gradle.
4. Menu in alto: Build -> Build Bundle(s) / APK(s) -> Build APK(s).
5. Trovi il file app-debug.apk in app/build/outputs/apk/debug/app-debug.apk.

OPZIONE 2 - GitHub Actions automatico (senza Android Studio):
1. Carica i file su un repository GitHub.
2. Vai su tab "Actions" -> avvia "Build Liceo Leonida APK".
3. Scarica app-debug.apk direttamente dagli Artifacts.

OPZIONE 3 - Installazione immediata su Android (WebAPK):
Apri l'app da Chrome su Android e tocca "Installa App" per installarla nella Home.
`;

export async function exportAndroidApkProjectZip(): Promise<void> {
  const zip = new JSZip();

  // Detect if running a built Vite bundle (/assets/*.js) so we can embed 100% offline assets
  const moduleScript = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]');
  const stylesheetLink = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]');

  let entryUrl = window.location.origin;

  if (moduleScript && moduleScript.src) {
    const jsPath = new URL(moduleScript.src).pathname;
    const jsResp = await fetch(jsPath);
    if (jsResp.ok) {
      const jsText = await jsResp.text();
      const jsFilename = jsPath.split('/').pop() || 'app.js';
      zip.file(`app/src/main/assets/www/assets/${jsFilename}`, jsText);

      let cssTag = '';
      if (stylesheetLink && stylesheetLink.href) {
        const cssPath = new URL(stylesheetLink.href).pathname;
        const cssResp = await fetch(cssPath);
        if (cssResp.ok) {
          const cssText = await cssResp.text();
          const cssFilename = cssPath.split('/').pop() || 'app.css';
          zip.file(`app/src/main/assets/www/assets/${cssFilename}`, cssText);
          cssTag = `<link rel="stylesheet" href="./assets/${cssFilename}" />`;
        }
      }

      const offlineHtml = `<!doctype html>
<html lang="it">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Polo Liceale Scalea-Praia - Fuga dai Professori</title>
    ${cssTag}
    <script type="module" src="./assets/${jsFilename}"></script>
  </head>
  <body class="bg-[#090514] text-white overflow-hidden">
    <div id="root"></div>
  </body>
</html>`;

      zip.file('app/src/main/assets/www/index.html', offlineHtml);
      entryUrl = 'https://appassets.androidplatform.net/assets/www/index.html';
    }
  }

  const [icon512Resp, icon192Resp] = await Promise.all([
    fetch('/pwa-512x512.png'),
    fetch('/pwa-192x192.png'),
  ]);

  const icon512Buf = icon512Resp.ok ? await icon512Resp.arrayBuffer() : null;
  const icon192Buf = icon192Resp.ok ? await icon192Resp.arrayBuffer() : null;

  zip.file('app/src/main/java/com/leonida/campus/MainActivity.java', buildMainActivityJava(entryUrl));
  zip.file('app/src/main/AndroidManifest.xml', ANDROID_MANIFEST_XML);
  zip.file('app/src/main/res/values/strings.xml', STRINGS_XML);
  zip.file('app/src/main/res/values/styles.xml', STYLES_XML);
  zip.file('app/build.gradle', APP_BUILD_GRADLE);
  zip.file('app/proguard-rules.pro', '# Keep WebView JS interfaces\n');
  zip.file('build.gradle', ROOT_BUILD_GRADLE);
  zip.file('settings.gradle', SETTINGS_GRADLE);
  zip.file('gradle.properties', GRADLE_PROPERTIES);
  zip.file('.github/workflows/build-apk.yml', GITHUB_WORKFLOW_YML);
  zip.file('README_APK.txt', README_APK);

  if (icon512Buf) {
    zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', icon512Buf);
  }
  if (icon192Buf) {
    zip.file('app/src/main/res/mipmap-hdpi/ic_launcher.png', icon192Buf);
    zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher.png', icon192Buf);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'PoloLicealeScaleaPraia_Pacman_APK_Project.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
