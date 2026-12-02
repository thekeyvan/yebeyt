"""The App Store screenshots (iPhone 6.9", 1320x2868) into design/store/iphone-6.9/.

    python3 -I design/canvas/shoot_store.py            all ten
    python3 -I design/canvas/shoot_store.py --only 3   only screen 3 (also --only 3 --only 7)
    python3 -I design/canvas/shoot_store.py --frame-only   draw the frames again from design/store/raw (no build, no simulator)
    python3 -I design/canvas/shoot_store.py --keep     keep the simulator "yb-store" (delete it with `xcrun simctl delete yb-store`)

Builds the Debug app once for a private simulator ("yb-store", an iPhone 17 Pro Max with the clean 9:41 status bar, light mode), opens each
screen with the debug launch arguments of SHOTS, takes the raw screenshot (design/store/raw/NN-name.png), and draws the frame with headless Chrome:
the Persian line and the small line of docs/app-store.md (section Screenshots) over the screen, in the app's sticker look from
packages/tokens/tokens.json. The result is flattened to RGB (no alpha). Needs Xcode, xcodegen and Chrome."""
import json, os, re, shutil, struct, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
STORE = os.path.join(ROOT, "design", "store")
RAW = os.path.join(STORE, "raw")
OUT = os.path.join(STORE, "iphone-6.9")
FONTS = os.path.join(ROOT, "assets", "fonts") + "/"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SIM, DEVICE, BUNDLE = "yb-store", "iPhone 17 Pro Max", "com.yebeyt.app"
W, H = 1320, 2868
PAD = 150  # Chrome's picture is as tall as its window, and sips cuts only from the middle (it ignores an offset): the frame sits PAD px down in a window 2 * PAD taller
T = json.load(open(os.path.join(ROOT, "packages", "tokens", "tokens.json")))["colors"]

# number, file, line, small line, background, text colour on it, launch arguments (after -beytFresh 1)
SHOTS = [
    (1, "01-fal", "فال حافظ بگیر", "نیت کن، نگه دار، دیوان باز می‌شه", "lapis", "white", ["-beytRoute", "fal-result", "-beytFalPoem", "255"]),
    (2, "02-home", "هر روز یه بیت تازه", "نگهش دار تو دیوانت یا برو بعدی", "amber", "ink", ["-beytTab", "home", "-beytSignedIn", "1"]),
    (3, "03-jigsaw", "با شعر بازی کن", "۹ بازی، از جورچین بیت تا حدس شاعر", "fire", "white", ["-beytRoute", "jigsaw", "-beytPlay", "2"]),
    (4, "04-mosh", "با دوستات مشاعره کن", "نوبتی، با حرف آخر بیت", "green", "ink", ["-beytRoute", "mosh", "-beytSignedIn", "1"]),
    (5, "05-reader", "بخون و گوش کن", "کل غزل، با خوانش همراه متن", "magenta", "white",
     ["-beytRoute", "poem:/hafez/ghazal/sh3", "-beytCouplet", "0", "-beytMode", "scroll"]),
    (6, "06-library", "۴۸ شاعر، ۹۹ کتاب", "حافظ، سعدی، مولانا، خیام، فردوسی…", "lapis", "white", ["-beytRoute", "library"]),
    (7, "07-daily", "معمای امروز", "کلمه‌ی گم‌شده‌ی بیت رو پیدا کن", "amber", "ink", ["-beytRoute", "daily", "-beytPlay", "1"]),
    (8, "08-fal-pair", "فال دونفره", "با یه دوست با هم فال بگیرین", "fire", "white",
     ["-beytRoute", "fal-pair", "-beytSignedIn", "1", "-beytFalHold", "100"]),
    (9, "09-chat", "بیت بفرست", "پیام بده و دیوان مشترک بساز", "green", "ink", ["-beytRoute", "chat:sara.ghazal", "-beytSignedIn", "1"]),
    (10, "10-divan", "دیوان خودت", "بیت‌هایی که دوست داری، یه جا", "magenta", "white", ["-beytRoute", "divan", "-beytSeedDivan", "1"]),
]
SETTLE = 9  # seconds the screen gets before the picture


def run(*cmd, check=True, **kw):
    return subprocess.run(cmd, check=check, capture_output=True, text=True, **kw)


