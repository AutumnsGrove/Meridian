# Meridian: `make check` is the one command every sibling repo shares.
#
# This file is only a front door. scripts/check is the implementation and the single gate that hands, the
# pre-commit hook and CI all run (docs/STANDARDS.md section 8), so nothing is defined here that it does not own.

SHELL := /bin/bash

.DEFAULT_GOAL := check
.PHONY: check fast all build

check: ## The gate before pushing or finishing: every group in scripts/check
	scripts/check all

fast: ## What the pre-commit hook runs: no race, web build, e2e, fuzz or security
	scripts/check --fast

all: check

build: ## The embedded web app, then both binaries
	cd web && pnpm install --frozen-lockfile && pnpm build
	go build -o dist/ ./cmd/...
