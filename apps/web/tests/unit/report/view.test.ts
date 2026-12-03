import { describe, expect, it, vi } from "vitest";

import rubric from "@echocv/shared/rubric.json";
import type { SpeechMetrics } from "@/lib/db/speech";
import { fillerText } from "@/lib/scoring/report";
import type { Band } from "@/lib/scoring/score";
import { estimate } from "@/components/ui/progress-bar";
import {
  repeatedWords,
  reportSummary,
  decimal,
  fastestWindow,
  fastStretches,
  fillerTarget,
  focusAreas,
  hasPendingContent,
  loadReport,
  reportEmailHref,
  sessionClothing,
  sessionStats,
  strongest,
  timecode,
  flaggedWords,
  transcriptLines,
  type ReportView,
} from "@/lib/report/view";

const ID = "11111111-1111-4111-8111-111111111111";

function reply(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function fakeFetch(...responses: (Response | Error)[]) {
  const calls: { url: string; method: string }[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), method: init?.method ?? "GET" });
    const next = responses.shift();
    if (!next || next instanceof Error) throw next ?? new Error("no more responses");
    return next;
  });
  return { fetch: fn as unknown as typeof fetch, calls };
}

const speech = (over: Partial<SpeechMetrics> = {}): SpeechMetrics => ({
  answerIndex: 0,
  language: "id",
  durationMs: 60_000,
  speechMs: 30_000,
  transcript: "",
  words: [],
  fillers: [],
  pauses: [],
  speakingRateWps: 2,
  syllablesPerSecond: 4,
  prosody: { pitchMeanHz: 0, pitchStdHz: 0, volumeMeanDb: 0 },
  ...over,
});

const word = (text: string, startMs: number) => ({ text, startMs, endMs: startMs + 300, language: "id" as const });

describe("loadReport", () => {
  it("returns the saved report", async () => {
    const f = fakeFetch(reply(200, { overallScore: 70, answers: [] }));
    const result = await loadReport(ID, false, f.fetch);
    expect(result).toMatchObject({ ok: true, report: { overallScore: 70 } });
    expect(f.calls).toEqual([{ url: `/api/reports?session_id=${ID}`, method: "GET" }]);
  });

  it("builds the report first when none is saved yet", async () => {
    const f = fakeFetch(reply(404), reply(201), reply(200, { overallScore: 70, answers: [] }));
    const result = await loadReport(ID, false, f.fetch);
    expect(result.ok).toBe(true);
    expect(f.calls.map((c) => c.method)).toEqual(["GET", "POST", "GET"]);
  });

  it("scores again without reading first when asked to rebuild", async () => {
    const f = fakeFetch(reply(201), reply(200, { overallScore: 70, answers: [] }));
    expect((await loadReport(ID, true, f.fetch)).ok).toBe(true);
    expect(f.calls.map((c) => c.method)).toEqual(["POST", "GET"]);
  });

  it("shares one request between simultaneous calls", async () => {
    const f = fakeFetch(reply(404), reply(201), reply(200, { overallScore: 70, answers: [] }));
    const [a, b] = await Promise.all([loadReport(ID, false, f.fetch), loadReport(ID, false, f.fetch)]);
    expect(a).toBe(b);
    expect(f.calls).toHaveLength(3);
  });

  it("explains in Indonesian why the report cannot be built", async () => {
    const f = fakeFetch(reply(404), reply(409, { error: "No analysed answers in this session yet." }));
    expect(await loadReport(ID, false, f.fetch)).toEqual({
      ok: false,
      status: 409,
      message: "Belum ada jawaban yang selesai dianalisis di sesi ini.",
    });
  });

  it("reports a network failure without a status", async () => {
    expect(await loadReport(ID, false, fakeFetch(new TypeError("offline")).fetch)).toMatchObject({ ok: false, status: null });
  });
});

