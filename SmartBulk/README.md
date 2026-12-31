# SmartBulk 1.0
A local-first, dark-mode nutrition and meal-planning PWA. Complete source code, no framework, no account, no subscription, no ESP32.

## 1. Start on your Windows computer

1. Extract this ZIP. Inside it is the folder **SmartBulk**. Keep your existing lesson project as a separate backup.
2. Open VS Code → File → Open Folder → select **SmartBulk** (the folder that contains index.html).
3. If you have not installed it, install the VS Code **Live Server** extension by Ritwick Dey.
4. Right-click index.html → Open with Live Server. A URL similar to http://127.0.0.1:5500/index.html opens. Do not double-click the HTML file: JavaScript modules and service workers need an HTTP/HTTPS origin.
5. Press F12 → Console. The page should open with no uncaught errors. Press Ctrl+Shift+M and select an iPhone viewport to check the layout.
6. For an alternative server, if Python is installed, open the folder in a terminal and run `python -m http.server 8000`, then open http://localhost:8000. Use the same address/port every time because storage depends on origin.

No npm installation, API key, build command or paid server is needed to run the application. The optional tests use Node.js but the actual app does not.

## 2. How to use every screen

- **Today**: choose a date; add foods to Breakfast/Lunch/Dinner/Snacks, edit portions, delete individual entries, see all seven nutrient totals, optionally record water, and mark a day reviewed when your record is complete. Copy yesterday appends its entries (confirmation is required).
- **Plan**: the starter plan includes your rice/chicken/lentil meal (420 g/150 g/250 g at lunch), editable amounts, breakfast and other meal ideas. Values are example portions, not dietary instructions. Adjust quantities; add/remove ingredients and meals; save a copy as a reusable template; reuse templates; make a grocery list; log the entire adjusted meal when you eat it. Planned food never counts until logged. Logging repeatedly adds repeated servings, so check the diary.
- **Add**: search the preloaded and saved local foods; log by grams or serving count; manually enter a nutrition label; search USDA online; look up packaged food using UPC/EAN digits; create a homemade recipe; scan a nutrition label photo. A source label is displayed and you must review imported values. Saved foods are editable; changing one does not rewrite past diary entries.
- **Progress**: monthly achievement calendar, historical dates, 7-day nutrition history, weight history, 14-day weight chart, and current/prior 7-day averages calculated only from days with weigh-ins. Select a calendar date and tap Open diary. A completed day is "targets reached" when both calorie and protein goals have been reached and neither has missing data. In-progress and reviewed-but-not-met days are different. Targets are personal, not medical advice.
- **Profile**: customize goals and mode, optional weight target and water reference. Changing mode does not prescribe a new diet or auto-adjust goals. Day-level target snapshots preserve historical comparisons; there is an explicit checkbox to also update today's snapshot. Export/import JSON backups. Request persistent storage (the browser may deny it). Configure a free USDA key.

## 3. Learn the code instead of memorizing it

SmartBulk is a single-page app. The website files are entirely static. There is no backend.

    SmartBulk/
      index.html               App shell and navigation
      css/style.css            Mobile-first dark interface
      js/model.js              Nutrition calculations, initial foods, dates, goal logic
      js/db.js                 IndexedDB read/write functions
      js/app.js                Screen rendering, events, forms and app state
      js/search.js             USDA and Open Food Facts requests
      js/scanner.js            Free OCR and conservative nutrition-label parser
      assets/icon-192.png      Home-screen icon
      assets/icon-512.png      Large PWA icon
      manifest.webmanifest     Installable app metadata
      sw.js                    Service worker for offline core app
      .nojekyll                Serve static files on GitHub Pages
      tests/model.test.js      Automated model tests
      package.json             Optional test command
      README.md                This guide

Read these chunks in order.

### A. HTML and CSS
Open index.html. Find the main element with id="view", then the bottom nav. Each button has a data-act and sometimes a data-page value. The main area is replaced when JavaScript renders a page. Search css/style.css for :root. Change --red to your preferred accent; save and reload. The conic-gradient in .ring uses a custom --p property set by JavaScript. Media queries support compact and wide screens, and safe-area insets avoid the iPhone home indicator.

