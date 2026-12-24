# Changelog

## 0.3.0

- Redesigned the desktop surfaces, home screen, default palette and application icon.
- Added a direct handoff to the installed Spotify desktop app.
- Simplified Spotify connection setup and reused the browser session when available. Spotify retains control of consent and 2FA.

## 0.2.1

- Use stable, GitHub-safe release asset names so update downloads match the checksum manifest.

## 0.2.0

- Added application update checks, verified installer downloads and an explicit install action in Settings Studio → Updates.
- Added the `npm run update` command for source installations.
- Added Windows verification and release workflows with installer, portable executable and SHA-256 manifest generation.
- Included per-track themes, lyrics tools, Spotify connection, local audio copies, theme installation and copyright notices.

## 0.1.0

- Added the local desktop shell, library scanner and SQLite persistence.
- Added playback, signal processing, queue management and live visualizers.
- Added playlists, lyrics, artwork overrides and listening statistics.
- Added theme, typography, motion and layout studios, backup tools and Windows packaging configuration.
