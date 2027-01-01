# Fumitoria（フミトリア）

**Turn sparks into stories.**

Fumitoria is a desktop writing workspace for people who build stories from fragments: a line of dialogue, a half-formed scene, a character question, or a thread that may become foreshadowing later.

Instead of treating notes, drafts, and revisions as separate piles, Fumitoria keeps their relationships visible. Capture an idea, connect it to the story, grow it into a draft, and leave yourself a clear place to continue next time.

[Website](https://hitenkoku.github.io/Storia/) · [Releases](https://github.com/hitenkoku/Storia/releases) · [Issues](https://github.com/hitenkoku/Storia/issues)

## What you can do

### Capture a fragment

Save a thought immediately with quick capture, or begin from a scene, setting, question, or fragment template. Ideas and articles keep distinct growth stages, so unfinished material can remain unfinished without disappearing.

### Connect it to the story

Link ideas and drafts as foreshadowing, source material, conflict, derivation, payoff, or a general relationship. The graph view shows how material connects and reveals ideas that still stand alone. Foreshadowing links can carry an intent note and an open or resolved payoff state.

### Grow it into prose

Turn a promising idea into an article while preserving its relationships. Write in Markdown with a live preview, enter focus mode when you need a quieter workspace, and read the result horizontally or in Japanese vertical layout. Revision snapshots let you compare changes or branch from an earlier version.

### Leave a way back in

Add a “next writing step” note before you stop. Fumitoria restores the piece you were working on and surfaces dormant fragments, isolated ideas, and material with shared tags so that the next session has a natural starting point.

## Highlights

- Japanese and English interface
- Markdown editor with live preview
- Focus mode with keyboard exit
- Optional pen and typewriter feedback sounds with local volume settings
- Article and idea growth stages
- Typed relationships and a visual story graph
- Foreshadowing intent and payoff tracking
- Revision snapshots, diffs, and branching
- Tag search and filtering
- Horizontal and vertical reader previews
- Local writing statistics, including character count and a 400-character manuscript-page estimate
- Per-item continuation notes and local material discovery
- Explicit, versioned WebDAV workspace backups with OS-protected credentials

## Download

Download [Fumitoria v0.2.2 Preview](https://github.com/hitenkoku/Storia/releases/tag/v0.2.2) and choose the package for your system.

The older v0.1.0 preview was released under the name **Storia**; see its [release notes](docs/releases/v0.1.0.md) for reference.

- **Windows:** `.msi` or `.exe`
- **macOS Apple silicon:** the `aarch64` `.dmg`
- **macOS Intel:** the `x64` `.dmg`
- **Linux:** `.AppImage` or `.deb`

Fumitoria is in early preview. The first packages are not backed by paid Windows or Apple distribution certificates. Your operating system may therefore ask you to confirm that you trust the application. macOS builds use an ad-hoc signature, but macOS may still require approval in Privacy & Security.

## Data and privacy

Fumitoria was previously named Storia. The app identifier, local storage keys, backup format, and OS credential-store service retain their original identifiers to preserve compatibility with existing workspaces, settings, credentials, and backups. New backup filenames use the `fumitoria-backup-` prefix. GitHub repository and website URLs retain `Storia`.

Fumitoria stores its workspace locally in the app WebView. Writing leaves the device only when you confirm a manual WebDAV backup or an optional AI review. WebDAV and review credentials use separate entries in the operating system credential store.

### AI Review (desktop, off by default)

1. Open **AI Review**, enter an OpenAI-compatible HTTPS base URL including the API version (for example, `https://example.org/v1`), model ID and API key, then save. This does not send a request.
2. Highlight text in Markdown or explicitly choose **Whole draft**. Choose a review mode. Check the exact excerpt, instruction, model and destination before sending. The app posts these messages to `/chat/completions` under your base URL. The provider's terms and charges apply.
3. Copy individual suggestions or the full reply. Replies do not edit your draft or enter its history. Cancelling stops waiting but cannot recall an accepted request. A timeout after 60 seconds or a lost response can still incur charges. Retry only after checking with the provider.
4. Use **Remove settings and key** before changing providers or to disable review. Closing the tab clears the preview and reply.

On Linux, unlock a desktop Secret Service keyring first. The browser-only preview does not provide native credentials or AI requests.

Cloud sync, automatic backups, and file import/export are not available yet. Manual WebDAV backup is available in the desktop app. Clearing the app's site data or uninstalling it may remove the local workspace, so keep verified backups of important manuscripts.

Installer upgrades from Storia to Fumitoria have not been verified end to end on real machines, including WiX MSI and NSIS. Preserving identifiers alone does not establish that every installer upgrade path works.

## Development

### Rename compatibility

See [rename compatibility](docs/rename-compatibility.md) for retained identifiers, historical release handling, and native upgrade verification limits.

`bundle.windows.wix.upgradeCode` is pinned to `1f16aa03-8678-5f0b-beea-b79db0556a3f`, the previous Storia MSI identity (UUIDv5 of `Storia.exe.app.x64` in the DNS namespace). This follows [Tauri's upgradeCode guidance](https://v2.tauri.app/reference/config/#upgradecode). Keep this value across future releases. Verify the configured value with `npm run tauri -- inspect wix-upgrade-code`.

### Requirements

- Node.js 22.6 or later
- Rust stable
- The platform dependencies listed in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

### Run locally

```sh
npm ci
npm run tauri dev
```

The frontend alone is available with:

```sh
npm run dev
```

### Validate a change

```sh
npm test
npm run build
git diff --check
```

The test suite covers graph exploration, local discovery, relationship metadata, and workspace compatibility. Native packaging and platform behavior are also checked by the release workflow.

## Project status

Fumitoria is an evolving prototype. Feedback and focused bug reports are welcome in [GitHub Issues](https://github.com/hitenkoku/Storia/issues).

## License

Fumitoria is available under the [MIT License](LICENSE).
