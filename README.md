# Velocity

[![CI](https://github.com/Henriquehoff4/velocity/actions/workflows/ci.yml/badge.svg)](https://github.com/Henriquehoff4/velocity/actions/workflows/ci.yml)

[Português](README.pt-BR.md)

A download manager for Windows 11 that can use more than one internet connection at the same time and checks every piece of the file after writing it. The interface is Electron, React and TypeScript. The download engine is .NET 10.

The interface is in English and Brazilian Portuguese, and follows the language of Windows.

## Screenshots

![A download in progress, with the file map and the speed of each network](docs/screenshots/en/downloads.png)

![Networks screen, listing the independent connections found](docs/screenshots/en/networks.png)

![Download history](docs/screenshots/en/history.png)

Taken with a local test server.

## What it does

- **Uses several networks at once.** Each connection is bound to one network interface, such as Ethernet and a phone hotspot, and the faster network ends up doing more of the work. If one drops, the others finish the file. No Windows route or setting is changed. This needs a server that accepts partial requests.
- **Checks what it writes.** Each piece gets a hash when it is written. At the end the file is read back and compared, and anything that does not match is downloaded again. You can turn the final check off in Advanced mode.
- **Resumes after a crash or a power cut**, using a journal kept next to the partial file.
- **Tunes itself.** Automatic mode measures the speed and adjusts the number of connections. There are also Turbo, Economy and Advanced modes.
- **Handles real servers:** expired links, HTTP 429, logins, mirrors, checksums and servers that ignore range requests.
- **Torrents and video**, through aria2 and yt-dlp.
- **Optional browser extension** that sends Chrome and Edge downloads to Velocity. Each one is confirmed in the app.

## Install

Download it from [Releases](https://github.com/Henriquehoff4/velocity/releases):

- `Velocity.Setup.1.1.0.exe`: installer.
- `Velocity-1.1.0-portatil.exe`: portable, nothing to install.

The executable is not code signed, so SmartScreen may warn you the first time. Choose "More info" and then "Run anyway".

## Build from source

You need Windows, Node.js 22 or newer and the .NET 10 SDK.

```
npm install
node node_modules/electron/install.js
npm run build:engine
npm start
```

Torrents and video also need `aria2c.exe` and `yt-dlp.exe`. In development, Velocity finds them in your `PATH`. `npm run tools` copies them from the `PATH` into `resources/tools`, so that `npm run dist` can include them in the installer.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Checks the TypeScript types |
| `npm test` | Unit tests |
| `npm run test:engine` | Engine tests, against local HTTP servers |
| `npm run test:e2e` | Drives the real app with local servers |
| `npm run test:all` | All of the above |
| `npm run bench` | Compares a plain GET, Velocity and aria2 on a local server |
| `npm run dist` | Builds the installer and the portable version into `release/` |

`npm run bench -- --url <link> --authorized` runs the benchmark against a real server. It uses real bandwidth, so only point it at servers you are allowed to test.

## Architecture

- `src/renderer`: the interface. It can only reach the engine through a fixed list of commands.
- `src/main`: window, IPC, engine startup and the local server that receives downloads from the browser extension.
- `engine/Velocity.Engine/Core`: splitting the file, connection control, journal and disk.
- `engine/Velocity.Engine/Net`: network monitor, sockets bound to each interface, HTTP.
- `engine/Velocity.Engine/Persist`: queue, history, settings and passwords protected with DPAPI.
- `engine/Velocity.Engine/Tools`: aria2 for torrents and yt-dlp for video.
- `browser-extension`: optional Manifest V3 extension.

The engine and the interface exchange NDJSON over stdin and stdout.

## What the integrity check covers

Each piece has an XxHash3 hash stored in a `.vdl` journal. This protects you from disk errors and power cuts. It does not protect you from a server that sends the wrong file: for that, enter the checksum published by the author.

## Contributing

Issues and pull requests are welcome, in English or Portuguese. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE). The installers include third-party tools (aria2, GPL-2.0-or-later, and yt-dlp, Unlicense). See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