### B. The nutrition engine
Open js/model.js and read NUTRIENTS, scaleFood, sumNutrition and makeEntry.
- Each food stores nutrient values per a base serving and the base weight in grams (if known).
- If the label says 120 calories per 30 g, logging 60 g multiplies all nutrients by 60/30 = 2, producing 240 calories.
- Logging 2 servings uses the same multiplier. Sodium remains in mg; other macros are g. A blank value is null, not zero.
- Daily totals sum the individual calculated nutrient snapshots. Unknown quantities are flagged with +. This means a label missing fiber does not silently imply zero fiber.
- makeEntry copies the food as it existed when consumed. If you later edit the food's nutritional information, previous logs remain unchanged.

Try changing the rice test in tests/model.test.js. If you have Node.js, run `npm test` in the SmartBulk folder. No npm install is needed.

### C. Database
Open js/db.js. IndexedDB.open creates SmartBulkFinal, with a single store named state. A state object contains foods, templates, daily plans, logs, weigh-ins and settings. The snapshot is saved with a read-write transaction. The UI uses async/await and saving is queued so edits are written in order.

In Edge/Chrome DevTools: Application → IndexedDB → SmartBulkFinal → state → main. Do not edit it directly. If you clear the site data, it will be deleted.

This uses a separate database from your earlier SmartBulkDB and localStorage lessons. Old prototype data is not migrated automatically. You can re-enter it; keep an export/backup of any valuable earlier records.

### D. UI and app state
Open js/app.js. Find:
- renderToday(), renderPlan(), renderAdd(), renderProgress(), renderProfile(): each returns HTML for one screen.
- render(): puts that screen in the view. User-entered strings are escaped by H() before becoming HTML.
- action(): one click handler routes buttons using data-act. Forms are handled by a shared submit listener.
- ensureDay(): creates that date's plan copy and snapshots the current targets.
- commit(): queues a real database write and refreshes the display.

Try adding a new starter food in initialState() in model.js. Because the starter data seeds only an empty database, existing installations won't show it automatically. Use Manual entry for your current install. Do not delete data just to add a food.

### E. Nutrition label OCR
Open js/scanner.js. Recognize() creates a Tesseract worker; it downloads freely available code, WASM and language data, then analyzes the photo on your device. parseLabel() matches common US label lines. The parser is deliberately conservative: unusual labels, multi-column panels, OCR errors, non-English labels, or amounts expressed with less-than signs may need manual correction. The user must review the serving size and every field. The scanner reads printed labels, not ordinary meal photos. Photo is not uploaded to an AI server; it is not retained in the food record. Loading dependencies needs internet. No paid AI or key.

To test without OCR downloads, paste this in the scanner's text field and tap Review extracted nutrition:

    Serving size 30 g
    Calories 120
    Total Fat 4g
    Sodium 80mg
    Total Carbohydrate 18g
    Dietary Fiber 2g
    Total Sugars 3g
    Protein 5g

It should populate all seven values. Enter a name, review, save and log 60 g; the entry should show 240 kcal and 10 g protein.

### F. Food lookups
Open js/search.js. fetch() calls USDA FoodData Central and Open Food Facts using browser requests. The USDA demo key can be rate-limited. Obtain a free personal key from https://fdc.nal.usda.gov/api-key-signup and enter it in Profile (stored locally; excluded from exported backups). Do not paste personal keys into public repository source. UPC/EAN lookup uses Open Food Facts; manually type digits, especially on iPhone where native BarcodeDetector camera/photo support varies. Online services can be unavailable or blocked by CORS/network and are not guaranteed to contain every brand. Offline saved search and manual entry remain available. Always confirm serving and nutrients before saving.

## 4. Local testing checklist

The automated pure-function tests cover the nutrition math, serving units, missing values, dates, goals, weekly averages, backup validation and label parser. Run `npm test` if Node.js is available.

