import numpy as np

from clarity.calibrate import align, auc, norm, regional_pct, unclear_pct
from regional.build_words import (
    candidates,
    choose,
    corpus_zipf,
    counts,
    flagged,
    fold,
    held_out,
    loan_forms,
    select,
    tokens,
)


def test_fold_removes_accents_and_case():
    assert fold("Nggawé Dhasar") == "nggawe dhasar"
    assert tokens("Iki, bocah-bocah!") == ["iki", "bocah-bocah"]


def test_held_out_is_stable_per_speaker():
    assert held_out("a4815") == held_out("a4815")
    share = np.mean([held_out(f"s{i}") for i in range(2000)])
    assert 0.05 < share < 0.15


def test_counts_track_capitalised_words_after_the_first():
    total, capital = counts(["Iki Rudy lan Rudy", "rudy iki"])
    assert total["rudy"] == 3 and capital["rudy"] == 2
    assert capital["iki"] == 0


def test_corpus_zipf_is_per_billion_words():
    assert corpus_zipf(1, 1000) == 6.0
    assert corpus_zipf(0, 1000) == 0.0


def test_select_needs_javanese_to_beat_both_other_languages():
    cands = {
        "ora": {"jv": 7.0, "id": 3.6, "en": 3.1},
        "ngomong": {"jv": 5.0, "id": 4.9, "en": 0.0},
        "sing": {"jv": 7.0, "id": 4.2, "en": 4.5},
        "kowe": {"jv": 0.0, "id": 0.0, "en": 0.0},
    }
    assert select(cands, 2.0) == {"ora", "kowe"}


def test_loanwords_map_back_to_english():
    assert loan_forms("generatif") == ["generative"]
    assert "organization" in loan_forms("organisasi")
    assert loan_forms("ora") == []
    cands = {"generatif": {"jv": 6.0, "id": 0.0, "en": 0.0, "loan": 2.8}}
    assert select(cands, 2.0) == set()


def test_candidates_skip_rare_short_and_name_like_words(monkeypatch):
    monkeypatch.setattr("regional.build_words.zipf", lambda word, language: 0.0)
    total, capital = counts(["ora " * 30 + "Budi " * 30 + "ya " * 30])
    cands = candidates(total, capital, {"kowe"})
    assert "ora" in cands and "kowe" in cands
    assert "ya" not in cands and "budi" not in cands


def test_choose_takes_the_widest_margin_under_the_false_alarm_limit():
    def g(rate):
        return {
            k: {"flagged_per_1000_words": rate}
            for k in ("fleurs_indonesian", "inhouse_indonesian", "inhouse_english")
        }

    assert choose({"3.0": g(0.1), "2.0": g(0.3), "1.0": g(2.0)}) == 2.0


def test_flagged_counts_words_and_sentences():
    out = flagged(["aku ora ngerti", "saya tidak tahu"], {"ora"})
    assert out["words"] == 6
    assert out["sentences_with_a_flag"] == 0.5


def test_align_pairs_substitutions_and_zeroes_deleted_words():
    hyp = [
        {"text": "We", "confidence": 0.9},
        {"text": "call", "confidence": 0.8},
        {"text": "bare", "confidence": 0.3},
    ]
    assert align(["WE", "CALL", "IT", "BEAR"], hyp) == [0.9, 0.8, 0.3, 0.0]
    assert norm("It's,") == "it's"


def test_auc_and_percentages():
    y = np.array([True, True, False, False])
    assert auc(y, np.array([0.9, 0.8, 0.2, 0.1])) == 1.0
    assert unclear_pct([0.1, 0.9, 0.2, 0.95], 0.5) == 50.0
    assert regional_pct([{"regional": True}, {"regional": False}]) == 50.0
    assert unclear_pct([], 0.5) == 0.0
