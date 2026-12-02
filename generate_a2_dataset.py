#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_a2_dataset.py
======================
Unified entrypoint for the scaled 56-label, 1,000,000-train / 50,000-test
sharded dataset generator (`generate_a2_dataset_v2.py`).

Run:
  python generate_a2_dataset.py
  python generate_a2_dataset.py --out-dir /content/a2_data --train-size 1000000 --test-size 50000
"""

from generate_a2_dataset_v2 import (
    COLUMNS,
    DEFAULT_SHARD_SIZE,
    DEFAULT_TEST_SIZE,
    DEFAULT_TRAIN_SIZE,
    GENERATORS,
    LABELS_56,
    MAJOR_SEVERITY_LABELS,
    MINOR_SEVERITY_LABELS,
    NON_ERROR_LABELS,
    NO_PAUSE_LABELS,
    SEED,
    generate_split_sharded,
    main,
)

CATEGORIES = LABELS_56
TRAIN_ROWS = DEFAULT_TRAIN_SIZE
TEST_ROWS = DEFAULT_TEST_SIZE

if __name__ == "__main__":
    main()
