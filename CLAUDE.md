# ClickFoot — project guide for Claude Code

**ClickFoot** — *Early Detection of Hallux Valgus Deformity using Deep Learning*.
Final Year Project (Information Systems Engineering). Cross-platform app (Android, iOS, web) that classifies a
top-down foot photo as **Normal / Early HV / Severe HV** with a ResNet-50 model, shows a Grad-CAM heatmap,
and saves results per user in Supabase. Status (Dec 2026): app implemented, expert validation done
(24/30 = 80% agreement with an orthopaedic expert), report Chapter 4 complete, Chapter 5 in progress.

This file was written as a hand-off from a claude.ai chat where the app was built. Treat the code on disk as
the source of truth if anything here disagrees.

---

## Folder layout

```
hv-detection/
├── backend/            FastAPI + PyTorch inference server
│   ├── main.py         /health, /predict (multipart), /predict/base64 (JSON) — returns status, confidence,
│   │                   probabilities, quality, gradcam + heatmap (data URIs)
│   ├── model_def.py    ResNet-50 + custom head (must match model.pth)
│   ├── gradcam.py      Grad-CAM on layer4, no hooks (thread-safe); jet colormap overlay
│   ├── quality.py      brightness / contrast / Laplacian-variance blur check (warns, never blocks)
│   ├── model.pth       trained weights (~95 MB, not in git)
│   ├── Dockerfile, .dockerignore, .gcloudignore   (Cloud Run deploy — currently on hold)
│   └── .env            MODEL_PATH, CLASS_NAMES, IMG_SIZE, ALLOWED_ORIGINS
├── supabase/
│   ├── schema.sql                     full schema (all migrations appended) for a fresh project
│   ├── migration_username.sql         username login
│   ├── migration_v2_pages.sql         gradcam_url/probabilities/quality cols, bmi_logs, symptom_logs
│   └── migration_delete_history.sql   delete policies (rows + scans bucket files)
├── app/                Expo (Expo Router, TypeScript), SDK 58
│   ├── app/            routes: index (landing), login, register, (app)/ = protected
│   │   └── (app)/      detect, scan-detail, progress, care-guide, capture-guide, clinics, bmi, profile
│   ├── src/components/ ui.tsx (T, Button, Input, Card, Badge, Alert), Screen, Header, Sidebar, Footer,
│   │                   CameraModal, ImageCropper, GradCamViewer, CaptureChecklist, ConfidenceBar, …
│   ├── src/lib/        supabase.ts, api.ts, image.ts, status.ts, care.ts, report.ts, history.ts,
│   │                   confirm.ts, bmi.ts
│   ├── src/theme/      colors (indigo #3730A3 / teal #0D9488 / coral / cyan), Poppins fonts
│   ├── assets/favicon.png
│   ├── app.json, eas.json, .env
├── README.md, DEPLOY.md
```

## Running it (Windows, VS Code terminals)

Two terminals, both kept open.

