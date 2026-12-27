"""Train a small color-symmetric misère evaluator from Losemaster self-play."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import numpy as np
import torch
from torch import nn

# Order matches describe() in Blood. Divide by typical counts before training.
DIV = torch.tensor([8, 2, 2, 2, 1, 30, 4, 3, 6, 1, 1, 6, 4, 5, 3, 2, 5, 5, 2, 1])
HIDDEN = 16
SCALE = 512
CP = 320


def load(path):
    boards, labels, games, weights = [], [], [], []
    rows = []
    decisive = 0
    game_count = 0
    for line in path.open():
        if not line.startswith("end "):
            row = list(map(int, line.split()))
            if len(row) != 42:
                raise ValueError("unexpected sample width")
            rows.append(row)
            continue
        _, g, result = line.split()
        if int(g) != game_count:
            raise ValueError("missing or reordered game")
        game_count += 1
        decisive += int(result != "0")
        # Mix search estimates with outcomes. Bootstrap draws from search
        # because a noisy repetition is not proof that a position is equal.
        future = float(result)
        for distance, (turn, score, *x) in enumerate(reversed(rows)):
            sign = 1 if turn == 0 else -1
            search = np.tanh(score / CP) * sign
            blend = 0.55 if result == "0" else 0.83
            future = blend * future + (1 - blend) * search
            if abs(score) >= 29000:
                future = search
            target = future
            if result != "0":
                bonus = 0.65 * np.exp(-distance / 26)
                target = (1 - bonus) * future + bonus * float(result)
            boards.append(x)
            labels.append(target * sign)
            games.append(int(g))
            weights.append(1 + (4 * np.exp(-distance / 25) if result != "0" else 0))
        rows.clear()
    if rows or game_count < 20:
        raise ValueError("incomplete sample or fewer than 20 games")
    print(f"{game_count} games, {decisive} decisive, {len(boards)} samples")
    x = torch.tensor(boards, dtype=torch.float32).reshape(-1, 2, 20) / DIV
    y = torch.tensor(labels, dtype=torch.float32)
    w = torch.tensor(weights, dtype=torch.float32)
    return x, y, w, torch.tensor(games) % 10 == 0, game_count, decisive


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.hidden = nn.Linear(20, HIDDEN)
        self.output = nn.Linear(HIDDEN, 1, bias=False)

    def forward(self, x):
        v = self.output(self.hidden(x).relu()).squeeze(-1)
        return torch.tanh(v[:, 0] - v[:, 1])

    @torch.no_grad()
    def quantize(self):
        w = (self.hidden.weight / DIV * SCALE).round().int()
        b = (self.hidden.bias * SCALE).round().int()
        out = (self.output.weight.squeeze(0) * CP * 16).round().int()
        if max(t.abs().max() for t in (w, b, out)) > 32767:
            raise ValueError("int16 range exceeded")
        return w, b, out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--epochs", type=int, default=24)
    parser.add_argument("--seed", type=int, default=8741)
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.manual_seed(args.seed)
    torch.use_deterministic_algorithms(True)
    x, y, weights, validation, games, decisive = load(args.input)
    train = torch.where(~validation)[0]
    net = Net()
    opt = torch.optim.AdamW(net.parameters(), lr=0.009)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, args.epochs)
    best = float("inf")
    for epoch in range(args.epochs):
        for batch in train[torch.randperm(len(train))].split(1024):
            error = (net(x[batch]) - y[batch]).square()
            loss = (weights[batch] * error).mean()
            opt.zero_grad()
            loss.backward()
            opt.step()
        sched.step()
        with torch.no_grad():
            val = (net(x[validation]) - y[validation]).square().mean().item()
            if val < best:
                best = val
                epoch_used = epoch + 1
                params = net.quantize()
    w, b, out = params
    inputs = (x[validation] * DIV).round().long()
    hidden = (inputs @ w.long().T + b).relu()
    v = hidden @ out.long()
    cp = torch.div(v[:, 0] - v[:, 1], SCALE * 16, rounding_mode="trunc")
    mse = (torch.tanh(cp / CP) - y[validation]).square().mean().item()
    payload = [*w.flatten().tolist(), *b.tolist(), *out.tolist()]
    raw = "RW1 " + " ".join(map(str, payload)) + "\n"
    args.output.write_text(raw)
    report = dict(games=games, decisive=decisive, samples=len(y), train=len(train),
                  validation=int(validation.sum()), seed=args.seed, epoch=epoch_used,
                  epochs=args.epochs, float_mse=best, quantized_mse=mse,
                  data_sha256=sha256(args.input.read_bytes()).hexdigest(),
                  network_sha256=sha256(raw.encode()).hexdigest())
    print(json.dumps(report, indent=2))
    args.output.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
