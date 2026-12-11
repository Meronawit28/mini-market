# Mini Market app: setup, step by step

You do this once. It takes about 30 to 40 minutes. You need a Google account and an email address for GitHub.

## Step 1. Make the online database (Firebase, free)
1. Go to https://console.firebase.google.com and sign in with your Google account.
2. Click **Create a project**. Name it `mini-market`. Turn Google Analytics **off**. Click Create.

## Step 2. Turn on the database
1. In the left menu choose **Build > Firestore Database**, then **Create database**.
2. Choose a location close to you, then **Start in production mode**, then Create.
3. Open the **Rules** tab. Delete everything in the box. Open the file `firestore.rules` from this folder, copy all of it, paste it in, and click **Publish**.

## Step 3. Turn on sign-in
1. Left menu: **Build > Authentication**, then **Get started**.
2. Choose **Email/Password**, switch **Enable** on, and click Save.

## Step 4. Connect the app to your database
1. Click the gear icon next to "Project Overview", then **Project settings**.
2. Scroll to **Your apps** and click the web icon `</>`. Name it `shop`. Do not tick Hosting. Click Register app.
3. You will see a block of settings (apiKey, authDomain, projectId and so on). Open the file `www/firebase-config.js` from this folder in Notepad. Replace each `PASTE_...` with the matching value. Keep the quotation marks. Save the file.

## Step 5. Build the APK (free, on GitHub)
1. Create a free account at https://github.com.
2. Click **New repository**. Name it `mini-market`. Choose **Private**. Create it.
3. Click **uploading an existing file**. Drag in everything inside this folder, including the hidden `.github` folder. Click **Commit changes**.
   If the `.github` folder will not upload by dragging, use **Add file > Create new file**, type `.github/workflows/build-apk.yml` as the name, and paste the contents of that file.
4. Click the **Actions** tab. Open **Build Android APK**. It starts by itself. If not, click **Run workflow**.
5. Wait 5 to 10 minutes until it shows a green tick. Open that run and download **mini-market-apk** at the bottom. Unzip it. Inside is `app-debug.apk`.

## Step 6. Install it on the phones
1. Send `app-debug.apk` to your phone (WhatsApp, Telegram, email or USB cable).
2. Tap the file. If Android asks, allow **Install unknown apps** for that app. Tap Install.
3. Open **Mini Market**.

## Step 7. First use
1. The first screen says "First time here". Enter your name, your email and a password. This makes **you** the owner. Do this before anyone else opens the app.
2. Go to **Shop > Cashiers**. Enter your cashier's name, an email and a password. Tap Add cashier.
3. On the cashier's phone, install the same APK and sign in with that email and password.
4. Add your products in **Stock**, or import an Excel/CSV file in **Shop**.
5. To bring over the data from the old web version: in the old page open Shop, tap **Full backup (JSON)**, send the file to your phone, then in the new app open Shop > **Restore a backup**.

## What each person can do
- **Owner:** everything. Prices, products, suppliers, reports, shop settings, cashiers.
- **Cashier:** sell, credit and payments, receive stock, count the till.

## Good to know
- Data lives online, so both phones see the same stock. The app keeps working without internet for a while and syncs when it reconnects.
- Forgot a password? On the sign-in screen tap **Forgot password**. A reset link is sent by email.
- Take a **Full backup** from the Shop tab every week and keep the file.
- To update the app later, replace `www/index.html`, upload it again, and run the build again.
