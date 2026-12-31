# ClickFoot
### Early Detection of Hallux Valgus Deformity using Deep Learning

Cross-platform app (iOS · Android · Web) built with **Expo Router + TypeScript**, **Supabase** (Auth, Postgres, Storage) and a **FastAPI + PyTorch** server for your trained `model.pth` (ResNet-50, 3 classes).

```
hv-detection/
├── backend/                     # FastAPI inference server
│   ├── main.py                  # /health, /predict (multipart), /predict/base64 (JSON)
│   ├── model_def.py             # ResNet-50 + custom head matching model.pth
│   ├── requirements.txt
│   └── .env.example
├── supabase/
│   └── schema.sql               # tables, RLS, sign-up trigger, storage buckets + policies
└── app/                         # Expo (React Native + Web)
    ├── app.json · package.json · tsconfig.json · .env.example
    ├── app/                     # Expo Router screens
    │   ├── _layout.tsx          # Poppins fonts, AuthProvider, Stack
    │   ├── index.tsx            # Commercial landing page (hero + 7 sections + CTA)
    │   ├── login.tsx
    │   ├── register.tsx
    │   └── (app)/               # protected (redirects to /login when signed out)
    │       ├── _layout.tsx
    │       ├── detect.tsx       # Camera / upload → Detect → status + confidence → auto-save
    │       ├── profile.tsx      # avatar, name, age, BMI, history table, logout
    │       └── bmi.tsx          # BMI calculator + save to profile
    └── src/
        ├── components/          # Header, Sidebar, Footer, Screen, CameraModal, InteractiveImage, ui, …
        ├── constants/images.ts  # all image URLs in one place
        ├── context/AuthContext.tsx
        ├── hooks/useResponsive.ts
        ├── lib/                 # supabase.ts, api.ts, image.ts, bmi.ts
        └── theme/index.ts       # colors, gradients, fonts
```

---

## 1. Supabase

1. Create a project at <https://supabase.com>.
2. **SQL Editor → New query** → paste `supabase/schema.sql` → **Run**.
   This creates `profiles` and `detections` with Row Level Security, a trigger that creates the profile row on sign-up (from Name + Age), and two storage buckets: `avatars` (public) and `scans` (private).
3. **Authentication → Providers → Email**: for "register → straight into the dashboard", turn **Confirm email OFF** while developing. If it stays on, users get a "check your email" message and log in after confirming.
4. **Project Settings → API**: copy the Project URL and the `anon` public key.

## 2. Model server (FastAPI + PyTorch)

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate     macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # macOS/Linux: cp .env.example .env
# put your model.pth inside backend/
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Test: open <http://localhost:8000/health> or <http://localhost:8000/docs>.

> **Check the class order.** Your checkpoint has 3 outputs but doesn't store their names. `CLASS_NAMES` in `.env` must be in the same index order used in training. With `torchvision.datasets.ImageFolder`, the order is the **alphabetical order of the folder names**. For example, folders `early_hv/ normal/ severe_hv/` give `CLASS_NAMES=Early HV,Normal,Severe HV`. If you used `train_dataset.class_to_idx`, print it and copy the order.
> Preprocessing is the standard ImageNet resize-to-224 + normalise. If you trained with different preprocessing, change `preprocess` in `main.py`.

## 3. Expo app

**Option A – use the files directly**

```bash
cd app
npm install
npx expo install --fix         # aligns every package to your installed Expo SDK
copy .env.example .env         # then fill in the Supabase URL/key and API URL
npx expo start                 # press w = web, a = Android, i = iOS, or scan the QR with Expo Go
```

**Option B – start from a fresh Expo project and copy in `app/`, `src/`, `app.json`, `tsconfig.json`**

```bash
npx create-expo-app@latest hv-detection --template blank-typescript
cd hv-detection
npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar \
  react-native-reanimated react-native-worklets expo-linear-gradient expo-camera expo-image-picker expo-font expo-splash-screen \
  @react-native-async-storage/async-storage react-native-web react-dom @expo/vector-icons
npm install @supabase/supabase-js react-native-url-polyfill base64-arraybuffer @expo-google-fonts/poppins
```
Then set `"main": "expo-router/entry"` in `package.json`.

### `EXPO_PUBLIC_API_URL` per device
| Running on | Value |
|---|---|
| Web browser / iOS simulator (same PC) | `http://localhost:8000` |
| Android emulator | `http://10.0.2.2:8000` |
| Physical phone with Expo Go | `http://<PC LAN IP>:8000` (same Wi-Fi; allow port 8000 in the firewall) |

Restart `npx expo start -c` after changing `.env`.

---

## How it works
- **Landing (`/`)**: animated gradient hero titled "Welcome to ClickFoot" under the project title, seven informational sections (definition & stages, 3 problem statements, 3 research questions, 3 objectives, scope, significance, symptoms/risks/prevention), each with an image that zooms on hover/press and entrance animations, plus an "Into the System" CTA with Login/Register.
- **Register** collects name, age, email and password; `signUp` passes name and age as metadata and the DB trigger creates the `profiles` row. **Login** redirects to `/detect`.
- **Detect** shows a fixed 300×300 preview. The camera modal has a fixed 300×300 capture frame (works on web via the browser camera). **Detect** posts base64 to `/predict/base64`, shows the status with an animated confidence bar and all class probabilities, then uploads the image to `scans/<uid>/…` and inserts a `detections` row.
- **Profile** shows a circular avatar (upload or camera → `avatars` bucket), name, age, weight, height, a BMI status badge and the history table (Date · Status · Confidence %). Name and age can be edited. **Logout** returns to the landing page.
- **BMI**: weight (kg) + height (cm) → BMI using WHO categories with an animated scale. **Save to profile** updates `weight_kg`, `height_cm`, `bmi` and `bmi_status`.
- **Layout**: desktop width (≥ 900 px) shows a top nav bar. Narrower screens show a hamburger button that opens an animated slide-in drawer. Every page has a header and footer.

## Notes
- Scan images are kept in a **private** bucket (they're medical images). `detections.image_url` stores the storage path; use `supabase.storage.from('scans').createSignedUrl(path, 60)` if you want to show them later.
- Images: `src/constants/images.ts` uses two Wikimedia Commons photos (CC BY-SA, credited in the file). You can swap in any Unsplash/Pexels URL. If a link fails, a gradient + icon fallback is shown.
- The app is a screening aid, not a diagnostic device. A disclaimer is shown in the footer and on results.