The following manual browser tests should be completed before publishing:
1. Log 150 g cooked chicken breast; expect 247.5 kcal, 46.5 g protein. Refresh; it should remain.
2. Edit to 200 g; expect 330 kcal, 62 g protein. Delete; totals should return to zero if it's the only entry.
3. Plan lunch (420 g rice, 150 g chicken, 250 g lentil soup): expected ~993.5 kcal using starter estimates. Change rice to 400 g: expect 967.5 kcal. Log once; compare totals.
4. Save that meal as a named reusable template. Move to another date, use template, adjust it and log. The template and old diary should not change.
5. Create a saved food with 120 kcal/30 g; log 60 g and check 240 kcal. Try leaving sodium blank; dashboard shows incomplete sodium.
6. Search locally; try USDA and barcode lookup while online. Try the real label camera photo and test the text example above.
7. Complete a logged day and verify its calendar status; select it to reopen history. Log two weights on different days; check weekly average. Test the previous-month controls.
8. Export a backup. Open a separate browser profile, load SmartBulk, restore the JSON, and compare records. Import malformed JSON and confirm existing data stays unchanged.
9. In DevTools Application → Service Workers, ensure worker is activated. Reload online once and then switch Network to Offline and reload: diary, plan and saved foods should still work. Online search/first OCR will not.
10. Repeat on the actual iPhone. Test Safari camera upload and installed icon, including adding food while offline. iOS storage is not guaranteed forever, so back up.

## 5. Host the final app for free with GitHub Pages
1. Sign in at https://github.com and make a new **public** repository called smartbulk. Use public because the free Pages tier supports public repositories. Only app source files belong in public GitHub — never nutrition logs, private backups, photos or secret keys.
2. In the repository, click Add file → Upload files. Drag the contents of the SmartBulk folder (index.html, css/, js/, assets/, manifest.webmanifest, sw.js, package.json, tests/ and README.md, plus .nojekyll if your file picker shows it). Do not upload the ZIP by itself or a folder nested one level too deep. Commit changes.
3. Go to Settings → Pages. In Build and deployment, select Deploy from a branch. Choose main and /(root), then Save. If the first branch has another name, select that branch.
4. Wait for the deployment to complete. The Pages settings show the exact website URL, usually https://YOUR-USERNAME.github.io/smartbulk/. Open that live address and confirm your app loads. Use HTTPS, required for service workers.
5. After changing source files, upload/commit the revised files. If changes affect JS/CSS/offline assets, bump CACHE in sw.js (e.g. smartbulk-shell-v2) so the previous service-worker cache is removed. Wait for deployment, close/reopen the app and reload as needed.
6. The browser storage on localhost is separate from the hosted site. To transfer data, export from localhost, then restore into the hosted app. Exported backups contain personal data; store them privately.

GitHub official guide: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
Deployment settings: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 6. Install on iPhone
1. Open the exact HTTPS GitHub Pages site in **Safari** on iPhone.
2. Tap Share (or Page Menu → Share), scroll to Add to Home Screen.
3. Enable Open as Web App if offered. Tap Add.
4. Launch the SmartBulk icon. Go online once to cache the app shell before going offline.
5. If you logged food on the computer, export the backup from that browser. Transfer the JSON privately through AirDrop/iCloud Files or another trusted method, then use Profile → Restore backup in the installed iPhone app. Safari and installed web app storage may be separate depending on iOS behavior; export/import into the exact app you plan to use.

Apple guide: https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios

## 7. Limitations and next steps
- Core app, nutrition math, meal planning, local diary, calendar, weight, recipes, groceries, backup, mobile navigation and offline shell are implemented. No hardware is included.
- Starter nutrition estimates are approximate; personalize lentil soup via recipe calculator and packaged foods using labels. Sodium is mg, sugar is total sugar (not added sugar).
- This is a single-device local app: no accounts, cloud synchronization or automatic cross-device backup. Browser eviction, private browsing and clearing website data may lose records; backups are essential. Use one tab at a time to avoid concurrent edits overwriting each other.
- No paid AI APIs. OCR is text recognition, not food image recognition; the first run may download several large assets. Service/API availability, browser CORS, OCR accuracy and iOS camera/installation need live testing. Camera barcode reading depends on browser support; manual barcode entry remains available.
- The project intentionally does not include automatic food recommendations, progress photographs or gamified streaks. These are optional future enhancements, not necessary for the requested core tracker. Calendar and weight history are already included.
- Goals are user-controlled references, not a diet prescription. The calendar reports logged data, not a health judgement.
- A public GitHub Pages site is accessible to others but their local database is separate. Only files you publish are public.
- The automated tests passed locally. A full live browser test was attempted but the execution environment did not have an operational Chromium binary. Real browser behavior and network features still need the manual checklist above.
