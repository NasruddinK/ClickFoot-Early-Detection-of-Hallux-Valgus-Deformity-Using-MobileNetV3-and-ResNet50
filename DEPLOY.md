# Publishing ClickFoot

ClickFoot has 3 parts. Publish them in this order:

| Part | Where | Cost |
|---|---|---|
| Database + login + images | Supabase (already online) | Free plan |
| Model server (FastAPI + PyTorch) | Google Cloud Run | Free monthly allowance (card required) |
| Web app | EAS Hosting (`*.expo.app` link) | Free plan |
| Android app | EAS Build → `.apk` download link | Free plan (builds queue) |

---

## 1. Model server → Google Cloud Run

1. Create a Google Cloud account at <https://console.cloud.google.com>, create a project (e.g. `clickfoot`) and link a billing account (needed even for the free allowance — set a budget alert of e.g. RM 5 under **Billing → Budgets & alerts**).
2. Install the Google Cloud CLI: <https://cloud.google.com/sdk/docs/install> (Windows installer). Open a **new** terminal afterwards.
3. Make sure `model.pth` is inside `backend\`, then:

```powershell
cd backend
gcloud auth login
gcloud config set project YOUR-PROJECT-ID
gcloud run deploy clickfoot-api --source . --region asia-southeast1 --allow-unauthenticated --memory 2Gi --cpu 1 --timeout 120
```

- Answer **Y** if it asks to enable APIs or create an Artifact Registry repository.
- The first build takes ~5–10 minutes (it installs PyTorch).
- At the end it prints a **Service URL** like `https://clickfoot-api-xxxxx-as.a.run.app`.

4. Test: open `<Service URL>/health` — it should list your 3 classes in the right order.
   - Wrong order? Change it without rebuilding:
     `gcloud run services update clickfoot-api --region asia-southeast1 --update-env-vars "^@^CLASS_NAMES=Early HV,Normal,Severe HV"`

> Cloud Run scales to zero when idle, so the **first** detection after a quiet period takes ~10–20 s (cold start). Later ones are fast.

## 2. Point the app at the online server

In `app\.env` change the API line to your Service URL (https, no trailing slash):

```
EXPO_PUBLIC_API_URL=https://clickfoot-api-xxxxx-as.a.run.app
```

Restart `npx expo start -c` and test a detection locally first.

## 3. Web app → EAS Hosting

```powershell
cd app
npm install -g eas-cli
eas login                      # create a free account at https://expo.dev if needed
npx expo export --platform web
eas deploy --prod
```

The first `eas deploy` asks you to pick a project name/subdomain. You get a link like `https://clickfoot.expo.app`.
Re-run `npx expo export --platform web` **and** `eas deploy --prod` every time you change the code or `.env`.

Then in **Supabase → Authentication → URL Configuration**, set **Site URL** to your `.expo.app` link (used in confirmation emails).

## 4. Android app → APK

```powershell
cd app
eas build:configure            # only the first time; keep the existing eas.json
eas build -p android --profile preview
```

- EAS builds in the cloud (~10–20 min on the free queue) and gives you a link + QR code to download the **.apk**.
- Install it on any Android phone (allow "Install unknown apps" when asked). Share the same link with your supervisor/testers.
- `EXPO_PUBLIC_*` values are read from `app\.env` at build time — make sure the Cloud Run URL is in there **before** building.

### Optional: app stores
- **Google Play:** `eas build -p android --profile production` (makes an `.aab`), then `eas submit -p android`. Needs a Google Play Developer account (one-time fee).
- **Apple App Store / iPhone installs:** need a paid Apple Developer Program membership. Without it, iPhone users can use the web link.

---

## Free alternative for a demo day: run the server on your laptop

If you don't want a Google Cloud billing account, keep `uvicorn` running on your laptop and expose it with a free tunnel:

```powershell
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:8000
```

It prints a temporary `https://….trycloudflare.com` URL — put that in `EXPO_PUBLIC_API_URL`. It only works while your laptop and the tunnel are running, and the URL changes each time.
