# ClickFoot: complete project guide

Written from the project files as of 29 December 2026. All commands are for **PowerShell on Windows**.

**Contents**

1. [The big picture](#1-the-big-picture)
2. [What each service does](#2-what-each-service-does)
3. [What happens when you press Detect](#3-what-happens-when-you-press-detect)
4. [I changed something: what do I publish?](#4-i-changed-something-what-do-i-publish)
5. [All the commands](#5-all-the-commands)
6. [What is inside every folder](#6-what-is-inside-every-folder)
7. [Changing the design](#7-changing-the-design)
8. [The API](#8-the-api)
9. [The database](#9-the-database)
10. [Settings and keys](#10-settings-and-keys)
11. [Costs and limits](#11-costs-and-limits)
12. [Demo day checklist](#12-demo-day-checklist)
13. [When something breaks](#13-when-something-breaks)
14. [Known limitations](#14-known-limitations)
15. [Words explained](#15-words-explained)

---

## 1. The big picture

ClickFoot has **three parts**, and each one lives with a different company.

```
   Website (any browser)          Android app (APK)
              \                     /
               \   same code: app/ /
                \                 /
        +--------+-----------------+--------+
        |                                   |
        v                                   v
  MODEL SERVER                        DATABASE + LOGIN
  Google Cloud Run                    Supabase
  code: backend/                      setup: supabase/
  "Is this foot Normal,               accounts, scan history,
   Early HV or Severe HV?"            photos, BMI, symptoms
```

| Part | In simple words | Folder | Where it lives |
|---|---|---|---|
| **App** | What people see and tap | `app/` | Expo (website and APK) |
| **Model server (API)** | The brain that reads the photo | `backend/` | Google Cloud Run |
| **Database** | The memory: accounts, history, photos | `supabase/` | Supabase |

Your laptop is only needed for editing and publishing. Once published, everything runs without it.

### Your links

| What | Link |
|---|---|
| Website | https://clickfoot-hv.expo.app |
| Expo project (builds, website versions) | https://expo.dev/accounts/nas-solutions/projects/clickfoot |
| Model server | https://clickfoot-api-109591722253.asia-southeast1.run.app |
| Model server health check | https://clickfoot-api-109591722253.asia-southeast1.run.app/health |
| API test page | https://clickfoot-api-109591722253.asia-southeast1.run.app/docs |
| Google Cloud dashboard | https://console.cloud.google.com/run |
| Supabase dashboard | https://supabase.com/dashboard/project/jweidsthbqlbjaoioeki |
| Code on GitHub | https://github.com/NasruddinK/ClickFoot-Early-Detection-of-Hallux-Valgus-Deformity-Using-MobileNetV3-and-ResNet50 |

---

## 2. What each service does

### Expo: the publisher
Expo is both the toolkit the app is written with and the company that publishes it. Its publishing service is called **EAS**. You use two parts of it:

- **EAS Hosting** puts the website online. Command: `eas deploy`
- **EAS Build** turns your code into an Android `.apk`. Command: `eas build`

One codebase makes both, so you never write the app twice.

### Google Cloud Run: the model server
Cloud Run runs the Python program that holds `model.pth`. It reads the `Dockerfile` (a recipe for setting up a computer), builds a package from it, and gives you a web address.

It **turns itself off when nobody is using it**, which keeps the cost low. The first request after a quiet period is slower because it has to wake up.

### Supabase: the database
Supabase does three jobs:

- **Auth:** sign-up, login and passwords
- **Database:** tables such as scan history and BMI
- **Storage:** the photos

### GitHub: the backup
GitHub stores the code and its history. **It does not publish anything here.** Updating GitHub does not change the website, and publishing does not update GitHub.

---

## 3. What happens when you press Detect

1. You choose a photo and crop it to a square (640 px).
2. The app sends it to `/predict/base64` on Cloud Run.
3. The server resizes it to 224 × 224 and runs the ResNet-50 model.
4. It calculates three percentages: Early HV, Normal and Severe HV. The highest one is the result.
5. Grad-CAM draws the heatmap, showing which areas influenced the result.
6. A quality check looks at brightness, contrast and blur. It only warns; it never blocks.
7. The server sends all of this back. **It does not keep the photo.**
8. The app shows the result, then saves the photo and heatmap to Supabase Storage and the result to the `detections` table.

---

## 4. I changed something: what do I publish?

This is the table you will use most.

| I changed... | Website | Android app | Model server |
|---|---|---|---|
| Anything in `app/` (wording, colours, photos, pages) | Publish | New build | Nothing |
| `app/.env` | Publish | New build | Nothing |
| App icon, app name or permissions in `app.json` | Nothing | New build | Nothing |
| Browser tab icon or title | Publish | Nothing | Nothing |
| Anything in `backend/`, or a new `model.pth` | Nothing | Nothing | Deploy |
| Database tables (SQL) | Nothing | Nothing | Nothing. Run the SQL in Supabase |
| Only notes such as this file | Nothing | Nothing | Nothing |

**An installed APK never updates itself.** People must install the new one.

---

## 5. All the commands

Open the project folder in VS Code, then **Terminal → New Terminal**.

### Edit and preview

```powershell
cd app
npm install
npx expo start -c
```

- `npm install` is only needed the first time, or after `package.json` changes.
- Press **w** to open the website version. It refreshes whenever you save.
- Scan the QR code with **Expo Go** to preview on your phone (same Wi-Fi).
- Press **Ctrl+C** to stop.

You don't need to run the Python server to preview, because the app already uses the one on Google Cloud.

### Publish the website

```powershell
cd app
npx expo export --platform web
eas deploy --prod
```

`export` creates the website in a `dist` folder, and `deploy` uploads it. **Always run both.** If you skip the first, you upload the old version again.

### Build the Android app

```powershell
cd app
$env:EAS_NO_VCS=1
eas build -p android --profile preview
```

- Run the `$env:` line once in every new terminal. It tells EAS that this folder isn't using Git.
- When it finishes, open the link on the phone and tap **Install**.
- `--profile preview` makes an `.apk` you can install directly. `--profile production` makes a file for the Google Play Store, which phones can't install directly.

### Deploy the model server

```powershell
cd backend
gcloud run deploy clickfoot-api --source . --region asia-southeast1 --allow-unauthenticated --memory 2Gi --cpu 1 --timeout 120 --max-instances 1
```

The address stays the same, so the app doesn't need to change.

### Check and fix

| I want to... | Command |
|---|---|
| Check the code for mistakes | `npx tsc --noEmit` |
| Check package versions | `npx expo install --check` |
| Add an Expo package | `npx expo install package-name` |
| See my Android builds | `eas build:list -p android` |
| Open the project on expo.dev | `eas open` |
| See which Expo account I'm using | `eas whoami` |
| See which Google project I'm using | `gcloud config get-value project` |
| Read the model server's log | `gcloud run services logs read clickfoot-api --region asia-southeast1 --limit 50` |
| List model server versions | `gcloud run revisions list --service clickfoot-api --region asia-southeast1` |

### Go back to an older version

**Website:** find the ID of an older deployment on expo.dev under **Hosting → Deployments**, then run:

```powershell
eas deploy:promote --prod --id DEPLOYMENT-ID
```

**Model server:** get a version name from the list command above, then run:

```powershell
gcloud run services update-traffic clickfoot-api --region asia-southeast1 --to-revisions=REVISION-NAME=100
```

After that, new deployments won't receive visitors until you switch back:

```powershell
gcloud run services update-traffic clickfoot-api --region asia-southeast1 --to-latest
```

### Set up a new laptop
1. Install [Node.js](https://nodejs.org) (LTS), [VS Code](https://code.visualstudio.com) and the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install).
2. Copy the project folder over, **without** `node_modules`. Include both `.env` files and `model.pth`.
3. Run:

```powershell
cd app
npm install
npm install -g eas-cli
eas login
gcloud auth login
gcloud config set project YOUR-PROJECT-ID
```

---

## 6. What is inside every folder

```
hv-detection/
|-- app/          the website and Android app
|-- backend/      the model server
|-- supabase/     database setup
|-- GUIDE.md      this guide
|-- README.md     project introduction
|-- DEPLOY.md     original publishing notes
|-- CLAUDE.md     notes for the AI assistant
```

### `app/`: main files

| File or folder | What it does |
|---|---|
| `app/` | The pages. **Each file is one page** |
| `src/` | Shared pieces that the pages use |
| `assets/` | Photos and icons |
| `app.json` | App name, icon, permissions and Expo project ID |
| `eas.json` | Build settings: `preview` = APK, `production` = Play Store |
| `package.json` | List of packages the app needs |
| `package-lock.json` | Exact package versions (automatic; don't edit) |
| `.env` | Addresses of Supabase and the model server |
| `.env.example` | Template for `.env` |
| `.easignore` | Files not to upload when building |
| `tsconfig.json` | TypeScript settings; makes `@/` mean `src/` |
| `node_modules/` | Downloaded packages. Never edit. Safe to delete; `npm install` brings it back |
| `dist/` | The exported website. Created by `expo export` |
| `.expo/` | Temporary files. Safe to delete |

### `app/app/`: the pages

| File | Address | Page |
|---|---|---|
| `index.tsx` | `/` | Home page |
| `login.tsx` | `/login` | Log in |
| `register.tsx` | `/register` | Create account |
| `_layout.tsx` | | Wraps every page; loads the fonts |
| `(app)/_layout.tsx` | | Sends people who aren't logged in to Login |
| `(app)/detect.tsx` | `/detect` | Upload, crop, detect and see the result |
| `(app)/scan-detail.tsx` | `/scan-detail` | One scan's full report, PDF and delete |
| `(app)/progress.tsx` | `/progress` | Charts, BMI history and symptom check-in |
| `(app)/care-guide.tsx` | `/care-guide` | Exercises, footwear and advice |
| `(app)/capture-guide.tsx` | `/capture-guide` | How to take a good photo |
| `(app)/clinics.tsx` | `/clinics` | Hospitals and services |
| `(app)/bmi.tsx` | `/bmi` | BMI calculator |
| `(app)/profile.tsx` | `/profile` | Account details and scan history |

The brackets in `(app)` don't appear in the address. They group the pages that need a login.

### `app/src/components/`: building blocks

| File | What it is |
|---|---|
| `ui.tsx` | **Text, Button, Input, Card, Badge and Alert.** Used on every page |
| `Screen.tsx` | Page frame: header, content and footer |
| `Header.tsx` | Top bar, logo and menu links |
| `Sidebar.tsx` | Slide-in menu on phones |
| `Footer.tsx` | Bottom of every page |
| `AuthCard.tsx` | Layout of Login and Register |
| `InteractiveImage.tsx` | Photo box that zooms when touched |
| `CameraModal.tsx` | Camera screen |
| `ImageCropper.tsx` | Crop, zoom and rotate |
| `CaptureChecklist.tsx` | Checklist shown before the camera opens |
| `GradCamViewer.tsx` | Photo and heatmap viewer |
| `ConfidenceBar.tsx` | Percentage bars |

### `app/src/`: everything else

| File | What it does |
|---|---|
| `theme/index.ts` | **Colours, gradients, fonts, corners and shadow** |
| `constants/images.ts` | Which photo appears where |
| `context/AuthContext.tsx` | Remembers who is logged in |
| `hooks/useResponsive.ts` | Works out whether the screen is phone or desktop size |
| `lib/api.ts` | Sends the photo to the model server |
| `lib/supabase.ts` | Connects to Supabase; username login |
| `lib/image.ts` | Picks and uploads images |
| `lib/status.ts` | Names, colours and icons of the three results; the disclaimer |
| `lib/care.ts` | Text for exercises, footwear and warning signs |
| `lib/bmi.ts` | BMI formula and categories |
| `lib/history.ts` | Deletes scans |
| `lib/report.ts` | Builds the PDF report |
| `lib/saveAs.android.ts` | Android "Save as" screen for the PDF |
| `lib/saveAs.ts` | The same for web and iPhone (does nothing there) |
| `lib/confirm.ts` | "Are you sure?" pop-ups |

### `backend/`: the model server

| File | What it does |
|---|---|
| `main.py` | The API: receives a photo and returns the result |
| `model_def.py` | The shape of the ResNet-50 model. Must match `model.pth` |
| `model.pth` | Your trained model (about 91 MB). **Keep a backup** |
| `gradcam.py` | Creates the heatmap |
| `quality.py` | Checks brightness, contrast and blur |
| `requirements.txt` | Python packages it needs |
| `Dockerfile` | Recipe Google Cloud uses to build the server |
| `.env` | Settings when running **on your laptop only** |
| `.gcloudignore`, `.dockerignore` | Files not to upload |

### `supabase/`: database setup

| File | What it does |
|---|---|
| `schema.sql` | Creates everything in a brand-new Supabase project |
| `migration_username.sql` | Added username login |
| `migration_v2_pages.sql` | Added heatmaps, BMI history and the symptom log |
| `migration_delete_history.sql` | Lets users delete their own scans |

Your live database already has all of these tables. You only need the files again if you create a new Supabase project.

---

## 7. Changing the design

### Level 1: colours (5 minutes)
Open `app/src/theme/index.ts`. Most of the app takes its colours from here.

| Name | Used for |
|---|---|
| `primary` | Main colour: links, icons, outlined buttons |
| `primaryDark` | Logo text and dark areas |
| `teal`, `coral`, `cyan` | Accents |
| `bg`, `surface` | Page background and card background |
| `text`, `textMuted` | Headings and normal text |
| `gradients.hero` | Large banners |
| `gradients.primary` | Main buttons and the logo box |
| `gradients.coral` | Orange buttons such as "Get Started" |

Example: a green look.

```ts
  primary: '#166534',
  primaryDark: '#052E16',
  primaryLight: '#22C55E',
```

```ts
  hero: ['#052E16', '#166534', '#0D9488'] as const,
  primary: ['#16A34A', '#0D9488'] as const,
```

Change the colours **and** the gradients, or the buttons and banners will keep the old look.

**Some colours are not in this file:**

- **Pale indigo `#EEF2FF`** is typed directly into several files. In VS Code press **Ctrl+Shift+H** and replace it across `app/app` and `app/src`.
- **Result colours** (green, orange, red) are in `src/lib/status.ts`. People read these as good, careful and serious, so keep them.
- **PDF colours** are in `src/lib/report.ts`.
- **App icon background** is in `app.json`.

### Level 2: shapes and spacing
Also in `theme/index.ts`:

- `radius.lg` is the roundness of cards. Try `8` for a sharper look or `28` for a softer one.
- `radius.pill` makes buttons fully round. Use `10` for squarer buttons.
- `shadow` controls card shadows. Lower `shadowOpacity` for a flatter look.
- `MAX_WIDTH` is how wide the content gets on desktop.

### Level 3: text sizes, buttons and cards
Open `src/components/ui.tsx`:

- Text sizes are in the `typo` section: `h1`, `h2`, `h3`, `body`, `small`, `label`.
- Buttons are `btn` and `btnText` in `styles`, near the bottom.
- Cards are `card` in the same place. `padding: 22` is the space inside.

Changing one of these updates every page.

### Level 4: the font
The app uses Poppins. To switch, for example to Inter:

1. Install it:

```powershell
npx expo install @expo-google-fonts/inter
```

2. In `app/app/_layout.tsx`, change `Poppins_` to `Inter_` everywhere, and `@expo-google-fonts/poppins` to `@expo-google-fonts/inter`.
3. In `src/theme/index.ts`, change the four names under `fonts` in the same way.

### Level 5: page layout
Open the page's file. For example, the home page is a list of `<Section>` blocks in `app/index.tsx`. To move a section, cut the whole block, from `<Section ...>` to `</Section>`, and paste it elsewhere.

**Rule for side-by-side cards:** always write `flex: isDesktop ? 1 : undefined`, never just `flex: 1`. Plain `flex: 1` is what caused the cut-off buttons on phones.

### Photos and icons

| To change | Do this |
|---|---|
| Home, Login and Register photos | Replace the file in `app/assets`, keeping the same name |
| Which photo goes where | `src/constants/images.ts` |
| App icon | Replace `icon.png` and `adaptive-icon.png` (1024 × 1024) |
| Browser tab icon | Replace `favicon.png` |

Photos must be **real PNG files**. A JPG renamed to `.png` works on the website but breaks the Android build.

### Wording

| Text | File |
|---|---|
| Home page | `app/index.tsx` |
| Advice after detection | `app/(app)/detect.tsx` |
| Exercises, footwear, warning signs | `src/lib/care.ts` |
| Hospitals | `app/(app)/clinics.tsx` |
| Menu | `src/components/Header.tsx` |
| Disclaimer | `src/lib/status.ts` |
| PDF report | `src/lib/report.ts` |

Quick way: press **Ctrl+Shift+F** in VS Code and search for the words you see on screen.

**Do not rename** `Early HV`, `Normal` or `Severe HV`. The code uses those words to choose colours and advice.

### Safe way to redesign
1. Copy the whole project folder first, as a backup.
2. Make one change, then save and look at the preview.
3. Check it at phone size: in Chrome press **F12**, then **Ctrl+Shift+M**.
4. Run `npx tsc --noEmit`.
5. Publish the website and check it. Build the APK last.

---

## 8. The API

An **API** is a way for programs to talk to each other. ClickFoot's app sends a photo, and the API answers with a result.

| Address | Method | What it does |
|---|---|---|
| `/health` | GET | Shows whether the server is on, and the class order |
| `/predict` | POST | Takes an image file |
| `/predict/base64` | POST | Takes an image as text. **The app uses this one** |
| `/docs` | GET | Page for testing the API in your browser |

Example answer:

```json
{
  "status": "Early HV",
  "confidence": 90.0,
  "probabilities": { "Early HV": 90.0, "Normal": 7.0, "Severe HV": 3.0 },
  "quality": { "score": 100, "ok": true, "warnings": [] },
  "gradcam": "the photo with the heatmap on top",
  "heatmap": "the heatmap only"
}
```

### Using a newly trained model
1. Back up the old `model.pth`, then put the new one in `backend/`.
2. The design must be the same: ResNet-50 with the same final layers. Otherwise `model_def.py` has to change too.
3. Check the class order. It must match training: `Early HV, Normal, Severe HV`.
4. Deploy the model server (section 5).
5. Open `/health`, then test one known photo of each class.

**The class order online comes from the `Dockerfile`, not from `backend/.env`.** The `.env` file isn't uploaded.

---

## 9. The database

| Table | What it stores |
|---|---|
| `profiles` | Name, username, email, age, weight, height, BMI |
| `detections` | Every scan: result, confidence, percentages, quality and links to the photos |
| `bmi_logs` | BMI history |
| `symptom_logs` | Pain, redness, swelling, shoe discomfort and notes |

| Storage folder | Who can see it |
|---|---|
| `avatars` | Public (profile pictures) |
| `scans` | Private (foot photos and heatmaps) |

**Row Level Security** is switched on for every table, so each user can only see their own data.

Useful places in the Supabase dashboard:

- **Table Editor:** look at the data
- **Authentication → Users:** see or delete accounts
- **Authentication → URL Configuration:** Site URL should be `https://clickfoot-hv.expo.app`
- **SQL Editor:** run SQL
- **Storage:** see the photos

---

## 10. Settings and keys

| File | Setting | Meaning |
|---|---|---|
| `app/.env` | `EXPO_PUBLIC_SUPABASE_URL` | Address of your database |
| `app/.env` | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public key for the app |
| `app/.env` | `EXPO_PUBLIC_API_URL` | Address of the model server |
| `backend/.env` | `CLASS_NAMES` | Class order, on your laptop only |

Everything starting with `EXPO_PUBLIC_` **can be seen by anyone who uses the app**. That is fine for these three.

**Never** put these in the app, on GitHub or in a chat:

- the Supabase **secret** or **service_role** key
- the database password
- Expo or Google passwords and tokens

---

## 11. Costs and limits

Prices and limits change, so check the linked pages.

| Service | Plan | Watch out for |
|---|---|---|
| **Supabase** | Free | Projects with little activity for 7 days get **paused**, and login stops working. You can have 2 active projects. [Details](https://supabase.com/docs/guides/platform/free-project-pausing) |
| **Expo** | Free | 15 Android builds a month, so finish your edits before building. [Details](https://expo.dev/pricing) |
| **Google Cloud Run** | Free allowance, card required | Beyond the allowance you pay. Storing the server image may cost a few cents a month. [Details](https://cloud.google.com/run/pricing) |

`--max-instances 1` stops Google from running more than one copy of the server, which keeps the cost down.

**When the project is finished,** you can remove the model server so that it can't cost anything. Detection stops working, and you would need to deploy again to bring it back:

```powershell
gcloud run services delete clickfoot-api --region asia-southeast1
```

---

## 12. Demo day checklist

**A few days before**
- [ ] Open Supabase and check that the project isn't paused
- [ ] Log in, run a detection and download a PDF, on both the website and the phone
- [ ] Keep a copy of the `.apk` file on your phone and in Google Drive
- [ ] Prepare 3 test photos, one for each class
- [ ] Take screenshots or a short screen recording, in case the internet fails

**10 minutes before**
- [ ] Open the `/health` link to wake the model server
- [ ] Run one detection
- [ ] Log in on the device you will present from

---

## 13. When something breaks

| Problem | Likely cause | What to do |
|---|---|---|
| Website still shows the old version | `export` was skipped, or the browser remembers the old page | Run both publish commands, then try a private window |
| APK still shows the old version | It needs a new build | Build and install again |
| "Cannot reach the model server" | Wrong address in `.env`, or the server is down | Open `/health`; check `EXPO_PUBLIC_API_URL` |
| "Model server timed out" | The server is waking up | Try again after 20 seconds |
| Nobody can log in | Supabase is paused | Open the dashboard and press **Restore** |
| Normal and Early HV are swapped | Wrong class order | Check `/health`; fix `CLASS_NAMES` in the `Dockerfile` and redeploy |
| Android build fails at "Run gradlew" | A photo isn't a real PNG | Open it in Paint and save it as PNG |
| "Unable to resolve ../../assets/..." | Photo name is wrong or missing | Check the spelling in `images.ts` |
| Blue box instead of a photo | A web link failed | Use a photo from `assets` instead |
| "Running scripts is disabled" | Windows setting | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Strange errors after changing packages | Damaged packages | Delete `node_modules`, then `npm install` and `npx expo start -c` |

---

## 14. Known limitations

Useful for Chapter 5.

1. **The model doesn't know what a foot is.** It always answers Normal, Early HV or Severe HV, even for a photo of a hand. Future work: add a "foot or not foot" check.
2. **It is a screening aid, not a diagnosis.** A diagnosis needs an examination and a weight-bearing X-ray.
3. **Results depend on the photo.** Angle, lighting and background all matter.
4. **Usernames reveal emails.** Login turns a username into an email address through `email_for_username`, which anyone can call without logging in. Fix this before a real public launch.
5. **The model server is open.** Anyone who knows the address can send it photos. It doesn't store them, but heavy use could cost money.
6. **iPhone users only have the website.** An installed iPhone app needs a paid Apple Developer membership.
7. **It needs the internet.** Detection doesn't work offline.
8. **The Android app lists the microphone permission.** `app.json` includes `RECORD_AUDIO`, although ClickFoot doesn't record sound.
9. **GitHub is behind.** It doesn't have the photos, the icon, the phone layout fix or the PDF fix yet.

---

## 15. Words explained

| Word | Meaning |
|---|---|
| **API** | A way for one program to ask another for something |
| **APK** | The file that installs an Android app |
| **Backend** | The part users don't see: the model server |
| **Frontend** | The part users see: the app and website |
| **Build** | Turning code into an app that can be installed |
| **Deploy / publish** | Putting a version online |
| **Hosting** | A computer that is always on and serves your site |
| **Cloud** | Computers you rent from a company such as Google |
| **Docker** | A way to package a program with everything it needs |
| **Database** | Organised storage for information |
| **`.env`** | A file of settings |
| **Component** | A reusable piece of a page, such as a button |
| **Package** | Code written by others that your app uses |
| **ResNet-50** | The type of neural network your model uses |
| **Grad-CAM** | The method that makes the heatmap |
| **RLS** | Row Level Security: users only see their own data |
