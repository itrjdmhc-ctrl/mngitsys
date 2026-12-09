# Android TV app

This Android app opens the hosted IT Management webapp in a full-screen WebView. It requires an internet connection and an Android TV, Google TV, or Android TV box; it is not installable on Tizen, webOS, Roku, or Fire TV.

The app opens `https://mngitsys.netlify.app/`. To change the destination, update `APP_URL` in `app/src/main/java/com/itmanagement/tv/MainActivity.java`.

To build a debug APK, install JDK 17 and Android SDK Platform 35, then run `gradle assembleDebug` from this folder. The APK is written to `app/build/outputs/apk/debug/app-debug.apk`. For USB installation, copy that APK to the TV, allow installation from the file manager used to open it, then install.

The ready-to-transfer APK generated for this build is `IT-Management-TV.apk` in this folder.
