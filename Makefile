BLOOD ?= $(if $(wildcard .local/toolchain/blood),.local/toolchain/blood,blood)
export BLOOD_JOBS ?= 1
export BLOOD_CC ?= /usr/bin/clang
PYTHON ?= .venv/bin/python

.PHONY: all check test
all: build/losemaster

build/losemaster: package.blood $(wildcard engine/*.blood)
	mkdir -p build
	$(BLOOD) build --release -o $@

check:
	$(BLOOD) check

test: all
	$(BLOOD) test --engine native
	$(PYTHON) tests/test_rules.py --deep
	$(PYTHON) -m unittest discover -s tests
	$(PYTHON) tools/tactics.py --engine build/losemaster

# Rebuild the original Checks trial separately, without changing the main sources.
TRIAL_BASE := a0ffb16900365f7f197cfc704bcbfb2120609243
.PHONY: checks
checks: build/losemaster-checks

build/losemaster-checks: results/checks-start/experiment.patch Makefile
	git cat-file -e $(TRIAL_BASE)^{commit}
	mkdir -p build/checks
	git archive $(TRIAL_BASE) engine package.blood | tar -x -C build/checks
	git apply --directory=build/checks $<
	cd build/checks && $(if $(findstring /,$(BLOOD)),$(abspath $(BLOOD)),$(BLOOD)) build --release -o ../losemaster-checks
