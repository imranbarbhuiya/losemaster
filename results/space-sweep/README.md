# Starting-position development games

All 36 configurations used the [same source patch](../space-trial/experiment.patch) against the [pinned Fairy-Stockfish builds](../README.md#external-opponents) at 50,000 nodes per move. Each played the initial position twice with the colors reversed. The settings are exploratory. Several configurations play similar moves and the same position is repeated, so these are not 36 independent opening pairs.

Each directory contains the full PGN and runner settings. To reproduce a row with the [match command](../space.md), use the patched build as A with `--a-option DeepSearch=true --a-option Trial=N` in place of `--a-option Space=true`. Use the Apple Silicon binary on the M3 and the Windows BMI2 binary on the i7. A win means A received mate. Trial 170 was selected during testing. No opponent games or evaluations were used to train a model.

| Trial | Machine | Wins | Draws | Losses |
| ---: | --- | ---: | ---: | ---: |
| [86](86/) | Apple M3 | 0 | 2 | 0 |
| [111](111/) | Apple M3 | 0 | 1 | 1 |
| [169](169/) | Apple M3 | 0 | 2 | 0 |
| [198](198/) | Apple M3 | 0 | 2 | 0 |
| [54](54/) | Apple M3 | 0 | 2 | 0 |
| [29](29/) | Apple M3 | 0 | 2 | 0 |
| [150](150/) | Apple M3 | 0 | 2 | 0 |
| [215](215/) | Apple M3 | 0 | 2 | 0 |
| [173](173/) | Apple M3 | 0 | 2 | 0 |
| [127](127/) | Apple M3 | 0 | 2 | 0 |
| [4](4/) | Apple M3 | 0 | 2 | 0 |
| [182](182/) | Apple M3 | 0 | 2 | 0 |
| [70](70/) | Apple M3 | 0 | 2 | 0 |
| [240](240/) | Apple M3 | 0 | 2 | 0 |
| [246](246/) | Apple M3 | 0 | 2 | 0 |
| [96](96/) | Apple M3 | 0 | 2 | 0 |
| [142](142/) | Apple M3 | 0 | 2 | 0 |
| [114](114/) | Apple M3 | 0 | 2 | 0 |
| [235](235/) | Apple M3 | 0 | 2 | 0 |
| [102](102/) | Apple M3 | 0 | 2 | 0 |
| [90](90/) | Core i7-12700F | 0 | 2 | 0 |
| [170](../space-trial/) | Core i7-12700F | 1 | 1 | 0 |
| [255](255/) | Core i7-12700F | 0 | 2 | 0 |
| [78](78/) | Core i7-12700F | 0 | 2 | 0 |
| [9](9/) | Core i7-12700F | 0 | 2 | 0 |
| [130](130/) | Core i7-12700F | 0 | 2 | 0 |
| [23](23/) | Core i7-12700F | 0 | 2 | 0 |
| [136](136/) | Core i7-12700F | 0 | 2 | 0 |
| [75](75/) | Core i7-12700F | 0 | 2 | 0 |
| [211](211/) | Core i7-12700F | 0 | 2 | 0 |
| [125](125/) | Core i7-12700F | 0 | 2 | 0 |
| [149](149/) | Core i7-12700F | 0 | 1 | 1 |
| [158](158/) | Core i7-12700F | 0 | 2 | 0 |
| [95](95/) | Core i7-12700F | 0 | 2 | 0 |
| [209](209/) | Core i7-12700F | 0 | 2 | 0 |
| [65](65/) | Core i7-12700F | 0 | 2 | 0 |
