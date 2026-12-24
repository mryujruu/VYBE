# Architecture

## Runtime decision

The requested preferred stack was Tauri 2 and Rust. This workspace had Node.js and WebView2, but no Rust, Cargo, MSVC compiler or Windows SDK. The implementation uses Electron to deliver a working Windows application in the available environment. A Tauri migration remains planned. The React UI and service contracts are separated to make that migration possible.

## Processes and boundaries

The renderer contains React views, TypeScript state, CSS variables, the theme editor and the Web Audio graph. Vite builds static assets. The sandboxed renderer has no Node integration. A preload bridge exposes IPC calls and event subscriptions. The main process checks the sender URL and dispatches a fixed set of operations.

The main process owns SQLite, file dialogs, folder monitoring, metadata extraction, artwork caching, backups, window management and media shortcuts. The `vybe:` protocol serves packaged assets and ID-addressed local audio with byte ranges. It never accepts a filesystem path from the renderer.

## Modules

| Module | Responsibility |
| --- | --- |
| electron/database.mjs | Schema initialization, indexes, settings and playlists |
| electron/library.mjs | Incremental scanning, metadata parsing, artwork cache and folder watching |
| electron/backup.mjs | Versioned JSON export and selective restore |
| electron/main.cjs | Native window, dialogs, IPC, protocol, tray and media keys |
| src/audio.ts | Two playback decks, gain ramps, equalizer, balance and analyser |
| src/usePlayer.ts | Queue, transport, session restoration and playback state |
| src/themes.ts | Theme validation, built-in palettes and preferences |
| src/Studio.tsx | Live customization, equalizer and data controls |
| src/lyrics.ts | Timestamped and plain-text lyric parsing |

SQLite uses WAL mode and foreign keys. File modification times and sizes skip unchanged metadata extraction. Missing files remain indexed. User metadata edits are stored separately from source tags and survive rescans.

## Theme package v1

A .vybetheme file contains JSON with `format: "vybe-theme"`, `version: 1`, and `theme`. Theme fields are name, seven-digit hex colors including the leading # for bg, panel, sidebar, card, accent, text, muted and border, and numeric radius, blur and spacing from 0 to 48. Import validates the palette before applying it. Arbitrary CSS and executable content are unsupported.

## Audio limitations

Chromium decodes formats supported by the packaged runtime. Audio uses the default OS output unless the output-selection API is invoked. Two decks preload adjacent tracks and crossfade using gain ramps. Sample-accurate gapless playback, exclusive output and AIFF decoding need a dedicated native decoder and device backend.
