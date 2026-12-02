import csv
import hashlib
import json
import math
import re
import unicodedata
from collections import Counter

from common.paths import ARTIFACTS, DATA, SHARED

SLR35 = DATA / "openslr_javanese" / "slr35" / "utt_spk_text.tsv"
NUSAX = DATA / "nusax" / "datasets" / "lexicon" / "javanese.csv"
FLEURS = DATA / "fleurs_id" / "data" / "id_id"
TRANSCRIPTS = DATA / "inhouse" / "transcripts"
OUT = SHARED / "regional-words.json"
REPORT = ARTIFACTS / "regional" / "words.json"

TOKEN = re.compile(r"[a-z]+(?:-[a-z]+)*")
TAG = re.compile(r"\[[A-Z]+\]")
MIN_COUNT = 20
MAX_CAPITAL_SHARE = 0.5
MIN_LENGTH = 3
MARGIN_GRID = (3.0, 2.5, 2.0, 1.5, 1.0)
UNSEEN_MAX_ZIPF = 1.0
ENGLISH_MAX_ZIPF = 4.0
LOAN_MIN_ZIPF = 2.5
LOAN_ENDINGS = (
    ("isasi", "ization"),
    ("itas", "ity"),
    ("isme", "ism"),
    ("asi", "ation"),
    ("if", "ive"),
)
EVAL_SHARE = 0.1
MAX_FALSE_PER_1000 = 0.5
FALSE_SETS = ("fleurs_indonesian", "inhouse_indonesian", "inhouse_english")


def fold(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch)).lower()


def tokens(text: str) -> list[str]:
    return TOKEN.findall(fold(text))


def held_out(speaker: str, share: float = EVAL_SHARE) -> bool:
    return int(hashlib.sha1(speaker.encode()).hexdigest(), 16) % 1000 < share * 1000


def read_tsv(path) -> list[list[str]]:
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE))


def read_slr35(path=SLR35) -> list[tuple[str, str]]:
    return [(row[1], row[2]) for row in read_tsv(path) if len(row) >= 3]


def counts(sentences: list[str]) -> tuple[Counter, Counter]:
    total, capital = Counter(), Counter()
    for sentence in sentences:
        for i, raw in enumerate(sentence.split()):
            for word in tokens(raw):
                total[word] += 1
                if i > 0 and raw[:1].isupper():
                    capital[word] += 1
    return total, capital


def nusax_words(path=NUSAX) -> set[str]:
    with open(path, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    out = set()
    for row in rows:
        indonesian = set(tokens(row["indonesian"] or ""))
        out.update(w for w in tokens(row["javanese"] or "") if w not in indonesian)
    return out


def zipf(word: str, language: str) -> float:
    from wordfreq import zipf_frequency

    return zipf_frequency(word, language)


def corpus_zipf(count: int, total_tokens: int) -> float:
    return math.log10(count / total_tokens * 1e9) if count else 0.0


def loan_forms(word: str) -> list[str]:
    return [word[: -len(end)] + english for end, english in LOAN_ENDINGS if word.endswith(end)]


def loan_zipf(word: str) -> float:
    return max((zipf(form, "en") for form in loan_forms(word)), default=0.0)


def frequencies(word: str, n: int, tokens_seen: int) -> dict:
    return {
        "jv": corpus_zipf(n, tokens_seen),
        "id": zipf(word, "id"),
        "en": zipf(word, "en"),
        "loan": loan_zipf(word),
    }


def candidates(total: Counter, capital: Counter, extra: set[str]) -> dict[str, dict]:
    tokens_seen = sum(total.values())
    out = {}
    for word, n in total.items():
        if n < MIN_COUNT or len(word) < MIN_LENGTH or capital[word] / n > MAX_CAPITAL_SHARE:
            continue
        out[word] = frequencies(word, n, tokens_seen)
    for word in extra:
        if len(word) >= MIN_LENGTH and word not in out:
            out[word] = frequencies(word, total.get(word, 0), tokens_seen)
    return out


def select(cands: dict[str, dict], margin: float) -> set[str]:
    out = set()
    for word, c in cands.items():
        other = max(c["id"], c["en"])
        if c["en"] >= ENGLISH_MAX_ZIPF or c.get("loan", 0.0) >= LOAN_MIN_ZIPF:
            continue
        if c["jv"] - other >= margin or (other < UNSEEN_MAX_ZIPF and c["jv"] == 0.0):
            out.add(word)
    return out


def indonesian_texts() -> list[str]:
    texts = []
    for name in ("dev.tsv", "test.tsv"):
        path = FLEURS / name
        if path.exists():
            texts += [row[2] for row in read_tsv(path) if len(row) > 2]
    return texts


def inhouse_texts() -> dict[str, list[str]]:
    out: dict[str, list[str]] = {"id": [], "en": []}
    for path in sorted(TRANSCRIPTS.glob("*.tsv")):
        language = "en" if path.stem.endswith("_en") else "id"
        with open(path, encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))
        out[language] += [TAG.sub(" ", r["verbatim"] or r["draft"] or "") for r in rows]
    return out


