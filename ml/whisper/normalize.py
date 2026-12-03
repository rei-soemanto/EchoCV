import json
import re
from collections import Counter

from common.paths import SHARED

EEE, UM, HMM = "[EEE]", "[UM]", "[HMM]"
TOKENS = (EEE, UM, HMM)

_SPEECH = json.loads((SHARED / "speech.json").read_text(encoding="utf-8"))
FORMS = {form: token for token, forms in _SPEECH["vocalFillerForms"].items() for form in forms}
_DRAWN = _SPEECH["drawnOutFiller"]
DRAWN_OUT = re.compile(
    "([" + _DRAWN["vowels"] + "])" + chr(92) + "1{" + str(_DRAWN["minLength"] - 1) + ",}h*"
)

_EDGE = re.compile(r"^([^\w\[\]]*)(.*?)([^\w\[\]]*)$")
_TOKEN_RE = re.compile(r"\[(EEE|UM|HMM)\]")


def _map_word(word: str) -> str:
    lead, core, trail = _EDGE.match(word).groups()
    token = FORMS.get(core.lower())
    if token is None and DRAWN_OUT.fullmatch(core.lower()):
        token = _DRAWN["token"]
    return f"{lead}{token}{trail}" if token else word


def to_target(text: str, lowercase: bool = False) -> str:
    if lowercase:
        text = text.lower()
    return " ".join(_map_word(w) for w in text.split())


def filler_counts(text: str) -> Counter:
    return Counter(_TOKEN_RE.findall(to_target(text)))


def filler_prf(refs: list[str], hyps: list[str]) -> dict:
    stats = {t: Counter() for t in ("EEE", "UM", "HMM", "all")}
    for ref, hyp in zip(refs, hyps, strict=True):
        rc, hc = filler_counts(ref), filler_counts(hyp)
        for t in ("EEE", "UM", "HMM"):
            tp = min(rc[t], hc[t])
            for key in (t, "all"):
                stats[key]["tp"] += tp
                stats[key]["fp"] += hc[t] - tp
                stats[key]["fn"] += rc[t] - tp
    out = {}
    for key, s in stats.items():
        p = s["tp"] / (s["tp"] + s["fp"]) if s["tp"] + s["fp"] else 0.0
        r = s["tp"] / (s["tp"] + s["fn"]) if s["tp"] + s["fn"] else 0.0
        f = 2 * p * r / (p + r) if p + r else 0.0
        out[key] = {"precision": p, "recall": r, "f1": f, "support": s["tp"] + s["fn"]}
    return out


def for_wer(text: str) -> str:
    text = _TOKEN_RE.sub(" ", to_target(text)).lower()
    text = re.sub(r"[^\w\s'-]", " ", text)
    return " ".join(text.split())
