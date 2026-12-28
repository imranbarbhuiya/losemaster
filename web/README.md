# Losemaster in a browser

Use Blood 0.0.25, Python 3.10 or newer, a Clang build that supports wasm32, wasm-ld, Node 24+ and Bun. From the repository root, run

```sh
python3 tools/build_wasm.py
cd web
bun install --frozen-lockfile
bun run test
bun run build
bun run dev
```

The [compiler script](../tools/build_wasm.py) stages the same Blood engine sources as the native build with a [browser entry point](engine/bridge.blood) for fixed node budgets. Run it again after changing Blood sources. It checks for a project-local compiler or one on PATH, Homebrew LLVM on macOS and the WebAssembly linker shipped with Rust. Set `BLOOD`, `BLOOD_CC` or `BLOOD_WASM_LD` to select the tools explicitly. The generated `engine/losemaster.wasm` is a build output. Vite includes it in the static site under `dist/`.

To compare all 405 decisions with the [recorded starting-position games](../results/space-start/games.pgn), run `node check-games.mjs` in this directory. Each game gets a fresh engine. The script keeps the hash between turns, plays the opponent’s recorded moves and fails on any difference in Losemaster’s moves or any search above the budget.

The deployment target in [wrangler.jsonc](wrangler.jsonc) is a Cloudflare Worker with static assets at `losemaster.parbez.me`. After a WebAssembly build, `bun run deploy` builds the site, checks the rules and engine, and publishes with Wrangler. It requires the domain owner’s Cloudflare access. The domain serves the entire app, including its worker, [fonts](https://losemaster.parbez.me/font-license.txt) and [dependency notices](https://losemaster.parbez.me/licenses.txt). No server-side engine or credentials are needed by visitors.
