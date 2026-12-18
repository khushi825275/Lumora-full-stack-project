# LUMORA — The Memory Scrapbook

A React + Vite memory archive with a scrapbook surface and a small cosmic atmosphere. Photographs age while they are forgotten, the lightbox simulates a warm slide projector, and the restoration desk lets you clean and revive them.

## Run in VS Code

1. Install Node.js LTS from https://nodejs.org/
2. Open the `LUMORA_Memory_Universe` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run:

   ```bash
   npm install
   npm run dev
   ```

5. Open the local URL printed by Vite (usually http://localhost:5173).

## Features

- Scrapbook-style photo cards with paper texture, tape, handwritten-style notes, category filters, favourites, search, and editable captions.
- Decay engine: change the time scale and percentage clarity lost per simulated day.
- Temporal sorting: Fading fastest, Most forgotten, Oldest first, Newest first, and Recently opened.
- Projector lightbox: the image edges slowly brown and singe while the photo remains open. Adjust the heat rate in Decay Engine settings.
- Restoration desk: brush away a generated dust layer with a pointer/touch canvas, recover colour, or restore the photo to full clarity.
- Photo editing: brightness, saturation, contrast, warmth, and rotation controls.
- Memory editor: add a photo, title, date, location, category, note, tags, and favourite state.
- JSON archive export from the footer.
- Responsive layout for desktop, tablet, and mobile.

## Storage and privacy

The archive is stored in IndexedDB in the current browser profile. Uploaded photographs are resized and compressed in the browser before being saved. Nothing is uploaded to an application server. A localStorage fallback is used when IndexedDB is unavailable. Clearing browser site data removes the local archive. Use **Export archive** to save a JSON backup.

## Notes

The first launch includes a small set of clearly illustrative sample memories so the scrapbook and decay effects can be explored immediately. They can be edited or removed like any other memory. Photo URLs for these initial examples are remote Unsplash images; uploaded photos are stored locally.
