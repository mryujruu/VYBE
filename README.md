# VYBE

Current version 0.3.0

Copyright © 2026 mryujruu. All rights reserved. See [COPYRIGHT.md](COPYRIGHT.md) for scope and third-party rights.

## Music tools

- **Lyrics & Themes** assigns a palette to each local song and edits lyrics. Embedded lyrics and adjacent .lrc files are read during scanning. In online mode, an explicit lookup can find missing lyrics via LRCLIB. Matches and synchronized lyrics are not guaranteed.
- **Spotify** can open the installed Spotify desktop app using its existing sign-in. To access saved tracks inside VYBE, choose Continue with Spotify and configure a developer Client ID once. Register `http://127.0.0.1:8888/callback` as its redirect URI. Spotify handles sign-in, consent and 2FA in the browser. The app can request playback on a supported Spotify device. Spotify access rules apply. No Spotify audio is downloaded.
- **Install** imports validated .vybetheme packages offline or from raw GitHub/Gist HTTPS URLs online. It does not execute code.
- **Download local copy** in Now Playing and the track menu copies an indexed local file to a location you choose. Only export files you have permission to copy.

VYBE is a local-first Windows music desktop application. It indexes folders in SQLite, streams the original files for playback, and stores edits and preferences in its own data directory.

## Run

## Updating

In VYBE, open **Settings Studio → Updates**, switch to Online, and optionally enter a GitHub token. Public releases do not require one. Stored tokens are encrypted using Windows secure storage. Choose **Check for updates**, then download the verified installer and select **Open installer**. Installation requires your approval. Tokens are never included in backups.

For a source checkout, optionally set `GITHUB_TOKEN` or `GH_TOKEN` in your terminal session and run `npm run update`. This checks the latest stable release and downloads a verified installer to `.vybe-updates` when a newer version is available. Use `npm run update -- --check` to check only, or `npm run update -- --install` to also launch the installer on Windows. The command does not update source files.

Checksums detect corrupted or mismatched downloads. The installer is unsigned, so checksums do not establish publisher identity.

## Releases

The Windows release workflow builds the tag's source, runs tests and uploads the NSIS installer, portable executable and `SHA256SUMS.txt` to the matching GitHub release. The tag must match the package version, for example `v0.2.0`. Publishing a release triggers the workflow. To retry an existing release, run **Windows release** manually with its tag. Release builds require GitHub Actions and permission to write release assets.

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
