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