def flagged(texts: list[str], words: set[str]) -> dict:
    n_words = 0
    hits = Counter()
    sentences_hit = 0
    for text in texts:
        toks = tokens(text)
        found = [w for w in toks if w in words]
        n_words += len(toks)
        hits.update(found)
        sentences_hit += bool(found)
    return {
        "sentences": len(texts),
        "words": n_words,
        "flagged_per_1000_words": round(1000 * sum(hits.values()) / max(1, n_words), 3),
        "sentences_with_a_flag": round(sentences_hit / max(1, len(texts)), 4),
        "top": hits.most_common(10),
    }


def choose(grid: dict) -> float:
    safe = [
        float(m)
        for m, g in grid.items()
        if all(g[k]["flagged_per_1000_words"] <= MAX_FALSE_PER_1000 for k in FALSE_SETS)
    ]
    return min(safe) if safe else max(MARGIN_GRID)


def main() -> None:
    slr = read_slr35()
    total, capital = counts([text for speaker, text in slr if not held_out(speaker)])
    cands = candidates(total, capital, nusax_words())
    javanese_eval = [text for speaker, text in slr if held_out(speaker)]
    indonesian = indonesian_texts()
    inhouse = inhouse_texts()
    grid = {}
    for m in MARGIN_GRID:
        words = select(cands, m)
        grid[str(m)] = {
            "words": len(words),
            "javanese_held_out": flagged(javanese_eval, words),
            "fleurs_indonesian": flagged(indonesian, words),
            "inhouse_indonesian": flagged(inhouse["id"], words),
            "inhouse_english": flagged(inhouse["en"], words),
        }
    chosen = choose(grid)
    words = sorted(select(cands, chosen))
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(
        json.dumps({"chosen_margin": chosen, "grid": grid}, indent=2) + "\n", encoding="utf-8"
    )
    OUT.write_text(
        json.dumps(
            {
                "version": "0.1.0",
                "language": "jv",
                "rule": "a transcript word is a regional-language word when its lowercase, "
                "accent-free form is in words",
                "selection": f"words seen at least {MIN_COUNT} times in OpenSLR 35 Javanese "
                f"transcripts (90% of speakers) or written as Javanese in the NusaX lexicon, at "
                f"least {MIN_LENGTH} letters, mostly lowercase, and at least {chosen} Zipf more "
                f"frequent in that Javanese text than in wordfreq Indonesian and English (NusaX "
                f"words missing from the corpus need Zipf below {UNSEEN_MAX_ZIPF} in both); "
                f"words with an English Zipf of {ENGLISH_MAX_ZIPF} or more, or loanwords whose "
                f"English form (-if to -ive, -asi to -ation and so on) has a Zipf of "
                f"{LOAN_MIN_ZIPF} or more, are never listed",
                "licence": "Derived from OpenSLR 35 (Google, CC BY-SA 4.0) and NusaX "
                "(Winata et al., CC BY-SA 4.0); this list is shared under CC BY-SA 4.0.",
                "words": words,
            },
            ensure_ascii=False,
            indent=0,
        )
        + "\n",
        encoding="utf-8",
    )
    for z, g in grid.items():
        print(
            z,
            g["words"],
            "jv",
            g["javanese_held_out"]["flagged_per_1000_words"],
            g["javanese_held_out"]["sentences_with_a_flag"],
            "| fleurs",
            g["fleurs_indonesian"]["flagged_per_1000_words"],
            "| inhouse id",
            g["inhouse_indonesian"]["flagged_per_1000_words"],
            "en",
            g["inhouse_english"]["flagged_per_1000_words"],
        )
    print("chosen", chosen, len(words), "words")


if __name__ == "__main__":
    main()
