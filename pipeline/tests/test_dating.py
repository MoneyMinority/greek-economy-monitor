from gem.dating import recessions, turning_points


def test_one_recession_with_depth():
    y = [100, 101, 102, 103, 104, 102, 100, 98, 99, 100, 101, 102]
    (peak, trough, depth), = recessions(list(range(12)), y)
    assert (peak, trough) == (4, 7)
    assert round(depth, 1) == -5.8


def test_single_quarter_fall_is_no_recession():
    assert recessions(list(range(12)), [1, 2, 3, 4, 5, 4.9, 6, 7, 8, 9, 10, 11]) == []


def test_recession_still_open_has_no_trough():
    (peak, trough, _), = recessions(list(range(9)), [1, 2, 3, 4, 5, 6, 5, 4, 3])
    assert (peak, trough) == (5, None)


def test_peaks_and_troughs_alternate():
    y = [1, 2, 3, 5, 4, 3, 4, 6, 8, 9, 7, 6, 5, 6, 7, 8]
    kinds = [k for _, k in turning_points(y)]
    assert all(a != b for a, b in zip(kinds, kinds[1:]))