describe("report helpers", () => {
  it("estimates a wait without ever claiming it is done", () => {
    expect(estimate(0, 10_000)).toBe(0);
    expect(estimate(10_000, 10_000)).toBeCloseTo(0.632, 2);
    expect(estimate(10_000_000, 10_000)).toBe(0.95);
    expect(estimate(-5, 0)).toBe(0);
  });

  it("takes the filler target from the session language's band, else the shared one", () => {
    const band = (language: "any" | "id" | "en", ideal_high: unknown) =>
      ({ dimension: "fillers", language, metric: "fillers_per_minute", ideal_low: 0, ideal_high, zero_low: 0, zero_high: 20, version: "1" }) as Band;
    expect(fillerTarget([band("any", "1.3272")], "id")).toBe(1.3272);
    expect(fillerTarget([band("any", 1.3), band("en", 2)], "en")).toBe(2);
    expect(fillerTarget([band("any", 1.3), band("en", 2)], "id")).toBe(1.3);
    expect(fillerTarget([], "id")).toBeNull();
  });

  it("formats timecodes and decimals", () => {
    expect(timecode(0)).toBe("00:00");
    expect(timecode(72_900)).toBe("01:12");
    expect(timecode(-1)).toBe("00:00");
    expect(decimal(2.44)).toBe("2,4");
    expect(decimal(3)).toBe("3");
  });

  it("puts vocal fillers back and marks only the fillers", () => {
    const lines = transcriptLines(
      speech({
        words: [word("Saya", 0), word("anu", 800), word("senang.", 1200), word("Terima", 2000), word("kasih", 2400)],
        fillers: [
          { token: "[EEE]", startMs: 250, endMs: 900, kind: "vocal" },
          { token: "anu", startMs: 800, endMs: 1100, kind: "lexical" },
        ],
      }),
    );
    expect(lines.map((l) => l.atMs)).toEqual([0, 2000]);
    expect(lines[0].parts).toEqual([
      { text: "Saya", filler: false, unclear: false, regional: false },
      { text: "eee", filler: true, unclear: false, regional: false },
      { text: "anu", filler: true, unclear: false, regional: false },
      { text: "senang.", filler: false, unclear: false, regional: false },
    ]);
    expect(lines[1].parts.some((p) => p.filler)).toBe(false);
  });

  it("marks unclear and regional-language words but never a filler", () => {
    const min = rubric.clarity.articulation.minConfidence;
    const metrics = speech({
      words: [
        { ...word("Saya", 0), confidence: 0.99 },
        { ...word("ora", 400), confidence: 0.2, regional: true },
        { ...word("arsitektur,", 800), confidence: min / 2 },
        { ...word("anu", 1200), confidence: min / 2 },
        { ...word("lama.", 1600) },
      ],
      fillers: [{ token: "anu", startMs: 1200, endMs: 1500, kind: "lexical" }],
    });
    expect(transcriptLines(metrics)[0].parts.map((p) => [p.text, p.unclear, p.regional])).toEqual([
      ["Saya", false, false],
      ["ora", false, true],
      ["arsitektur,", true, false],
      ["anu", false, false],
      ["lama.", false, false],
    ]);
    expect(flaggedWords(metrics)).toEqual({ unclear: ["arsitektur"], regional: ["ora"] });
  });

  it("lists unclear words only when the answer has more than usual", () => {
    const { minConfidence, idealMaxPct } = rubric.clarity.articulation;
    const count = Math.ceil(100 / idealMaxPct) + 1;
    const words = Array.from({ length: count }, (_, i) => ({ ...word(`kata${i}`, i * 300), confidence: 0.99 }));
    words[0] = { ...words[0], confidence: minConfidence / 2 };
    const metrics = speech({ words, fillers: [] });
    expect(flaggedWords(metrics).unclear).toEqual([]);
    expect(transcriptLines(metrics).flatMap((l) => l.parts).some((p) => p.unclear)).toBe(false);
  });

  it("leads with the aspects that cost the most points, each with a next step", () => {
    const answers = [
      { scores: { content: 70, content_feedback: { strength: "", improvement: "Jawaban satu." } } },
      { scores: { content: 40, content_feedback: { strength: "", improvement: "Sebutkan hasilnya." } } },
      { scores: null },
    ] as unknown as ReportView["answers"];
    const report = {
      answers,
      dimensionScores: [
        { id: "smile", score: 0 },
        { id: "pace", score: 100 },
        { id: "fillers", score: 30 },
        { id: "content", score: 55 },
        { id: "pauses", score: 80 },
        { id: "voice", score: 90 },
      ],
    };
    expect(focusAreas(report).map((a) => a.id)).toEqual(["content", "fillers", "pauses"]);
    expect(focusAreas(report)[0].nextStep).toBe("Sebutkan hasilnya.");
    expect(focusAreas(report)[1].nextStep).toContain("jeda satu napas");
    expect(strongest(report)).toEqual({ id: "pace", score: 100 });
  });

  it("has nothing to work on at full marks, and no strongest aspect among the weak ones", () => {
    expect(focusAreas({ answers: [], dimensionScores: [{ id: "pace", score: 100 }] })).toEqual([]);
    expect(strongest({ answers: [], dimensionScores: [{ id: "pace", score: 60 }] })).toBeNull();
    expect(strongest({ answers: [], dimensionScores: [] })).toBeNull();
    expect(focusAreas({ answers: [], dimensionScores: [{ id: "content", score: 50 }] })[0].nextStep).toContain("hasil yang bisa diukur");
  });

  it("every weighted aspect has a next step", () => {
    for (const { id, weight } of rubric.dimensions) {
      if (weight > 0) expect(focusAreas({ answers: [], dimensionScores: [{ id, score: 1 }] })[0].nextStep).not.toBe("");
    }
  });

  it("shows vocal fillers in words people read", () => {
    expect(fillerText("[EEE]")).toBe("eee");
    expect(fillerText("anu")).toBe("anu");
  });

  it("totals the session stats over answers with speech", () => {
    const answers = [
      {
        speechMetrics: speech({
          words: Array.from({ length: 60 }, (_, i) => word("a", i * 500)),
          fillers: [{ token: "eee", startMs: 0, endMs: 1, kind: "vocal" }],
          pauses: [
            { startMs: 0, endMs: 3000, long: true },
            { startMs: 5000, endMs: 5500, long: false },
          ],
        }),
      },
      { speechMetrics: speech({ speakingRateWps: 1, fillers: [{ token: "um", startMs: 0, endMs: 1, kind: "vocal" }] }) },
      { speechMetrics: null },
    ] as unknown as ReportView["answers"];
    expect(sessionStats(answers)).toEqual({ fillersPerMinute: 1, longPauses: 1, wordsPerMinute: 90 });
    expect(sessionStats([])).toEqual({ fillersPerMinute: null, longPauses: 0, wordsPerMinute: null });
  });
});