def build():
    print("building the Debug app …")
    run("xcodegen", "generate", cwd=os.path.join(ROOT, "apps", "ios"))
    dd = os.environ.get("YB_STORE_DD", os.path.join(STORE, ".dd"))  # kept between runs, so the next build is quick
    r = run("xcodebuild", "build", "-project", os.path.join(ROOT, "apps", "ios", "Yebeyt.xcodeproj"), "-scheme", "Yebeyt", "-configuration", "Debug",
            "-destination", "generic/platform=iOS Simulator", "-derivedDataPath", dd, check=False)
    app = os.path.join(dd, "Build", "Products", "Debug-iphonesimulator", "Yebeyt.app")
    if r.returncode or not os.path.isdir(app):
        sys.exit("build failed:\n" + r.stdout[-3000:] + r.stderr[-2000:])
    return app


def make_sim():
    for line in run("xcrun", "simctl", "list", "devices").stdout.splitlines():  # a leftover of an earlier run
        m = re.search(rf"\b{SIM} \(([0-9A-F-]{{36}})\)", line)
        if m:
            run("xcrun", "simctl", "shutdown", m.group(1), check=False)
            run("xcrun", "simctl", "delete", m.group(1), check=False)
    return run("xcrun", "simctl", "create", SIM, DEVICE).stdout.strip()


def setup_sim(udid):
    run("xcrun", "simctl", "boot", udid)
    run("xcrun", "simctl", "bootstatus", udid, "-b")
    run("xcrun", "simctl", "ui", udid, "appearance", "light")
    run("xcrun", "simctl", "status_bar", udid, "override", "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100",
        "--cellularBars", "4", "--wifiBars", "3", "--dataNetwork", "wifi")


def raw_shot(udid, shot):
    n, name, args = shot[0], shot[1], shot[6]
    run("xcrun", "simctl", "terminate", udid, BUNDLE, check=False)
    run("xcrun", "simctl", "launch", udid, BUNDLE, "-beytFresh", "1", *args)
    time.sleep(SETTLE)
    path = os.path.join(RAW, f"{name}.png")
    run("xcrun", "simctl", "io", udid, "screenshot", "--type=png", path)
    print(f"  {n:>2} {name}: {' '.join(args)}")
    return path


def font(family, file):
    return f'@font-face {{ font-family: "{family}"; src: url("file://{FONTS}{file}"); }}'


def frame_html(shot, raw):
    _, _, line, small, bg, fg, _ = shot
    pw, border = 1000, 16
    ph = round(pw * H / W)
    return f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
{font("Lalezar", "Lalezar-Regular.ttf")} {font("Vazirmatn", "Vazirmatn.ttf")}
html {{ background-color: {T[bg]}; }}
html, body {{ margin: 0; overflow: hidden; }}
#f {{ position: absolute; left: 0; top: {PAD}px; width: {W}px; height: {H}px; overflow: hidden; background-color: {T[bg]}; background-image: radial-gradient(rgba(20,17,43,0.16) 3px, transparent 3.4px); background-size: 54px 54px;
  font-family: Vazirmatn, sans-serif; text-align: center; }}
h1 {{ position: absolute; top: 96px; left: 0; right: 0; margin: 0; white-space: nowrap; font: 400 196px/1.15 Lalezar, sans-serif; color: {T[fg]}; }}
.small {{ position: absolute; top: 352px; left: 0; right: 0; display: flex; justify-content: center; }}
.small span {{ background: {T["white"]}; color: {T["ink"]}; border: 5px solid {T["ink"]}; border-radius: 999px; padding: 16px 52px 22px; font-size: 58px; font-weight: 800;
  box-shadow: 0 3px 10px rgba(20,17,43,0.25); transform: rotate(-1.5deg); white-space: nowrap; }}
