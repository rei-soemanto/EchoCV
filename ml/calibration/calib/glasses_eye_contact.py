import json

import numpy as np
import pandas as pd

from calib.environment import glasses_labels
from calib.inhouse_calibrate import (
    CONTACT_NEG,
    CONTACT_POS,
    add_baselines,
    errors,
    labelled,
    load,
    prf,
)
from calib.inhouse_calibrate import OUT as INHOUSE_OUT
from calib.paths import RESULTS

OUT = RESULTS / "glasses_eye_contact.json"


def fold_params(inhouse: dict) -> dict[str, dict]:
    return {f["held_out"]: f["params"] for f in inhouse["eye_contact"]["folds"]}


def predict(d: pd.DataFrame, params: dict[str, dict]) -> np.ndarray:
    pred = np.zeros(len(d), dtype=bool)
    for person, p in params.items():
        mask = (d["person"] == person).to_numpy()
        if mask.any():
            pred[mask] = errors(d[mask], p["kX"], p["kY"]) <= p["toleranceDeg"]
    return pred


def rates(d: pd.DataFrame, pred: np.ndarray) -> dict:
    y = d["y"].to_numpy()
    out = prf(y, pred)
    out["contact_rate_looking_at_camera"] = round(float(pred[y].mean()), 3) if y.any() else None
    out["contact_rate_looking_away"] = round(float(pred[~y].mean()), 3) if (~y).any() else None
    out["f1"] = round(out["f1"], 3)
    out["precision"] = round(out["precision"], 3)
    out["recall"] = round(out["recall"], 3)
    return out


def summarise(d: pd.DataFrame, pred: np.ndarray) -> dict:
    out = {"sessions": {}, "groups": {}}
    for sid, idx in d.groupby("sid").groups.items():
        mask = d.index.isin(idx)
        out["sessions"][sid] = {
            "glasses": bool(d.loc[mask, "glasses"].iloc[0]),
            **rates(d[mask], pred[mask]),
        }
    for name, flag in (("glasses", True), ("no_glasses", False)):
        mask = (d["glasses"] == flag).to_numpy()
        sessions = [s for s, v in out["sessions"].items() if v["glasses"] == flag]
        out["groups"][name] = {
            "sessions": sessions,
            "pooled": rates(d[mask], pred[mask]),
            "mean_session_f1": round(
                float(np.mean([out["sessions"][s]["f1"] for s in sessions])), 3
            ),
        }
    return out


def main() -> None:
    inhouse = json.loads(INHOUSE_OUT.read_text(encoding="utf-8"))
    glasses = glasses_labels()
    df = add_baselines(load())
    d = labelled(df, CONTACT_POS, CONTACT_NEG)
    d = d[d["sid"].isin(glasses)].copy()
    d["glasses"] = d["sid"].map(glasses)
    result = {
        "method": "leave one person out: each person is scored with the eye-contact constants "
        "fitted on the other people (results/inhouse.json folds); positives are the upright "
        "and smile clips, negatives the looking_away clip",
        **summarise(d, predict(d, fold_params(inhouse))),
    }
    OUT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result["groups"], indent=2))
    for sid, v in result["sessions"].items():
        print(sid, v["glasses"], v["f1"], v["n"], v["contact_rate_looking_away"])


if __name__ == "__main__":
    main()
