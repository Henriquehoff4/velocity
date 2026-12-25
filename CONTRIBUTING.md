# Contributing to Velocity

Thanks for your interest. Issues and pull requests can be in English or Portuguese. *Pode escrever em português.*

## Where to start

- Issues labeled [`good first issue`](https://github.com/Henriquehoff4/velocity/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are small and say which files to touch.
- For anything large, open an issue first so we can agree on the approach before you spend time on it.

## Setting up

You need Windows 10 or 11, Node.js 22 or newer and the .NET 10 SDK.

```
git clone https://github.com/Henriquehoff4/velocity
cd velocity
npm install
node node_modules/electron/install.js
npm run build:engine
npm start
```

If you only change the TypeScript code in `src/shared`, any operating system will do: `npm ci --ignore-scripts`, `npm run typecheck` and `npm test` do not need Windows, Electron or .NET.

## Before you open a pull request

Run what matches your change:

| You changed | Run |
| --- | --- |
| `src/` | `npm run typecheck` and `npm test` |
| `engine/` | `npm run test:engine` |
| The interface, IPC or the browser extension | `npm run test:e2e` (needs `aria2c` and `yt-dlp` in your `PATH`) |

GitHub runs the first two for every pull request. The end-to-end tests only run on your machine.

A few things that make a review quick:

- One subject per pull request.
- A bug fix comes with a test that fails without it.
- Interface changes come with a before and after screenshot.
- Say how you tested it.

If you used an AI tool, that is fine, as long as you read the code, tested it and can explain it.

## Things to keep in mind

- **Text on screen needs both languages.** In TypeScript, write `t('English text')` and add the Portuguese to `src/shared/pt-BR.ts`; `npm run typecheck` fails if it is missing. In the engine, write `Lang.Pick("English", "Português")`. In `browser-extension`, add it to both files in `_locales`. If you do not speak Portuguese, write the English and say so in the pull request.
- **The interface never touches the disk or the network by itself.** It goes through the command list in `src/main/main.ts`. A new command has to be added there on purpose.
- **Never log or store full URLs, passwords or tokens.** Links often carry credentials. The history keeps only the server name.
- **Files are never overwritten**, and a file is only published under its final name after it is checked.
- Network tests use local servers. Please do not add tests that depend on external sites.

## Reporting a security problem

Please do not open a public issue. Use [private vulnerability reporting](https://github.com/Henriquehoff4/velocity/security/advisories/new).

## License

By contributing, you agree that your work is released under the [MIT License](LICENSE).
