# A Little World for You ♡

A local, five-page birthday website made with HTML, CSS and JavaScript.

## Run locally
1. Extract the ZIP.
2. Open the `birthday_world` folder in VS Code.
3. Install the **Live Server** extension if you do not already have it.
4. Right-click `index.html` → **Open with Live Server**.

You can also open `index.html` directly in a browser. Live Server is recommended.

## Personalize the relationship quiz
Use the Admin studio to add, remove, and edit quiz questions and answers. The correct answer is selected from the answer list. Upload custom correct- and wrong-answer stickers there; the wrong sticker is shared across incorrect answers.

## Local admin studio
Open `admin.html` through the same local server as `index.html` to manage the site without editing source files. On first use, create an admin ID and password; the public birthday site itself never asks for a login. The studio can change welcome and final-note text, memory captions and photos, quiz questions, the birthday question, gift message, and background music.

The Page 2 gallery and flashback slideshow use the bundled photos in `assests/` by default, including on devices with no browser-local Admin Studio data. Background music defaults to `assests/song.mp3`; mobile browsers start it after the first user interaction to comply with autoplay restrictions. Keep this folder and its relative paths when publishing to GitHub Pages. You can still upload Page 2 photos, camera-roll slideshow photos, and an MP3 directly in Admin Studio; these uploads override the defaults in that browser only. Set the soundtrack's start and end points in Admin Studio to play just the section you want. Drag each photo preview and use its zoom slider to adjust how it fits its frame; the live preview shows the crop used on the site.

The final-note editor also has a **Flashback camera roll** section: add multiple photos for the animated strip, remove individual images, and choose one global speed—Fast, Gentle, or Slow—for the entire slideshow. Save changes to apply the selected speed. With no custom camera-roll photos, the strip reuses the four Page 2 memories and their bundled defaults.

If the admin login in a browser profile does not match, use **Reset admin login for this browser** on the login screen and create the credentials again. This resets only that browser's login; saved site edits and media are preserved.

Admin settings and uploaded media are stored in this browser using IndexedDB. They update the birthday site in this browser only and do not write files back to the project or publish changes to GitHub Pages. Keep using the same browser and site address to see them. This static, client-side admin login is only a convenience and is not secure against someone who can access the browser or project files.

## Publish with GitHub Pages (optional)
1. Create a GitHub repository.
2. Upload the contents of this folder (keep `index.html` at the repository root).
3. Open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for the Pages URL to appear.

Important: if you publish it, the photos and site files are public to anyone who has the URL (and potentially discoverable). Do not upload private or sensitive photos if that matters.

## Current included interactions
- Animated welcome page with pink dreamy styling.
- Five in-page chapters with smooth transitions: welcome, memories, games, birthday surprises, and a final birthday note.
- Responsive layouts and touch-friendly controls for phone portrait and landscape screens.
- Bundled memory photos served as static assets, with optional browser-local photo and music uploads managed in Admin Studio.
- Click-to-open photo memory cards.
- Catch-the-hearts game.
- Relationship quiz with editable sample questions.
- Escaping "Nope" button.
- Click-to-open gift surprise.
- Confetti effects and final birthday message.
