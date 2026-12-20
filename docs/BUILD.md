# Build and verify Samurai Jack HD

Run the commands below from the repository root.

## Verify the download

The v0.2.1 release uses package `org.finalfade.samuraijack` and version code 3. The APK is 11,969,927 bytes.

```sh
sha256sum Samurai-Jack-HD-v0.2.1.apk
apksigner verify --verbose --print-certs Samurai-Jack-HD-v0.2.1.apk
```

| Check | SHA-256 |
| --- | --- |
| Release APK | `96d72c1c36f71527b23379801369cf6e98bc7b37d3fc514302cc766725404c54` |
| Signing certificate | `73f998d904334e48c5ec821fbea6d35f031bc5e2e2fd8e6fcf5b8334c2ede350` |
| Original game SWF | `0f419c4f8213cdf5d9d275c0de29746877b4d100cc80bac37c76a0cb6a34bec3` |

## Build locally

Use Linux, JDK 17 or 21, zip, Android SDK Platform 35 and Build Tools 35.0.0. The project includes its runtime assets. Provide absolute paths. Set STOREPASS privately in the shell. Keep signing keys outside the project.

```sh
export TOOLS="$ANDROID_HOME/build-tools/35.0.0"
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export STORE="$HOME/jack-test.p12"
# Run keytool once for your own development key
keytool -genkeypair -alias jack -storetype PKCS12 -keyalg RSA -keysize 3072 -validity 10000 -keystore "$STORE"
read -rs -p "Keystore password " STOREPASS
export STOREPASS
bash build.sh
unset STOREPASS
```

Use a separate test device when signing with another key. A different signer cannot update the existing app. No signing keys are included here.

## Checks

Run `node tests/layout.cjs` for the screen geometry sweep. To test the packaged payload, install Playwright for Python, then use `python3 tests/smoke.py build/*.apk /path/to/chromium`. A final optional argument names an existing folder for inspection captures. The test serves the APK's bundled assets in a local Chromium session and exercises touch inputs, audio signal, pause and resize. Run `python3 tests/resolution.py build/*.apk /path/to/chromium` to exercise all presets on a 3× density display, including a fold-style resize, pause navigation, background texture sizes, reuse across a resize, WebGL error status and preference persistence. These checks do not install Android or verify every stage. On a phone, compare fast movement and audio in HD and Ultra, then fold and unfold while playing.

## Background rendering in 0.2.1

Jack is vector artwork. The original cave map is a 1,540 × 798 JPEG. A larger render canvas alone cannot resolve the JPEG compression or the stair steps in the original art.

On WebGL2, the app watches for full RGBA uploads matching the 18 original bitmap sizes. A 6 × 6 filter estimates local color boundaries on the first draw of a matching map. A narrower kernel locates the edges. The renderer samples the resulting texture at the existing coordinates and restores the player's graphics state. The level geometry, hitboxes, animation and original SWF are unchanged. This process reconstructs edges and smooths compression artifacts. Some fine details can look softer, and it cannot recover unseen artwork.

Only one reconstructed surface is retained. The first map targets 4,620 × 2,394 in HD and 6,160 × 3,192 in Ultra. These numbers describe the whole scrolling map, not the phone display. Each surface is limited to 80 MiB, with smaller scale factors on constrained GPUs. Level entry and quality changes may take extra time. Changing to Original releases the surface. If the graphics backend cannot use the shader, the game can use the original bitmap. The renderer integration depends on the pinned Ruffle WebGL2 draw path. Rerun the graphics checks before changing runtimes.

## Preservation notes

The supplied Flash 6 game runs at its original 432 × 330 logical size with a 30 fps target. The WebView fits the same frame into the available display. Expanding beyond the authored frame exposed unfinished edges and put the controls over the game. The HD presets render vectors onto a larger canvas and scale the result into the original bounds.

The [packaged runtime](../assets/ruffle/package.json) and game run locally. Legacy online services are unavailable. The project adds no persistent save states. For third-party license information, see [notices](../NOTICE.md).
