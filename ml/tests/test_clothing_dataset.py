from collections import Counter

import pytest

from clothing.build_dataset import (
    big_enough,
    map_class,
    parse_label,
    repeat_factor,
    upper_body_box,
)


def test_box_label_is_read_as_is():
    assert parse_label("1 0.5 0.4 0.2 0.6") == (1, 0.5, 0.4, 0.2, 0.6)


def test_polygon_label_becomes_its_bounding_box():
    cls, cx, cy, w, h = parse_label("0 0.2 0.1 0.6 0.1 0.6 0.9 0.2 0.9")
    assert cls == 0
    assert (cx, cy, w, h) == pytest.approx((0.4, 0.5, 0.4, 0.8))


def test_broken_label_lines_are_ignored():
    assert parse_label("") is None
    assert parse_label("0 0.1 0.2 0.3") is None


def test_classes_merge_into_formal_and_casual():
    assert map_class("Formal") == "formal"
    assert {map_class(n) for n in ("Casual", "Streetwear", "athletic wear")} == {"casual"}


def test_other_and_unknown_classes_are_dropped():
    assert map_class("Other") is None
    assert map_class("Traditional") is None


def test_upper_body_box_keeps_the_top_half_with_padding():
    box = upper_body_box(0.5, 0.5, 0.4, 0.8, 1000, 1000)
    assert box == (280, 80, 720, 520)


def test_upper_body_box_is_clipped_to_the_image():
    box = upper_body_box(0.1, 0.4, 0.4, 0.8, 500, 500)
    assert box[0] == 0 and box[1] == 0
    assert box[2] <= 500 and box[3] <= 500


def test_tiny_crops_are_skipped():
    assert big_enough((0, 0, 64, 64))
    assert not big_enough((0, 0, 63, 200))


def test_minority_class_is_repeated_toward_balance():
    counts = Counter({"formal": 300, "casual": 1700})
    assert repeat_factor(counts, "formal") == 4
    assert repeat_factor(counts, "casual") == 1