describe("fastStretches", () => {
  const burst = (fromMs: number, toMs: number, everyMs: number) =>
    Array.from({ length: Math.floor((toMs - fromMs) / everyMs) }, (_, i) => word(`w${fromMs + i}`, fromMs + i * everyMs));
  const metrics = speech({
    durationMs: 90_000,
    words: [...burst(0, 15_000, 250), ...burst(15_000, 45_000, 1_000), ...burst(45_000, 60_000, 250), ...burst(60_000, 90_000, 1_000)],
  });

  it("marks every too-fast stretch once, in time order, not only the fastest", () => {
    const found = fastStretches(metrics, 150, 15_000);
    expect(found.map((s) => [s.startMs, s.endMs])).toEqual([
      [0, 15_000],
      [45_000, 60_000],
    ]);
    expect(found.every((s) => s.wordsPerMinute > 150)).toBe(true);
    for (let i = 1; i < found.length; i++) expect(found[i].startMs).toBeGreaterThanOrEqual(found[i - 1].endMs);
  });

  it("keeps the fastest ones when there are more than the limit", () => {
    const one = fastStretches(metrics, 150, 15_000, 1);
    expect(one).toHaveLength(1);
    expect(one[0].wordsPerMinute).toBe(fastestWindow(metrics, 15_000)!.wordsPerMinute);
  });

  it("finds nothing when the whole answer is at a comfortable pace", () => {
    expect(fastStretches(metrics, 1_000, 15_000)).toEqual([]);
    expect(fastStretches(speech({ durationMs: 5_000, words: burst(0, 5_000, 100) }), 150, 15_000)).toEqual([]);
  });
});

describe("fastestWindow", () => {
  const word = (text: string, startMs: number) => ({ text, startMs, endMs: startMs + 200, language: "id" as const });
  const slow = Array.from({ length: 20 }, (_, i) => word("pelan", i * 1500));
  const fast = Array.from({ length: 60 }, (_, i) => word("cepat", 30_000 + i * 250));
  const speech = { words: [...slow, ...fast], fillers: [], pauses: [], durationMs: 60_000 };

  it("finds the 15-second stretch with the most words per minute", () => {
    const window = fastestWindow(speech);
    expect(window).not.toBeNull();
    expect(window!.startMs).toBe(30_000);
    expect(window!.endMs).toBe(45_000);
    expect(window!.wordsPerMinute).toBe(240);
    expect(window!.text.startsWith("cepat")).toBe(true);
  });

  it("does not count pauses as speaking time or lexical fillers as words", () => {
    const withPause = { ...speech, pauses: [{ startMs: 37_500, endMs: 45_000, long: true }] };
    expect(fastestWindow(withPause)!.wordsPerMinute).toBeGreaterThan(240);
    const lexical = { ...speech, fillers: fast.map((w) => ({ token: "jadi", startMs: w.startMs, endMs: w.endMs, kind: "lexical" as const })) };
    expect(fastestWindow(lexical)!.text.includes("cepat")).toBe(false);
  });

  it("skips answers shorter than the window", () => {
    expect(fastestWindow({ ...speech, durationMs: 10_000 })).toBeNull();
  });
});

describe("hasPendingContent", () => {
  it("follows each answer's own status, not the saved report flag", () => {
    expect(hasPendingContent({ answers: [{ status: "analyzed", contentStatus: "pending" }] as never })).toBe(true);
    expect(hasPendingContent({ answers: [{ status: "analyzed", contentStatus: "not_scored" }] as never })).toBe(false);
    expect(hasPendingContent({ answers: [{ status: "skipped", contentStatus: "pending" }] as never })).toBe(false);
  });
});

