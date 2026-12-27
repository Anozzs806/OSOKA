# OSOKA

**Animated lyrics and ambient lighting for your Windows desktop.** Follow a song word by word, see the album cover, and control playback from behind your desktop icons. OSOKA uses Windows Media Controls and works with Spotify, Apple Music and supported browser sessions.

[**Get OSOKA 0.1.8 for Windows x64**](https://github.com/Anozzs806/OSOKA/releases/download/v0.1.8/OSOKA-0.1.8-win-x64.zip) · [Preview gallery](#preview-gallery) · [Build from source](#build-from-source) · [MIT license](LICENSE) · [♥ **Support me**](https://sociabuzz.com/anozzs/tribe)

![Album Stage in motion with an illustrated sunset sleeve, timed sample text and drifting edge lights](docs/previews/album-stage.webp)

## Preview gallery

| Album Stage | Style library |
| --- | --- |
| [![Album Stage in the launcher](docs/previews/album-panel.png)](docs/previews/album-panel.png) | [![Style gallery with animated type, a record and a butterfly](docs/previews/library.png)](docs/previews/library.png) |
| **Messages** | **Ambient lighting** |
| [![Messages with a Tokyo location card](docs/previews/map-panel.png)](docs/previews/map-panel.png) | [![Liquid edge effect and settings for color, glow and thickness](docs/previews/ambient.png)](docs/previews/ambient.png) |

These previews use generated artwork and sample text. Open a screenshot to see it at full size.

- Choose from **26 lyric styles** and **7 edge effects**. Save a separate layout, font and color scheme for each style.
- Keep the original wallpaper visible, use a solid background, or fill the desktop with album art. Lyrics and lighting can run independently.
- Play a track to look for synchronized lyrics on LRCLIB, or open a local LRC or Lyricsfile YAML file. Browser matches require a close duration match.

## Portable release

Open [Releases](https://github.com/Anozzs806/OSOKA/releases/tag/v0.1.8) to download the portable build for Windows 10 22H2 or Windows 11 (x64).

1. Extract **all** files from `OSOKA-0.1.8-win-x64.zip` to a writable folder. Keep the DLLs, locales and resources beside **OSOKA.exe**. This is an unsigned, installer-free build.
2. Run **OSOKA.exe**, then start music in Spotify, Apple Music, YouTube or YouTube Music. The player must publish a Windows media session. OSOKA does not need account credentials or a browser extension.
3. Open the music note in the upper right. Select **Automatic** to prioritize playing music and then the Windows current session. Pin a listed session to override this until restart. A disconnected pinned session waits for that source. Browsers may expose only one tab or reuse a session slot.
4. Hover over a style to animate it, then click to preview it. Navigate with the arrows or dots. **Use style** applies the selection. The heart saves a favorite locally. Escape closes an open menu or cancels the preview. **Layout** controls scale and placement. **Font** controls type and colors. The player adjusts lyric timing in 0.1-second steps. Positive values delay the words. Click the timing value to reset it.
5. **Wallpaper** is the default and sits behind desktop icons. **Fullscreen** is a separate, manual viewer. Click it or press Escape to return. Fullscreen is never restored on startup. Closing the panel leaves OSOKA in the tray. Choose **Quit OSOKA** to release the desktop.
6. In **Ambient**, choose Liquid (the previous OSOKA effect), Aurora, Comet, Waves, Spectrum, Ribbons or Minimal. Open **Motion and colors**. Choose **Music** for bass-reactive light, **Drift** for gentle movement or **Still** for fixed geometry. Select one to four colors. The two-color mix starts at 60/40. Choose a swatch and adjust hue, saturation and brightness. Editing a swatch switches to manual colors. The first swatch also sets the lyric highlight. Low-color or missing artwork uses the fallback palette. Adjust thickness and glow separately.
7. **Settings** offers **Transparent** (default), **Solid** or **Cover** backgrounds, a 0–100% dimmer, keep-awake during playback and startup at sign-in. **Screen** selects a monitor. **All displays** creates one wallpaper per monitor. The manual fullscreen viewer uses the primary display in this mode. Disable startup before moving the app.

## Style profiles

OSOKA is the new name of Rona. On first launch, if a legacy preferences file exists in `%APPDATA%\Rona`, OSOKA copies the saved appearance into independent profiles and imports the saved particle mask when available. The old folder is left untouched. Favorites, local lyric files, cache and startup registration stay with the old installation. Quit the old tray app before starting OSOKA and disable its startup entry if enabled.

Each of the 26 styles remembers its layout, font, colors, background, dimming, cursor effects, title preference and ambient appearance. Adjustments in a preview are saved to that style. **Use style** makes it active on the desktop. **Reset style** restores the displayed style's defaults. Source, timing offset, monitor, display mode, lyrics and light visibility, startup, wake behavior, low power and online lyric providers are shared.

## Launcher and preview

Open **Screen** to switch **Show lyrics** and **Ambient light** independently, choose a display or enter the manual fullscreen viewer. The switches are also available in the tray. Turning both off releases the desktop surfaces. Turning off lyrics stops automatic lookups for new tracks. The music note opens transport controls, source selection, system volume, timing and lyric imports. Its dot is green during playback, amber when paused and gray when disconnected.

All 26 styles have animated previews. A local sample runs in the launcher when no player is connected. **Test lyrics** starts the sample even with a paused track. **Back to song** returns to available timed lyrics. The expand button enlarges only the preview. Sample text and the gallery gradients stay inside the launcher. Open **Ambient** to see the edge effect in the preview.

### Album Stage and player sync

Open **Album Stage** in the **Now playing** category, preview it and select **Use style**. A square sleeve, track information and progress sit beside the current and neighboring lines. The active line fills word by word. The sleeve uses the player's thumbnail with a maximum long side of 512 pixels. A generated landscape fills the sleeve when artwork is missing. This theme uses an enlarged, dimmed cover when available. Turn off **Layout → Use cover as background** and leave **Background** set to **Transparent** to keep the Windows wallpaper visible. Open **Layout** to move the cover and its controls together using **Cover X** and **Cover Y**. **Lyrics X** and **Lyrics Y** move the lyrics separately. **Cover size** changes the artwork independently of text size. The stage constrains each group to the visible area. **Reset positions** restores both positions and the sleeve size.

Previous, play or pause, next and seek follow the current player's capabilities. In sample mode, the arrows jump between sample lines and transport controls affect only the sample. In manual fullscreen, click outside the controls or press Escape to exit. In wallpaper mode, single-click a button or a point on the seek bar over empty desktop space. The shell keeps its usual mouse behavior. Icons, other windows and drags take priority. If Windows cannot confirm empty space, use the launcher controls. In Album Stage the center button pauses the player and switches to **Play**. The sleeve, current line and progress stay on the desktop while the same track remains paused. Resume from the wallpaper when Windows exposes Play or Toggle. A missing session or a position at the end of the track clears the wallpaper. A source reporting Stop with a track still loaded may reset the position to zero.

The music note opens the player. **Connected** means the current track and the Windows playback timeline are linked. **Synced** means a timed lyric match is also loaded. The panel identifies the actual lyric source and distinguishes native word times from estimated ones. Timing corrections affect the lyrics independently of the playback position. The app uses the Spotify desktop media session for the title, artist, cover, duration and playback clock. The [Spotify public playback response](https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track) does not supply a synchronized lyric text stream. OSOKA uses local files, the local cache and LRCLIB for lyric text, with optional NetEase support.

**Automatic** also follows other desktop players when they expose a Windows Music session with a title and artist. Browser sessions still use the stricter video matching rules below. When no match is available, **Find lyrics** and **Open file** are available from the player. The launcher uses sample text only when disconnected or explicitly testing.

### Messages and performance

**Messages** and **Messages Visual** switch sides in groups of one to four lines and after long pauses. A deterministic shuffle keeps the same speakers when seeking. Recognized place names and map keywords add a small illustration with a moving route and destination pin. The local vocabulary is in `src/shared/messages.ts`. Some names are ambiguous and unlisted places can be missed. The route is decorative. No location permission, map service or geocoding is used.

For older hardware, enable **Settings → Low power mode**. This limits the continuous renderer to about 30 frames per second, lowers the resolution of selected shaders, limits the ambient buffer to a 1024-pixel long edge, samples the pointer less frequently and disables animated gallery hover. Actual frame rate depends on the GPU and display. All profiles defer gallery thumbnails until they approach the viewport, suspend the main preview when scrolled out of view and skip repeated artwork transfers to desktop processes.

### Cursor motion and personal images

The **Settings** button has two independent switches. They apply to the launcher preview, wallpaper and manual fullscreen.

- **Screen parallax** shifts the entire lyric scene slightly as you move the pointer. It starts off on new profiles.
- **Particle interaction** lets the pointer gently part particles in **Magnetic Rose**, **Record** and **Particle Image**. It starts on. Turn parallax off and leave particle interaction on for a stationary image that reacts only where you sweep. Words still follow song timing with both switches off.

Upgrading from 0.1.4 initializes both switches from the saved **Follow cursor** value. Subsequent changes are independent. Windows reduced motion disables both cursor effects and automatic sample playback. The wallpaper samples pointer positions locally for enabled effects. While the Album Stage controls are visible, a native helper also checks the primary mouse button within their bounds. It sends only a control number and seek fraction after confirming an empty desktop hit. OSOKA does not log pointer positions.

Choose **Settings → Choose image** or open **Particle Image** in the Magnetic category and press **Choose image**. Choose one PNG or JPEG up to 10 MB, 25 megapixels and 16,384 pixels per side. A transparent PNG with a distinct silhouette or a high-contrast drawing works best. The preview preserves the proportions and recreates the picture in particles using the highlight color. Select **Use style** to apply it. The butterfly is the built-in example.

**Replace image** updates the single saved picture, including the wallpaper if Particle Image is active. **Settings → Remove** restores the butterfly. Canceling or failing to import keeps the last saved picture. OSOKA stores only a 240 × 192 intensity map in `particle-mask.bin` under its local user data folder. This map can reveal the picture's shape. OSOKA does not keep the source path, original file or metadata, and does not upload the picture.

**Magnetic Rose** draws petals, leaves and a stem from original curves. **Record** uses rotating grooves. WebGL reveals words in ordered waves, limits the displacement from overlapping swipes and eases particles back into place in about half a second. A simpler canvas fallback shows the shape and words without scattering if WebGL is unavailable. The original audio and video are not included. **Codestyle** and **Codestyle Visual** type each word beside a cursor. **Branches**, **Web** and **Constellation** trace the current word with stems, strands and stars. **Butter** and **Silk** reveal words in time.

## Song changes

**Settings → Show title between songs** is on by default. OSOKA shows the title and artist once a new eligible song is identified, then moves them away from the first words. This does not delay the lyrics. The title can remain for up to 4.2 seconds while a match loads. It stays off when lyrics are disabled. Replaying or seeking within the same track does not announce a new song. Windows Media Controls reports the current track, so OSOKA cannot predict a queue entry in advance.

OSOKA passes each new track and its playback clock to the existing desktop renderer together. While the player continues to report playback, the renderer keeps the ambient edges active across the song boundary. It can hold the previous artwork for up to 1.5 seconds while waiting for the next cover. The Cover background fades into new artwork. Transparent mode keeps the Windows wallpaper visible.

**Ambient → Corner radius** adjusts the edge curvature from 0 to 160 logical pixels. The exact radius is capped at 8.5% of the shorter viewport dimension. At 0 px the edges meet at a square corner. **Fill corners** is on by default and keeps the physical tips lit even with rounded edges, low glow or segmented effects. Turn it off and raise the radius for open corners. The light follows the Windows work area, so a reserved taskbar remains clear.

## Desktop behavior

**Transparent** starts at 0% dimming, including when upgrading from a version that saved a background color. A transparent Chromium child window uses per-pixel alpha on the Windows desktop. Windows still paints the original wallpaper, including its monitor-specific fit, fill, slideshow and image settings. OSOKA never reads, copies, resizes or writes the wallpaper image. No replica is cached. A translucent black layer appears only when the dimmer is raised. Stroke and shadow separate lyrics from bright backgrounds. Cover uses centered, cropped artwork with the solid color as fallback. The preview uses a sample field for transparency. Manual fullscreen has its own backing.

Each display uses a separate renderer and a native helper. The helper locates the Explorer icon view and uses the WorkerW below it on classic shells or a child of Progman behind the icon view on raised desktops. The helper enables a layered child and validates its order before waking Chromium. These shell arrangements are undocumented and may change. Transparency depends on the Windows compositor and graphics driver. A third-party desktop host can interfere. Previous desktop validation used a single Windows 11 display. Windows 10 and physical multi-monitor configurations still need live validation. The wallpaper uses each monitor's Windows work area, so a taskbar which reserves space stays clear. An auto-hidden taskbar may temporarily cover the edge when revealed.

OSOKA never changes the configured Windows wallpaper. It removes its child windows when quitting. The controller recreates lost display processes after Explorer restarts and rebuilds surfaces on display changes. An attachment failure keeps the window hidden, displays an error and schedules a retry. No always-on-top fallback is used.

Album Stage keeps its paused wallpaper as described above. In other styles, a pause, stop or lost session immediately clears the entire desktop layer, including dimming, cover art and lighting. If Windows still reports playback at the predicted end, OSOKA allows up to 420 ms for the next track before clearing. Explicit pause, stop or session loss takes priority, so a player reporting a stop between tracks can still cause a gap. Unknown durations depend on the source reporting a stop. Outside Album Stage, OSOKA clears immediately on its own pause button and restores the display if the pause is declined or no confirmation arrives within 1.5 seconds. When pausing elsewhere, media session updates can lag behind the player. OSOKA releases the cleared window after one second of inactivity to avoid rebuilding it between tracks. A longer pause can therefore add a short startup delay on resume. Rendering stops on screen lock and full desktop coverage. Coverage is estimated from visible window rectangles per monitor. Unusual transparent, shaped or exclusive fullscreen windows may behave differently. The visible settings preview and manual viewer run independently. WebGL is needed for the fluid shader and lens distortion. A static light or flat word layout may be used if WebGL is unavailable.

## Media and privacy

- Play, pause, previous, next and seek are enabled according to Windows Media Controls. **System volume** changes the default Windows output device, not one app. The audio bridge uses only the render endpoint in shared WASAPI loopback mode. A 4096-point Hann-windowed FFT measures 16 bands from 26 Hz to 20 kHz, limited by the endpoint sample rate. Bass, midrange and treble use separate envelopes. Bass rises above an adaptive baseline trigger an impulse with a 180 ms cooldown. A damped spring shapes the bounce. The helper passes energy values locally without opening a microphone, storing recordings or transmitting samples. It reacts to all system sounds, including alerts. Protected playback may be silent in loopback.
- While paused, OSOKA cancels its animation frame loop, stops audio capture and releases the display wake request. Low-frequency session and endpoint checks continue.
- For desktop players, OSOKA first checks **Settings → Lyric sources → Open local lyrics folder** for `Artist - Title.lrc` or `Artist - Title.lyricsfile.yaml`, then the local cache, then LRCLIB. **Player → Open file** imports a UTF-8 LRC or Lyricsfile YAML file (up to 4 MiB, with .lrc, .yaml, .yml or .lyricsfile extension) for the active track, including browser sessions. Timed word data takes precedence. Ordinary line timing is subdivided heuristically. Text remains in its source language without romanization. A Lyricsfile needs a top-level `lines` list with numeric `start_ms`, optional `end_ms`, `text` and optional `words` containing the same timing fields and text. When a line has no start time, OSOKA uses its first timed word. YAML aliases are disabled.
- Online lookups send track metadata to LRCLIB. Optional NetEase word lookup is **off by default** and only applies to desktop players. **Find lyrics** submits the edited artist and title to LRCLIB for the current track. A manual search overrides automatic browser filtering.
- YouTube Music uses the artwork Windows supplies for the active track. OSOKA rechecks late or updated thumbnails and ignores images for previous tracks. Videos can expose a video thumbnail instead of the studio sleeve. The player shows **YouTube Music** when a site marker is available. Other sessions retain their browser label. A Windows Music session with separate artist and title fields can trigger automatic matching even with an empty album. Explicit video labels and artist channels are also recognized.
- **Different recording length** means a timed version has the same artist and title but differs by more than two seconds. Try the Song version in YouTube Music. To explicitly try a different edit, open **Find lyrics** and submit the artist and title. For a manual browser search only, OSOKA can retry without duration if the initial search finds nothing. Timing can drift between edits.
- Browser metadata is not a verified URL or content type. OSOKA checks music cues, removes common video labels, separates artist and title, rejects likely non-music or missing duration, and requires a normalized artist/title match with duration within two seconds for automatic browser lyrics. This deliberately misses some videos. No classifier can guarantee perfect results with Windows metadata alone.
- Portable refers to installation. Settings, local lyrics, cache and logs use the Electron user-data folder, normally `%APPDATA%\OSOKA`. These files are not part of the source archive.

## Build from source

Use 64-bit Windows, Node.js 24 with npm 11, Windows PowerShell 5.1, and .NET Framework 4.8 with its built-in x64 C# compiler. Internet access is required to install dependencies and download Electron. No .NET SDK or Visual Studio build tools are required.

```powershell
npm ci
npm run typecheck
npm test
npm run dev
```

Close the development app through the tray before packaging. The prebuild step compiles `resources/Loopback.cs` and `resources/Desktop.cs`. The media bridge uses the built-in Windows PowerShell executable. A system policy that blocks local scripts or executables may prevent media detection.

```powershell
npm run package
```

The unpacked app and ZIP are in `release/`. Run `npm run icons` only when regenerating the included icon. Use the source directory as the repository root. Do not add logs, downloaded lyrics, build output or local settings. Test lyric fixtures are synthetic.

## Verification

```powershell
npm run build
.\resources\Loopback.exe --test
.\resources\Loopback.exe --check-bands
.\resources\Desktop.exe --check-buttons
.\resources\Desktop.exe --probe-controls
.\node_modules\.bin\electron.cmd . --verify
.\node_modules\.bin\electron.cmd . --verify --live
.\node_modules\.bin\electron.cmd scripts/check-launcher.cjs
```

The offline build test verifies PNG and JPEG decoding, replacement, reload and rejection of invalid files with temporary generated images. The renderer test checks the panel and manual viewer in all 26 styles with synthetic timed text and checks all seven WebGL effect selections, corner pixels, and transparent centers with zero glow. The button check covers rectangle boundaries. The optional desktop probe counts exposed sample points without moving the pointer or issuing a click. The band check uses generated numeric samples without sending audio to speakers. Live verification adds read-only Windows session, source-switching, artwork and endpoint diagnostics. It does not change system volume or issue playback commands. Add `--check-browser-lyrics` to `--verify --live` to query LRCLIB for the active eligible browser session and log the match and render status without printing lyrics. Online lookup is disabled in verification by default.

The launcher check uses isolated windows, synthetic input and a separate test profile. It exercises preview, apply, keyboard cancellation, favorites, settings, two window sizes and the transparent wallpaper renderer. It checks Album Stage with generated artwork, transport IPC, independent placement, the lyric clock, map route movement, reduced ambient resolution, deferred thumbnail creation, all four cursor combinations, a synthetic image mask, replacement and removal, WebGL pointer recovery, title placement, a simulated song switch and first-word rendering. It checks that Album Stage retains the sleeve and Play control with a stationary clock during a pause. It also checks that pausing Messages, ending a track, disconnecting and running local tests while Messages is paused leave zero visible wallpaper pixels, then verifies that playback restores rendering. It checks all four corner pixels at three radii with zero glow and writes local captures under `release/launcher-check`. It does not attach windows to Explorer.

For a read-only report of shell layering and icon visibility while OSOKA runs, use `resources\Desktop.exe --inspect` in PowerShell. This report does not test dragging icons. A successful renderer test alone does not prove that Windows attached the wallpaper.

## Credits

OSOKA is an MIT fork of [darshanseenivasakumar/theaestheticslyrics](https://github.com/darshanseenivasakumar/theaestheticslyrics/tree/9a9a3b8b034b2fc9d56f7c57a1ea6b2ce277467b), based on commit `9a9a3b8`. It retains the Windows media bridge, timing, normalization, lyrics, palette and test foundations. Messages, Messages Visual, Lines, Slot Machine, Ship, Fisheye, Fisheye Visual and Visual come from the same fork, including its lens shader, word animations and Fluent icon mapping. OSOKA adds Album Stage, Wave, Ink, Neon, Cards, Orbit, Wall, Butter, Record, Magnetic Rose, Particle Image, Silk and Prism, its own interface, desktop hosting, transport controls, browser matching and WASAPI lighting.

The five additional word layouts, six additional edge effects and audio dynamics are Windows adaptations of [Song Ambient by Rachit Kothadia](https://github.com/rachitkothadia/song-ambient/tree/8eab7e42ff06b62c3be140ca093125f4ca6b6c7f). They use TypeScript, SVG, WebGL and WASAPI. The macOS app and its sample media are not bundled. Both upstream licenses are retained.

## License

[MIT](LICENSE) with the original upstream copyright retained. See [third-party notices](THIRD_PARTY_NOTICES.md). The portable folder uses `LICENSE.OSOKA.txt` and `THIRD_PARTY_NOTICES.txt` alongside Electron's license and Chromium notices. The downstream executable is named OSOKA.exe. Upstream product names in the unmodified notices refer to the original project.
