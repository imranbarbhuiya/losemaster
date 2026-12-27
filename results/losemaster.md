# Losemaster experiments

The [original matches](README.md) used the same game rules and the earlier name Rookweft. Here a win means engine A was checkmated. The [referee](../tools/match.py) plays each opening twice with colors reversed. It starts fresh UCI processes for each game. The [replay checker](../tools/verify.py) verifies every move, the first terminal position, both result conventions and the reported statistics. The `Result` tag is orthodox. The `MisereResult` tag scores the match.

## Development matches

| Games | A | B | Seed | W–D–L | Score | 95% interval | Paired p |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Safe vs baseline](safe-base/games.pgn) | `159a23f` | `3184e78` | 925 | 7–121–0 | 52.73% | 50.72–54.75% | 0.0156 |

The first change rewards development and mobility on squares that enemy pawns cannot attack. It orders captures by potential gain and avoids spending the full budget on low-value exchanges. It limits the separate short selfmate search to positions with at most 18 pieces. The match tests this package as a whole. Each of its seven wins occurred in a different opening pair. Every legal final reply delivered mate in each win.

## Conditions and reproduction

Each game used 5,000 requested nodes per move unless indicated. Node accounting varies across engines. The machine was an Intel Core i7-12700F running Windows x64. Each engine used one thread. These runs used Blood 0.0.25 release builds, Clang 19.1.5 and Python 3.14 with chess 1.11.2. Blood emitted Windows x64 LLVM IR on an Apple M3 with `blood build --release --target windows-x64 --emit ir -o NAME.ll`. Clang on Windows compiled the shards with the generated manifest flags and linked them with the generated resource and system libraries. Build each listed commit and name its executable as shown in the [settings](safe-base/summary.json).

```sh
python tools/match.py --a ./safe.exe --b ./base.exe --pairs 64 --seed 925 --nodes 5000 --out replay-safe
python tools/verify.py replay-safe
```

Scores count wins plus half the draws, divided by games. Intervals use the [paired method](README.md#match-protocol) over opening pairs. The two-sided randomization test independently swaps A and B within each pair. Results are exploratory, with no adjustment for multiple trials. Shared openings across matches mean their game counts cannot be pooled as independent evidence.