describe("reportEmailHref", () => {
  it("opens the mail app with the scores, the disclaimer and the report link", () => {
    const href = reportEmailHref(
      { overallScore: 78, dimensionScores: [{ id: "pace", score: 60 }], answers: [] },
      "Backend developer",
      "https://echocv.test/report/1",
      { pace: "Kecepatan bicara" },
    );
    expect(href.startsWith("mailto:?subject=")).toBe(true);
    const body = decodeURIComponent(href.split("&body=")[1]);
    expect(body).toContain("Skor latihan: 78 dari 100");
    expect(body).toContain("- Kecepatan bicara: 60");
    expect(body).toContain("bukan prediksi hasil wawancara kerja");
    expect(body).toContain("https://echocv.test/report/1");
  });
});

describe("sessionClothing", () => {
  const answer = (clothing: { label: "formal" | "casual" | "unsure"; formalProb: number; samples: number } | null) =>
    ({
      answerIndex: 0,
      question: "q",
      status: "analyzed",
      speechMetrics: null,
      visualMetrics: { answerIndex: 0, durationMs: 1, eyeContactPct: 0, smilePct: 0, events: [], clothing },
      scores: null,
    }) as ReportView["answers"][number];

  it("weights each answer by its number of samples", () => {
    const result = sessionClothing([
      answer({ label: "formal", formalProb: 0.9, samples: 3 }),
      answer({ label: "casual", formalProb: 0.1, samples: 1 }),
    ], 0.6);
    expect(result).toEqual({ label: "formal", formalProb: 0.7, samples: 4 });
  });

  it("is empty when no answer has a clothing result", () => {
    expect(sessionClothing([answer(null)], 0.8)).toBeNull();
    expect(sessionClothing([], 0.8)).toBeNull();
  });

  it("says unsure when the answers disagree", () => {
    const result = sessionClothing([
      answer({ label: "formal", formalProb: 0.95, samples: 2 }),
      answer({ label: "casual", formalProb: 0.05, samples: 2 }),
    ], 0.8);
    expect(result?.label).toBe("unsure");
  });
});

describe("reportSummary", () => {
  const labels = { content: "Isi jawaban", fillers: "Kata pengisi", pace: "Kecepatan bicara", pauses: "Jeda" };
  const answer = (over: Partial<SpeechMetrics>) =>
    ({ answerIndex: 0, question: "q", status: "analyzed", speechMetrics: speech(over), visualMetrics: null, scores: null }) as ReportView["answers"][number];

  it("finds back-to-back repeats, ignoring case, punctuation and lexical fillers", () => {
    const words = [word("Saya", 0), word("saya,", 400), word("ya", 800), word("ya", 1200), word("tim", 1600)];
    const fillers = [{ token: "ya", startMs: 1200, endMs: 1500, kind: "lexical" as const }];
    expect(repeatedWords({ words, fillers })).toEqual(["saya"]);
  });

  it("says how it went, then the weakest points, at most four, ending with the strength", () => {
    const report = {
      overallScore: 72,
      dimensionScores: [
        { id: "content", score: 50 },
        { id: "fillers", score: 40 },
        { id: "pace", score: 100 },
      ],
      answers: [
        answer({
          durationMs: 60_000,
          words: [word("saya", 0), word("saya", 400)],
          fillers: [1, 2, 3, 4].map((i) => ({ token: "[EEE]", startMs: i * 1000, endMs: i * 1000 + 200, kind: "vocal" as const })),
          pauses: [{ startMs: 5000, endMs: 8000, long: true }],
        }),
      ],
    };
    const summary = reportSummary(report, labels, 1.3, "id");
    expect(summary.verdict).toContain("cukup baik");
    expect(summary.points).toEqual([
      "Perlu ditingkatkan: Isi jawaban.",
      "Perlu ditingkatkan: Kata pengisi.",
      "Ada 1 pengulangan kata, misalnya \u201csaya saya\u201d.",
      "Paling kuat: Kecepatan bicara.",
    ]);
  });

  it("stays short for a strong session, and has no target line without a band", () => {
    const report = { overallScore: 91, dimensionScores: [{ id: "pace", score: 100 }], answers: [answer({ fillers: [] })] };
    expect(reportSummary(report, { pace: "Speaking pace" }, null, "en")).toEqual({
      verdict: "The interview went well.",
      points: ["Strongest: Speaking pace."],
    });
    expect(reportSummary({ ...report, overallScore: 40 }, labels, null, "id").verdict).toContain("perlu banyak latihan");
  });
});
