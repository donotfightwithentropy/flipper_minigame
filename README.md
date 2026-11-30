# Flipper One — Hello

A small pixel-art quest site for Flipper One: a retro intro dialogue with Flipper the dolphin, then an interactive lab where you search for parts, can open a safe, and assemble Flipper One. 8-bit sound effects and a lab ambience are included.

## Run locally

Everything is static and works offline (fonts and sounds are bundled). Serve the folder with any static server:

```
python3 -m http.server 8000
```

and open http://localhost:8000. Sounds load via `fetch`, so use a server rather than opening `index.html` from disk.

## Deploy to GitHub Pages

1. Push the contents of this folder to a repository.
2. Settings → Pages → Deploy from a branch → `main` / root.

## Structure

```
index.html          page markup
css/style.css       styles (1600×900 stage scaled to fit the window)
js/data.js          pixel data for the device and the dolphin frames
js/main.js          intro, lab scene, inventory, safe, assembly, finale, sound engine
assets/             lab art, animation frames, item pictures, sounds (mp3), fonts
```

## How to play

1. Press **START**, then **YEP** to enter the lab and **ACCEPT** the task.
2. Hover objects in the lab — interactive ones get an orange frame. **Need a hint?** gives a tip.
3. Find both processors. Optional: look at the safe, accept the additional task, find the key-card and unlock it.
4. Click **FLIPPER ONE is here** and put the CPU (left) and the MCU (right) into their sockets — drag items from the inventory or click item → socket.
5. Close the window to finish the story.

The 🔊 button in the top-right corner mutes all sound.

Font: Pixelify Sans, SIL Open Font License 1.1 (see `assets/fonts/OFL-LICENSE.txt`).
