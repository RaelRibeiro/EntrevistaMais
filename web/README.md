# EntrevistaMais Web

The Next.js app shares Firebase accounts, interview schedules, job records, guides, and résumé attachments with the Android app.

## Run locally

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. The homepage is available immediately. Configure Firebase to use sign-in and authenticated features.

## Configure Firebase

1. Register a web app in the same Firebase project as the Android app.
2. Enable Email/Password and Google under Firebase Authentication. Add each web hostname to the authorized domains.
3. Create a Cloud Firestore database and publish [firestore.rules](firestore.rules).
4. Copy `.env.local.example` to `.env.local` and fill in the `NEXT_PUBLIC_FIREBASE_*` values. For Android, use the same project settings in `app/src/main/java/com/example/entrevistador/data/firebase/FirebaseConfig.kt`.
5. Set `NEXT_PUBLIC_APK_URL` to a public APK download URL to show the download action on supported mobile devices.

## Shared data

The web and Android clients use the collections below. Document IDs may be represented as strings in Firestore paths. The `id` field in each record is numeric and is read by Android.

```text
usuarios/{uid}
  definicoes/padrao
  vagas/{vagaId}
  entrevistas/{entrevistaId}
  roteiros/{roteiroId}
  perguntas/{perguntaId}
  respostas/{entrevistaId-perguntaId}
  experiencias/{id}
  curriculos/{documento}/partes/{parte}
```

Interview guides link questions with `roteiroId`. Work history records use `entrevistaId`. Résumé attachments are stored in Base64 chunks of 500,000 characters, under a 5 MB upload limit. Existing Firestore document keys and values are shared across clients.

## Build and deploy

Run `npm run typecheck` and `npm run build`. For Vercel, use `web/` as the project root, select the Next.js preset, and set the Firebase environment variables before deployment.
