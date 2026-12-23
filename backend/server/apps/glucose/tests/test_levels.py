import pytest

from apps.glucose.levels import level_for


@pytest.mark.parametrize(
    "value, level",
    [
        (40, "very_low"),
        (53, "very_low"),
        (54, "low"),
        (69, "low"),
        (70, "target"),
        (180, "target"),
        (181, "high"),
        (250, "high"),
        (251, "very_high"),
        (500, "very_high"),
    ],
)
def test_five_ranges(value, level):
    assert level_for(value) == level


def test_out_of_range_has_no_number():
    assert level_for(None, "low") == "out_low"
    assert level_for(None, "high") == "out_high"


@pytest.mark.parametrize("mark", [None, "", "ok", "unknown"])
def test_no_number_and_no_mark_cannot_be_judged(mark):
    assert level_for(None, mark) is None
