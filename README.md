# Focus for YouTube

Focus simplifies desktop YouTube. Click the extension icon to change settings. Preferences are saved locally and apply to open tabs. Use **Reset to defaults** at the bottom of the popup to restore the current version’s defaults. For unpacked updates, replace the files in the same folder and reload the extension in Chrome to keep your preferences.

- **Navigation & search** — The header stays visible except during playback. If you enable auto-hide, move the pointer to the top edge to reveal it while browsing. Search, voice search, profile, Home, Subscriptions, History, Watch Later, Playlists, and the subscribed-channel sidebar start enabled. Ask YouTube starts off and depends on YouTube availability. Enable **Hide all navigation** and enable **Hide search bar** to remove the header entirely. The landing page applies when opening youtube.com directly. Choose Home (default), Subscriptions, History, or Watch Later.
- **Feed & layout** — Choose 3–10 videos per row (default 6). Focus hides watched videos, live streams, upcoming videos, and members-only videos by default. It uses the progress bar YouTube displays on each thumbnail. At least 95% counts as watched. Lower nonzero progress counts as partially watched. Partial videos, duration, view counts, and upload dates remain visible by default.
- **Player** — Focus enters theater mode automatically. End-screen recommendations, comments, and related videos stay visible by default. Enable **Hide cursor and controls when playback starts** to hide both immediately on play or resume. Moving the pointer restores them. Choose **YouTube default** for native cursor and control timing, or shorten the idle delay to 0.25, 0.5, 1, 1.5, or 2 seconds. Scroll below the player for video details.
- **SponsorBlock** — Choose **Auto-skip** (default), **Mark only**, or **Off** separately for sponsors, self-promotion, intros, outros, interaction reminders, previews, and hooks. Marked segments appear on the seek bar. Turning off every category disables new lookups. [Data credits](NOTICE.md)

Focus also filters Shorts, playlist recommendations, Mixes, and search-result summaries.

## Install the test release

1. Download the extension ZIP from [GitHub Releases](https://github.com/TheDominator54/focus-for-youtube/releases) and extract it.
2. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.
3. Select the extracted folder containing `manifest.json`. Open the extension popup to connect existing YouTube tabs without refreshing. If you use other YouTube layout or segment-skipping extensions, disable them while testing Focus.

## Develop and package

Load this repository as an unpacked extension. Edit the CSS for layout, or the JavaScript for navigation, playback, and segment lookup. After edits, reload the extension and open its popup. Refresh the tab to replace any previously loaded main-world playback code. Build the store ZIP with `python3 scripts/package.py`. The script writes to `dist/` and uses the files declared in the manifest plus the attribution notice.

## Support

Report the page type, Chrome version, extension version, and steps to reproduce. For skipping issues, include the public video URL and approximate timestamp. Crop account details from screenshots. [Open an issue](https://github.com/TheDominator54/focus-for-youtube/issues)

[Privacy policy](PRIVACY.md) · [Publishing roadmap](ROADMAP.md) · [Store listing and reviewer notes](store/LISTING.md)
