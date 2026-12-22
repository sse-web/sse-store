# SSE Store — Android App (v3.0.0)

Native Android app store client for **SSE Store** built with **Expo SDK 52**, **Expo Router**, and the **Native Bento UI** (Dark & Light modes). Connects directly to your live SSE Store API (`https://sse-stores.vercel.app/api/*`).

## Features

- **Live App Store Catalog**: Pull-to-refresh storefront synced with `/api/apps`, instant search, and category filters.
- **Native In-App APK Downloader & Installer**: Streams `.apk` builds directly from `/api/download` with live percentage progress bar and launches Android's Package Installer via `content://` URI (`REQUEST_INSTALL_PACKAGES`).
- **Strict Latest Release + Accordion History**: Highlights the single latest stable release, supports channel filters (`All`, `Stable`, `Pre-release`, `Deprecated`), and blocks deprecated builds with clear lock badges.
- **Built-in QR Sharing**: Generate scannable QR codes for any release directly inside the app.
- **Downloads Manager**: View, re-install, or delete cached `.apk` files on your device.
- **Configurable API Server & Theme**: Switch Dark / Light / System mode or point to a custom SSE Store backend URL in Settings.

## Run Locally

```bash
npm install --legacy-peer-deps
npx expo start
```

## Build an Installable `.apk`

Push this folder to a GitHub repository and run the included **Build SSE Store Android APK** workflow under **Actions**, or build locally:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```
