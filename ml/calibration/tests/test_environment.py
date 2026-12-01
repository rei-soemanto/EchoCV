import numpy as np
import pandas as pd

from calib.environment import (
    RIGHT_EYE,
    background_busyness,
    check_medians,
    choose_cutoff,
    glare_fraction,
    glasses_labels,
    lens_box,
    person_mask,
)


def test_person_mask_covers_the_face_column_down_to_the_bottom():
    mask = person_mask((10, 20), (0.5, 0.5, 0.1, 0.2))
    assert mask[9, 10]
    assert not mask[0, 10]
    assert not mask[9, 0]
    assert mask[4:, 7:13].all()


def test_busyness_counts_edges_only_outside_the_person():
    gray = np.zeros((40, 80), dtype=np.float32)
    gray[:, ::2] = 255.0
    face = (0.5, 0.5, 0.1, 0.2)
    busy = background_busyness(gray, face, 24)
    assert busy > 0.4
    plain = np.full((40, 80), 120.0, dtype=np.float32)
    plain[20:, 32:48] = np.tile([0.0, 255.0], (20, 8))
    assert background_busyness(plain, face, 24) == 0.0


def test_lens_box_is_wider_than_the_eye_corners():
    points = np.zeros((478, 2))
    points[RIGHT_EYE[0]] = (100.0, 50.0)
    points[RIGHT_EYE[1]] = (120.0, 50.0)
    x1, y1, x2, y2 = lens_box(points, RIGHT_EYE)
    assert x1 < 100 and x2 > 120
    assert y1 < 50 < y2


def test_glare_is_the_bright_share_of_both_lenses():
    points = np.zeros((478, 2))
    points[33], points[133] = (20.0, 20.0), (40.0, 20.0)
    points[362], points[263] = (60.0, 20.0), (80.0, 20.0)
    gray = np.full((50, 100), 90.0, dtype=np.float32)
    assert glare_fraction(gray, points, 200) == 0.0
    gray[15:25, 25:35] = 250.0
    share = glare_fraction(gray, points, 200)
    assert 0.0 < share < 0.5


def test_check_medians_use_whole_checks_only():
    values = pd.Series([0.0] * 10 + [1.0] * 10 + [5.0] * 3)
    assert check_medians(values, 10).tolist() == [0.0, 1.0]


def test_cutoff_never_drops_below_the_floor():
    assert choose_cutoff(np.zeros(20), floor=0.01) == 0.01
    assert choose_cutoff(np.full(20, 0.1), floor=0.01) > 0.1


def test_glasses_labels_read_yes_and_no_only(tmp_path):
    path = tmp_path / "sessions.csv"
    path.write_text("participant,session,glasses\np01,s1,no\np02,s1,yes\np03,s1,\n")
    assert glasses_labels(path) == {"p01_s1": False, "p02_s1": True}