.phone {{ position: absolute; top: 560px; left: {(W - pw) // 2 - border}px; width: {pw + 2 * border}px; height: {ph + 2 * border}px; box-sizing: border-box;
  border: {border}px solid {T["ink"]}; border-radius: 120px; background: {T["ink"]}; overflow: hidden; box-shadow: 0 40px 80px rgba(20,17,43,0.35); }}
.phone img {{ width: {pw}px; height: {ph}px; display: block; border-radius: 104px; }}
</style></head><body><div id="f"><h1>{line}</h1><div class="small"><span>{small}</span></div>
<div class="phone"><img src="file://{raw}" alt=""></div></div>
<script>document.fonts.ready.then(() => {{ const h = document.querySelector("h1"), r = document.createRange(); r.selectNodeContents(h);
  const w = r.getBoundingClientRect().width; if (w > 1200) h.style.fontSize = Math.floor(196 * 1200 / w) + "px"; }});</script></body></html>"""


def pixels(path, points):
    """Colours (r, g, b) at the (x, y) points of an image, read from a BMP that sips makes (stdlib only)."""
    bmp = path + ".bmp"
    run("sips", "-s", "format", "bmp", path, "--out", bmp)
    d = open(bmp, "rb").read()
    os.remove(bmp)
    off, w, h, bpp = struct.unpack_from("<I", d, 10)[0], *struct.unpack_from("<ii", d, 18), struct.unpack_from("<H", d, 28)[0]
    step, row = bpp // 8, (w * bpp // 8 + 3) // 4 * 4
    out = []
    for x, y in points:
        i = off + (h - 1 - y if h > 0 else y) * row + x * step
        out.append((d[i + 2], d[i + 1], d[i]))
    return out


def check_picture(path, bg):
    """Exactly W x H, no alpha, and the corners and the edge columns of the bottom rows are the background (the strip bug of Chrome's short viewport)."""
    info = run("sips", "-g", "hasAlpha", "-g", "pixelWidth", "-g", "pixelHeight", path).stdout.split()
    wh = (int(info[info.index("pixelWidth:") + 1]), int(info[info.index("pixelHeight:") + 1]))
    if wh != (W, H):
        return f"size {wh[0]}x{wh[1]}"
    if info[info.index("hasAlpha:") + 1] == "yes":
        return "has alpha"
    want = tuple(int(bg[i:i + 2], 16) for i in (1, 3, 5))
    points = [(x, y) for y in (0, H - 1, H - 10, H - 100) for x in (2, W - 3)]
    bad = [p for p, c in zip(points, pixels(path, points)) if c != want]
    return f"not the background at {bad}" if bad else None


def frame(shot, raw, tmp):
    name, bg = shot[1], T[shot[4]]
    page, png, cut = os.path.join(tmp, f"{name}.html"), os.path.join(tmp, f"{name}.png"), os.path.join(tmp, f"{name}-cut.png")
    dest = os.path.join(OUT, f"{name}.png")
    if not os.path.exists(raw):
        sys.exit(f"{name}: no raw screenshot at {os.path.relpath(raw, ROOT)} (raw/ is not committed: run without --frame-only)")
    open(page, "w", encoding="utf-8").write(frame_html(shot, raw))
    why = "no try"
    for _ in range(3):  # headless Chrome sometimes exits with an error and no picture
        if os.path.exists(png):
            os.remove(png)
        # Chrome's viewport is shorter than --window-size (by about 87 px), so the window is taller and the picture cut to W x H around the frame
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=4000",
                        "--force-device-scale-factor=1", f"--window-size={W},{H + 2 * PAD}", f"--screenshot={png}", "file://" + page], capture_output=True, text=True, timeout=300)
        if not os.path.exists(png):
            why = "Chrome made no picture"
            continue
        run("sips", "--cropToHeightWidth", str(H), str(W), png, "--out", cut)
        if "hasAlpha: yes" in run("sips", "-g", "hasAlpha", cut).stdout:  # RGBA to RGB without losing quality: through a 24-bit BMP
            run("sips", "-s", "format", "bmp", cut, "--out", cut + ".bmp")
            run("sips", "-s", "format", "png", cut + ".bmp", "--out", cut)
            os.remove(cut + ".bmp")
        why = check_picture(cut, bg)
        if not why:
            break
    if why:  # the picture in design/store stays as it was
        sys.exit(f"{name}: {why}")
    shutil.move(cut, dest)
    print(f"  -> {os.path.relpath(dest, ROOT)} {os.path.getsize(dest) / 1e6:.1f} MB, {W}x{H}, RGB, edges are the background")


def main():
    args = sys.argv[1:]
    only, i = set(), 0
    while i < len(args):
        if args[i] == "--only":
            if i + 1 >= len(args) or not args[i + 1].isdigit() or not any(s[0] == int(args[i + 1]) for s in SHOTS):
                sys.exit("--only wants a screen number from 1 to 10")
            only.add(int(args[i + 1]))
            i += 1
        i += 1
    shots = [s for s in SHOTS if not only or s[0] in only]
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        if "--frame-only" in args:  # draw the frames again from the raw shots already taken
            for shot in shots:
                frame(shot, os.path.join(RAW, f"{shot[1]}.png"), tmp)
            return
        app = build()
        udid = make_sim()
        try:
            setup_sim(udid)
            run("xcrun", "simctl", "install", udid, app)
            print("taking the screens …")
            for shot in shots:
                frame(shot, raw_shot(udid, shot), tmp)
        finally:
            if "--keep" not in args:
                run("xcrun", "simctl", "shutdown", udid, check=False)
                run("xcrun", "simctl", "delete", udid, check=False)
                print("simulator deleted")


if __name__ == "__main__":
    main()