**Model server** (`backend/`):
```powershell
venv\Scripts\activate          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
`--reload` watches .py files only — restart manually after editing `backend/.env`.
Check: http://localhost:8000/health and http://localhost:8000/docs

**App** (`app/`):
```powershell
npx expo start -c              # w = web, scan QR with Expo Go (SDK 58) for phone
```
Always restart with `-c` after editing `app/.env`.

### Environment variables
`app/.env`
```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...     # publishable key (never the secret key)
EXPO_PUBLIC_API_URL=http://<laptop-LAN-IP>:8000      # localhost only works for web on the same PC
```
On a phone, `localhost` is the phone itself → use the laptop's Wi-Fi IPv4 from `ipconfig`, same Wi-Fi,
and allow port 8000 in Windows Firewall. Campus Wi-Fi may block device-to-device traffic → use a phone hotspot.

`backend/.env` — **class order matters**:
```
CLASS_NAMES=Early HV,Normal,Severe HV     # alphabetical ImageFolder order used in training (verified by testing)
```
The original default `Normal,Early HV,Severe HV` swapped Normal and Early HV.

## Model

- torchvision ResNet-50, layers [3,4,6,3]; head `fc = Sequential(Dropout, Linear(2048,128), ReLU, Dropout, Linear(128,3))`.
- Preprocessing: resize 224×224, ImageNet mean/std. EXIF rotation applied on load.
- Grad-CAM target layer: `layer4` (2048×7×7), predicted class.
- Do not claim the heatmap always lands on the first metatarsal head — the UI/report tell the reader a
  trustworthy result *should* focus on the 1st MTP joint / metatarsal head and to retake otherwise.

## Supabase

Tables (RLS: users see only their own rows): `profiles` (id, full_name, username unique, age, email,
avatar_url, weight_kg, height_cm, bmi, bmi_status), `detections` (image_url = path in private `scans`
bucket, gradcam_url, probabilities jsonb, quality jsonb, status, confidence, created_at), `bmi_logs`,
`symptom_logs`. Storage: `avatars` (public), `scans` (private, use signed URLs). Files are stored as
`<user_id>/<timestamp>[_gradcam].jpg`; storage policies check the first folder = `auth.uid()`.
A `handle_new_user` trigger creates the profile from signUp metadata (full_name, age, username).

Login is **username + password**: `email_for_username()` RPC resolves the email, then
`signInWithPassword`. Typing an email in the username box still works (older accounts).

New SQL: write an idempotent migration file in `supabase/`, append it to `schema.sql`, and tell the user to
paste the **contents** (not the file name) into Supabase SQL Editor.

## Conventions & gotchas (SDK 58)

- **Expo SDK 58**, React Native 0.88, React 19.3. Trust `app/package.json` on disk for versions; add packages
  with `npx expo install <pkg>` (never plain npm for Expo packages). Don't run `npm audit fix --force`.
- **react-native-gesture-handler v3** — hook API: `usePanGesture`, `usePinchGesture`,
  `useSimultaneousGestures`, callbacks `onActivate` (was onStart) / `onUpdate`; `'worklet'` in callbacks.
  Root is wrapped in `GestureHandlerRootView` (app/_layout.tsx and inside ImageCropper's Modal).
- **Reanimated 4**: use `LinearTransition`, not `Layout`.
- **expo-image-manipulator** contextual API: `ImageManipulator.manipulate(uri).crop()/rotate()/resize()` →
  `renderAsync()` → `saveAsync({ format: SaveFormat.JPEG, base64 })`.
- **expo-camera** `CameraView` with `flash` ('off'|'auto'|'on') + `enableTorch`; flash only for back camera, not web.
- Images: every upload/camera photo goes through `ImageCropper` (drag, pinch/wheel zoom, ±, rotate 90°,
  square crop; circle guide for avatars). Scans saved at 640 px, avatars 512 px.
- UI: use `Screen` (header/topbar on ≥900 px, hamburger + animated Sidebar on mobile, footer), `T` for text
  (Poppins), `Card` (entrance animation), theme colors from `@/theme`. Status helpers in `src/lib/status.ts`.
- `Alert` in `@/components/ui` is the inline banner component; for yes/no dialogs use `confirmAsync`
  (`src/lib/confirm.ts`, native Alert / window.confirm).
- PDF report: `src/lib/report.ts` builds one-page A4 HTML (images embedded as data URIs,
  `print-color-adjust: exact`). Web → print dialog in a new window; native → `expo-print` + `expo-sharing`.
- Medical wording: ClickFoot is a screening aid, not a diagnosis — keep the `DISCLAIMER` on result screens.
- Python here is 3.14 in the backend venv; PowerShell is the default terminal.

## Not yet verified on a real device (test these first if something breaks)

- ImageCropper gestures after the gesture-handler v3 rewrite.
- Camera flash/torch modes on the phone.
- PDF export via share sheet on Android (web print path was tested by rendering).
- Delete history (single + multi-select) — needs `migration_delete_history.sql` run for storage cleanup.

## Parked

- Deployment (Cloud Run + EAS Hosting + APK) is written up in DEPLOY.md but the user chose to run locally for now.
