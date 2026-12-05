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

## Shared admin studio
Admin changes are stored in Supabase and shared with all site visitors. Visitors can view the site; only an account granted the admin role can edit it. The Page 2 gallery and flashback slideshow use the bundled photos in `assests/` by default, and background music defaults to `assests/song.mp3`. Mobile browsers start the song after the first user interaction to comply with autoplay restrictions.

Before publishing the shared editor:
1. Run the SQL in `supabase-setup.sql` from your Supabase project's SQL Editor.
2. In Supabase Authentication, create the admin user, then run the admin-grant statement at the end of the SQL file using that user's email.
3. Keep the publishable key in `supabase-config.js`. It is intended for browser use; never put a `service_role` or secret key in this project. The SQL enables row-level security so visitors can read public site data but only authorized admins can change it.
4. Keep `assests/` and its relative paths when publishing to GitHub Pages.

Open `admin.html` to sign in with the authorized Supabase account. The studio can change text, memory captions and photos, quiz content, the birthday question, gift message, and background music. Uploaded files are shared through Supabase Storage. Realtime updates refresh other open site tabs. Set the soundtrack's start and end points in Admin Studio to play just the section you want. Drag each photo preview and use its zoom slider to adjust how it fits its frame.

The final-note editor also has a **Flashback camera roll** section: add multiple photos for the animated strip, remove individual images, and choose one global speed—Fast, Gentle, or Slow—for the entire slideshow. Save changes to apply the selected speed. With no custom camera-roll photos, the strip reuses the four Page 2 memories and their bundled defaults.

Admin accounts and site roles are managed in Supabase Authentication and the `site_admins` table, not by a browser-local password. The former IndexedDB/localStorage data is not automatically transferred; upload any local-only edits or media again after the Supabase setup is complete.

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
- Bundled memory photos and music served as static assets, with optional shared photo and music uploads managed in Admin Studio.
- Click-to-open photo memory cards.
- Catch-the-hearts game.
- Relationship quiz with editable sample questions.
- Escaping "Nope" button.
- Click-to-open gift surprise.
- Confetti effects and final birthday message.
