# VYBE

Copyright © 2026 mryujruu. All rights reserved. See [COPYRIGHT.md](COPYRIGHT.md) for scope and third-party rights.

## Music tools

- **Lyrics & Themes** assigns a palette to each local song and edits lyrics. Embedded lyrics and adjacent .lrc files are read during scanning. In online mode, an explicit lookup can find missing lyrics via LRCLIB. Matches and synchronized lyrics are not guaranteed.
- **Spotify** connects a developer app using PKCE. Register `http://127.0.0.1:8888/callback` as its redirect URI, enter the public Client ID, switch to online mode, and connect. The app can display saved tracks and request playback on a supported Spotify device. Spotify access rules apply. No Spotify audio is downloaded.
- **Install** imports validated .vybetheme packages offline or from raw GitHub/Gist HTTPS URLs online. It does not execute code.
- **Download local copy** in Now Playing and the track menu copies an indexed local file to a location you choose. Only export files you have permission to copy.

VYBE is a local-first Windows music desktop application. It indexes folders in SQLite, streams the original files for playback, and stores edits and preferences in its own data directory.

## Run

Install Node.js 22.12 or newer and npm. From this directory run

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run desktop
```

If Electron's runtime was not installed by npm, run `node node_modules/electron/install.js` with internet access. The desktop command opens the built application. Choose **Add music folder** on Home to index your collection. Right-click a track for metadata, artwork and queue actions.

For development, run `npm.cmd run dev` and, in another terminal, set `$env:VYBE_DEV=1` before running `npm.cmd run desktop`. Vite must use port 5173.

## Verify and package

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run package
```

The packaging command produces Windows NSIS and portable executables in `release`. Use the portable executable with `--portable` to keep the data directory next to the executable. Without that flag, data resides in Electron's application data directory. Unsigned builds may trigger Windows SmartScreen.

## Data and privacy

The app works offline after installation. Folder scans read metadata and cache artwork. Metadata edits and artwork replacements are stored in VYBE's database and cache. Original music files are never rewritten. Export backups from Settings Studio → Data. Restore currently adds playlists and history for tracks already indexed at matching paths, and applies settings.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for process boundaries and design decisions. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for verified functionality and remaining work.
