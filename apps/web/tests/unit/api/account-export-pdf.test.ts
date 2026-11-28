import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { accountExportPdf, winAnsi, wrapText } from "@/lib/account-export-pdf";

describe("account export PDF", () => {
  it("keeps Indonesian text and replaces characters the standard font cannot draw", () => {
    expect(winAnsi("Saya membuat API – “cepat”")).toBe("Saya membuat API – “cepat”");
    expect(winAnsi("Ā line\nbreak 🎯")).toBe("A line break ?");
  });

  it("wraps long text inside the page width", async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const lines = wrapText("kata ".repeat(200), font, 10, 200);
    expect(lines.length).toBeGreaterThan(5);
    for (const line of lines) expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(200);
    for (const line of wrapText("a".repeat(500), font, 10, 200)) expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(200);
  });

  it("builds a multi-page PDF for a long history", async () => {
    const sessions = Array.from({ length: 12 }, (_, i) => ({
      id: `s${i}`,
      role: "Backend developer",
      level: "junior",
      language: "id",
      mode: "live",
      status: "finished",
      created_at: `2026-11-${String(10 + i).padStart(2, "0")}T08:00:00Z`,
    }));
    const questions = sessions.flatMap((s) =>
      [0, 1, 2].map((position) => ({ id: `${s.id}q${position}`, session_id: s.id, position, question_text: "Ceritakan proyek terakhir Anda." })),
    );
    const answers = questions.map((q) => ({
      session_question_id: q.id,
      status: "analyzed",
      transcript: "Saya membangun layanan pembayaran ".repeat(20),
      scores: { content: 70, pace: 90 },
    }));
    const bytes = await accountExportPdf({
      exportedAt: "2026-11-29T00:00:00Z",
      account: { email: "student@example.test", createdAt: "2026-11-01T00:00:00Z" },
      profile: { full_name: "Contoh", date_of_birth: "2004-01-01", status: "student", job_field: "IT", preferred_language: "id" },
      consents: { analysis: true, model_training: false, hr_rater_sharing: false },
      sessions,
      questions,
      answers,
      reports: sessions.map((s) => ({ session_id: s.id, overall_score: 78.5 })),
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(2);
    expect(doc.getTitle()).toBe("Salinan data EchoCV");
  });
});
