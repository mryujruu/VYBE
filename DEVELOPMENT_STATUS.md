# Development status

## Implemented

- Versioned Windows releases, CI verification, a command-line update checker/downloader and in-app update controls. Updates are checked on request and installers require explicit approval.
- Per-track themes, sidecar and online lyrics lookup, Spotify account linking, local copies and validated theme installation.

- Windows desktop shell, local SQLite storage, native folder dialogs, incremental scanning, file watching and missing-file tracking.
- Library list and grid, album/artist/genre browsing, search, favorites, playlist creation and M3U import/export.
- Local playback, seek, queue, shuffle/repeat, volume, speed, session restoration, crossfade and real ten-band Web Audio equalization.
- Audio-reactive spectrum, circular and waveform views. Lyrics support plain text and LRC timestamps.
- Live theme palettes, theme import/export, installed-font selection, layout and motion controls, preference persistence, undo/redo.
- Mini-player window, tray and media shortcuts, listening history and basic statistics, backup export and selective restore.

## Partially implemented

- Audio format support depends on Chromium codecs. AIFF and some AAC variants may fail. Gapless playback is best effort and is not sample accurate.
- Metadata edits and artwork are application-side overrides. Original tags are not rewritten.
- Backup restore requires matching indexed paths for playlist/history entries. Artwork cache and full library restoration are not included.
- Windows integration includes media shortcuts and tray controls. System Media Transport Controls and taskbar buttons need additional native integration.
- Theme customization covers core colors, typography and layout. Per-component animation controls and custom CSS remain planned.
- Visualizers include three live modes. Additional simulations remain planned.

## Planned

- Tauri/Rust migration with a native audio engine, device selection, ReplayGain processing and sample-accurate gapless output.
- Smart playlists, richer recommendations and analytics, online metadata and lyrics providers, plugin sandbox and permissions.
- Custom shortcut editor, sleep timer, automation, advanced multi-selection and bulk edits, independent desktop widgets.
- Broader codec, UI, audio-device, Windows integration and recovery testing.

## Verification

TypeScript type checking and Vite production build passed. Node tests cover scanning, incremental scans, missing files, inaccessible roots, playlist persistence and backup validation. A Windows Electron smoke test launched the production UI and captured the home screen. Installer and portable packaging status is recorded in the release directory when generated.
