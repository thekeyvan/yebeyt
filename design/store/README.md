# App Store screenshots

The iPhone 6.9" set (1320×2868) for the 2.0 listing. The ten screens, their Persian lines and small lines are in `docs/app-store.md`, section «Screenshots».

    python3 -I design/canvas/shoot_store.py              # all ten
    python3 -I design/canvas/shoot_store.py --only 3     # one screen (repeat --only for more)
    python3 -I design/canvas/shoot_store.py --keep       # keep the simulator yb-store

The script builds the Debug app (in `design/store/.dd`, gitignored, so the next run is quick), makes its own simulator `yb-store` (iPhone 17 Pro Max, light, status bar 9:41), opens each screen with the debug launch arguments listed in `SHOTS` at the top of the script, takes the screenshot, draws the frame with headless Chrome (the line, the small line and the screen in a rounded phone, colours and fonts from the tokens) and deletes the simulator. Edit `SHOTS` to change a caption or the arguments of a screen.

- `iphone-6.9/NN-name.png`: the finished screenshots, RGB without alpha, exactly 1320×2868. Upload these.
- `raw/NN-name.png`: the simulator's own screenshots they are made from (gitignored).
