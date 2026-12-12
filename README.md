# EntrevistaMais

EntrevistaMais helps recruiters schedule candidates, prepare interview guides, and record decisions. The Next.js web app and native Android app share the same Firebase account and interview data.

![EntrevistaMais homepage showing the schedule workflow and candidate queue](docs/homepage.webp)

## Features

- **Scheduling** calculates the next slot from the start time, interview duration, breaks, and daily limit. Moving or removing a candidate recalculates the schedule. Recruiters can also pin a time.
- **Interview workflow** tracks scheduled, ongoing, completed, approved, rejected, closed, canceled, and no-show interviews. Recruiters can reopen interviews with previous answers intact.
- **Interview guides** prefill dates, candidate names, and job details. A role can use the default guide or its own copy.
- **Jobs and candidates** keep work hours, compensation, and requirements with the interview. Recruiters can filter candidates by category and attach a PDF or image.
- **Offline and exports** use Room on Android and Firestore browser persistence on the web. Android also supports local reminders and native PDF export. The web app provides print layouts for the schedule and candidate record.

## Stack

| Layer | Technologies |
| --- | --- |
| Web | Next.js, React, TypeScript, CSS, PWA |
| Android | Kotlin, Jetpack Compose, Material 3, Navigation Compose |
| Data | Firebase Auth, Cloud Firestore, Room, DataStore |
| Android services | WorkManager, PdfDocument, FileProvider |
| Build and delivery | Gradle Kotlin DSL and Vercel |

## Architecture

The Android project keeps scheduling and status rules in `domain/`, repositories and data sources in `data/`, and Compose screens under `ui/`. The web app mirrors scheduling and validation in `web/src/lib` and organizes screens under the Next.js App Router.

Shared Firestore data lives under `usuarios/{uid}`. The two app clients retain the same collection names, numeric IDs, and status values. Résumé files are stored as Base64 blocks in Firestore, with a 5 MB application limit. Authentication and access rules isolate each recruiter’s data.

## Run locally

### Web

```sh
cd web
npm ci
npm run dev
```

Open `http://localhost:3000`. The public homepage runs without configuration. To sign in and use the recruiting workflows, follow the [Firebase setup](web/README.md).

### Android

Open the repository in Android Studio and select an Android 7.0 or newer device. Configure the same Firebase project used by the web app, then run the debug build. On Windows:

```powershell
.\gradlew.bat assembleDebug
```

For distribution, configure release signing in `app/keystore.properties`, then use `assembleRelease` for an APK or `bundleRelease` for a Play Store bundle.

## Author

[Filipe Rael Ribeiro](https://github.com/RaelRibeiro)
