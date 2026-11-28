import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

type Row = Record<string, unknown>;

export type AccountExport = {
  exportedAt: string;
  account: { email: string | null; createdAt: string };
  profile: Row | null;
  consents: Row | null;
  sessions: Row[];
  questions: Row[];
  answers: Row[];
  reports: Row[];
};

const PAGE = { width: 595.28, height: 841.89, margin: 50 };
const SIZE = { title: 18, heading: 13, body: 10 };
const LINE = 1.45;
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

export function winAnsi(text: string): string {
  return [...text.replace(/\r?\n|\t/g, " ")]
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(ch)) return ch;
      const plain = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
      return plain && [...plain].every((c) => c.codePointAt(0)! <= 0x7e) ? plain : "?";
    })
    .join("");
}

export function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of winAnsi(text).split(" ").filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
      let cut = line.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

const yesNo = (value: unknown) => (value ? "Ya" : "Tidak");
const text = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : String(value));
const date = (value: unknown) => (typeof value === "string" ? value.slice(0, 10) : "-");

const LEVELS: Record<string, string> = {
  internship: "Magang",
  fresh_graduate: "Lulusan baru",
  junior: "Junior",
  mid_level: "Menengah",
};
const LANGUAGES: Record<string, string> = { id: "Bahasa Indonesia", en: "English" };
const MODES: Record<string, string> = { live: "Live", upload: "Unggah" };
const STATUSES: Record<string, string> = {
  in_progress: "Berlangsung",
  finished: "Selesai",
  cancelled: "Dibatalkan",
  analyzed: "Dianalisis",
  skipped: "Dilewati",
  failed: "Gagal",
  pending: "Menunggu",
};
const SCORE_LABELS: Record<string, string> = {
  eye_contact: "Kontak mata",
  smile: "Senyum",
  posture: "Postur",
  fillers: "Kata pengisi",
  pace: "Kecepatan bicara",
  pauses: "Jeda",
  voice: "Suara",
  content: "Isi jawaban",
};

class Writer {
  private page!: PDFPage;
  private y = 0;

  constructor(
    private readonly doc: PDFDocument,
    private readonly regular: PDFFont,
    private readonly bold: PDFFont,
  ) {
    this.newPage();
  }

  private newPage() {
    this.page = this.doc.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - PAGE.margin;
  }

  private ensure(height: number) {
    if (this.y - height < PAGE.margin) this.newPage();
  }

  write(value: string, { size = SIZE.body, bold = false, indent = 0, gap = 0 } = {}) {
    const font = bold ? this.bold : this.regular;
    const width = PAGE.width - PAGE.margin * 2 - indent;
    this.y -= gap;
    for (const line of wrapText(value, font, size, width)) {
      this.ensure(size * LINE);
      this.y -= size * LINE;
      this.page.drawText(line, { x: PAGE.margin + indent, y: this.y, size, font, color: rgb(0.1, 0.1, 0.1) });
    }
  }

  field(label: string, value: string, indent = 0) {
    this.write(`${label}: ${value}`, { indent });
  }

  heading(value: string) {
    this.write(value, { size: SIZE.heading, bold: true, gap: 14 });
  }
}

export async function accountExportPdf(data: AccountExport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Salinan data EchoCV");
  doc.setCreator("EchoCV");
  const w = new Writer(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));

  w.write("Salinan data EchoCV", { size: SIZE.title, bold: true });
  w.write(`Diekspor pada ${date(data.exportedAt)}. Salinan ini berisi data akun, persetujuan, sesi latihan, transkrip dan skor Anda (UU PDP No. 27/2022).`, { gap: 4 });

  w.heading("Akun");
  w.field("Email", text(data.account.email));
  w.field("Dibuat", date(data.account.createdAt));

  w.heading("Profil");
  if (data.profile) {
    w.field("Nama", text(data.profile.full_name));
    w.field("Tanggal lahir", text(data.profile.date_of_birth));
    w.field("Status", text(data.profile.status));
    w.field("Bidang kerja", text(data.profile.job_field));
    w.field("Bahasa pilihan", LANGUAGES[text(data.profile.preferred_language)] ?? text(data.profile.preferred_language));
  } else w.write("Belum ada profil.");

  w.heading("Persetujuan");
  if (data.consents) {
    w.field("Analisis latihan", yesNo(data.consents.analysis));
    w.field("Rekaman dipakai untuk melatih model", yesNo(data.consents.model_training));
    w.field("Dibagikan ke penilai HR", yesNo(data.consents.hr_rater_sharing));
  } else w.write("Belum ada persetujuan.");

  const sessions = [...data.sessions].sort((a, b) => text(b.created_at).localeCompare(text(a.created_at)));
  w.heading(`Sesi latihan (${sessions.length})`);
  if (!sessions.length) w.write("Belum ada sesi latihan.");
  for (const [n, session] of sessions.entries()) {
    const report = data.reports.find((r) => r.session_id === session.id);
    w.write(`${n + 1}. ${text(session.role)}, ${date(session.created_at)}`, { bold: true, gap: 10 });
    w.field(
      "Tingkat, bahasa, mode",
      `${LEVELS[text(session.level)] ?? text(session.level)}, ${LANGUAGES[text(session.language)] ?? text(session.language)}, ${MODES[text(session.mode)] ?? text(session.mode)}`,
      12,
    );
    w.field("Status", STATUSES[text(session.status)] ?? text(session.status), 12);
    w.field("Skor latihan", report?.overall_score === null || report?.overall_score === undefined ? "-" : `${report.overall_score} dari 100`, 12);

    const questions = data.questions
      .filter((q) => q.session_id === session.id)
      .sort((a, b) => Number(a.position) - Number(b.position));
    for (const question of questions) {
      const answer = data.answers.find((a) => a.session_question_id === question.id);
      w.write(`Pertanyaan ${Number(question.position) + 1}: ${text(question.question_text)}`, { indent: 12, gap: 6, bold: true });
      w.field("Status jawaban", answer ? (STATUSES[text(answer.status)] ?? text(answer.status)) : "Belum dijawab", 24);
      const scores = (answer?.scores ?? {}) as Record<string, unknown>;
      const scored = Object.entries(SCORE_LABELS)
        .filter(([id]) => typeof scores[id] === "number")
        .map(([id, label]) => `${label} ${scores[id]}`);
      if (scored.length) w.field("Skor", scored.join(", "), 24);
      const transcript = answer?.transcript ?? (answer?.speech_metrics as { transcript?: string } | null)?.transcript;
      if (transcript) w.field("Transkrip", text(transcript), 24);
    }
  }

  w.heading("Catatan");
  w.write("Rekaman suara dan video adalah berkas di penyimpanan pribadi dan tidak disertakan. Video unggahan selalu dihapus setelah dianalisis. Skor adalah umpan balik latihan, bukan prediksi hasil wawancara kerja.");
  return doc.save();
}
