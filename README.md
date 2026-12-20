<p align="center">
  <img src="res/drawable-nodpi/jack.png" width="180" alt="Samurai Jack">
</p>

<h1 align="center">Samurai Jack · Code of the Samurai HD</h1>
<p align="center"><strong>An unofficial Android port of the classic Flash action game</strong></p>
<p align="center">v0.2.1 &nbsp; · &nbsp; Android 9+ &nbsp; · &nbsp; Offline &nbsp; · &nbsp; Touch controls &nbsp; · &nbsp; Phones and foldables</p>

<p align="center">
  <a href="https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/releases"><img src="https://raw.githubusercontent.com/finalfade1/samurai-jack-code-of-the-samurai-android/apk-stats/downloads.svg" height="26" alt="APK downloads across public releases"></a>
</p>

<p align="center">
  <a href="https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/releases/download/v0.2.1/Samurai-Jack-HD-v0.2.1.apk"><img src="docs/download.svg" alt="Download the Android APK, 12.0 MB" width="238"></a>
  &nbsp;
  <a href="https://ko-fi.com/finalfade1"><img src="docs/coffee.svg" alt="Buy FinalFade1 a coffee on Ko-fi" width="184"></a>
</p>
<p align="center">
  <a href="https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/releases/tag/v0.2.1">Release notes</a> &nbsp; · &nbsp;
  <a href="docs/gameplay.mp4">Watch 9 seconds of gameplay</a> &nbsp; · &nbsp;
  <a href="docs/BUILD.md">Build and verify</a> &nbsp; · &nbsp;
  <a href="https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/issues/new/choose">Report a bug</a>
</p>

<p align="center">
  <img src="docs/title.png" width="32%" alt="Code of the Samurai title screen">
  <img src="docs/jump.png" width="32%" alt="Jack jumps and attacks in the lava cave">
  <img src="docs/guard.png" width="32%" alt="Jack uses the Justice shield">
</p>

Jump over lava, cut through Aku’s forces, and unlock six secret weapons. Hold a direction with your left thumb and slide from **Jump** to **Attack** with your right for a midair strike.

## Install and play

1. Download [Samurai-Jack-HD-v0.2.1.apk](https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/releases/download/v0.2.1/Samurai-Jack-HD-v0.2.1.apk) on a device running Android 9 or newer. Keep Android System WebView up to date.
2. Open the APK. If prompted, allow installation from the browser or file manager you used. Tap **Install** or **Update** for a previous FinalFade1 build.
3. Open **Samurai Jack HD** and tap **Play** on the title screen. Choose **Play** again, then tap **Play** below the instructions.

The APK includes the game and player. You can play offline without a separate Flash installation or game file. Sound and graphics settings carry over between sessions. Restarting or closing the game can end your current run.

## Touch controls

| Action | Gesture |
| --- | --- |
| Move or crouch | Hold left or right on the pad. Slide down to crouch. |
| Jump | Tap **Jump** while holding a direction to jump forward. |
| Sword attack | Tap **Attack** on the ground or slide from **Jump** to **Attack** in the air. |
| Secret weapon | Tap the throwing star, choose an unlocked power, then tap or hold the numbered button beside **Attack**. |
| Pause | Tap **Ⅱ** or use Android Back to open graphics, sound, weapons, controls, and restart options. |

<details>
<summary>Try the Justice shield</summary>

Tap **Play** on the title screen, choose **Enter Code**, and tap the red field. Enter `justice`, tap **Submit**, then **Next**. In the level, open the throwing star menu, choose **Justice**, and hold **1** to guard. Choosing a locked power does not unlock it.

</details>

## What changed in HD

Jack’s outline comes from vector shapes. The cave behind him is a compressed image. In v0.2.1 the renderer also reconstructs the background edges and keeps the result in memory as you move. Open **Pause → Graphics** during a level to see the render size and active background texture. Switch presets without restarting the level.

[![First cave in HD before and after background reconstruction](docs/backgrounds.png)](docs/backgrounds.png)

*Same area of the first level in HD. Open the image to compare the chains and cliff edges at full size.*

| Preset | First cave texture on the test renderer | Best for |
| --- | ---: | --- |
| Original | 1,540 × 798 | Lower power use |
| HD (default) | 4,620 × 2,394 | Everyday play |
| Ultra | 6,160 × 3,192 | Maximum edge detail on faster devices |

The texture covers the whole map. The phone shows one section at a time. GPU limits can reduce the texture size. If the phone gets hot or the action slows down, switch to HD or Original.

<details>
<summary>See the unfolded layout and graphics menu</summary>
<p align="center">
  <img src="docs/hd-fold.png" width="46%" alt="Unfolded layout with touch controls beneath the game">
  <img src="docs/texture-details.png" width="46%" alt="Graphics menu showing Ultra and its active texture size">
</p>
</details>

## About the port

FinalFade1 built this fan project with AI assistance. The Android app runs the original game locally in a WebView using [Ruffle](https://ruffle.rs/). It keeps the original framing, music, and 30 fps target. The screenshots and silent gameplay clip come from the packaged game running in desktop Chromium. See the [build guide and checksums](docs/BUILD.md) and [test results](tests/validation.txt).

[Report an issue](https://github.com/finalfade1/samurai-jack-code-of-the-samurai-android/issues/new/choose) with your device, Android version, graphics preset, and the steps that led to the problem. Remove personal information from screenshots and logs.

## Support FinalFade1

[Buy me a coffee on Ko-fi](https://ko-fi.com/finalfade1) if you enjoyed the game. Tips are optional and give no special access.

More Android ports from FinalFade1 · [Gundam Wing Assault](https://github.com/finalfade1/gundam-wing-assault-android) · [Battles of Prince of Persia](https://github.com/finalfade1/battles-of-prince-of-persia-android)

---

This independent fan project has no affiliation with or endorsement from the original creators or rights holders. Samurai Jack, the original game, artwork, music, and trademarks belong to their respective owners. See [notices](NOTICE.md).
