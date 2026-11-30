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

const text = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : String(value));
const date = (value: unknown) => (typeof value === "string" ? value.slice(0, 10) : "-");

const LANGUAGES: Record<string, string> = { id: "Bahasa Indonesia", en: "English" };

const COPY = {
  id: {
    yes: "Ya",
    no: "Tidak",
    title: "Salinan data EchoCV",
    intro: (on: string) =>
      `Diekspor pada ${on}. Salinan ini berisi data akun, persetujuan, sesi latihan, transkrip dan skor Anda (UU PDP No. 27/2022).`,
    account: "Akun",
    created: "Dibuat",
    profile: "Profil",
    name: "Nama",
    birth: "Tanggal lahir",
    status: "Status",
    field: "Bidang kerja",
    language: "Bahasa pilihan",
    noProfile: "Belum ada profil.",
    consents: "Persetujuan",
    analysis: "Analisis latihan",
    training: "Rekaman dipakai untuk melatih model",
    hr: "Dibagikan ke penilai HR",
    noConsents: "Belum ada persetujuan.",
    sessions: (n: number) => `Sesi latihan (${n})`,
    noSessions: "Belum ada sesi latihan.",
    details: "Tingkat, bahasa, mode",
    score: "Skor latihan",
    outOf: (score: unknown) => `${score} dari 100`,
    question: (n: number, q: string) => `Pertanyaan ${n}: ${q}`,
    answerStatus: "Status jawaban",
    unanswered: "Belum dijawab",
    scores: "Skor",
    transcript: "Transkrip",
    notes: "Catatan",
    note: "Rekaman suara dan video adalah berkas di penyimpanan pribadi dan tidak disertakan. Rekaman dihapus otomatis 7 hari setelah dianalisis, kecuali audio yang Anda izinkan untuk disimpan. Skor adalah umpan balik latihan, bukan prediksi hasil wawancara kerja.",
    levels: { internship: "Magang", fresh_graduate: "Lulusan baru", junior: "Junior", mid_level: "Menengah" } as Record<string, string>,
    modes: { live: "Live", upload: "Unggah" } as Record<string, string>,
    statuses: {
      in_progress: "Berlangsung",
      finished: "Selesai",
      cancelled: "Dibatalkan",
      analyzed: "Dianalisis",
      skipped: "Dilewati",
      failed: "Gagal",
      pending: "Menunggu",
    } as Record<string, string>,
    scoreLabels: {
      eye_contact: "Kontak mata",
      smile: "Senyum",
      posture: "Postur",
      fillers: "Kata pengisi",
      pace: "Kecepatan bicara",
      pauses: "Jeda",
      voice: "Suara",
      content: "Isi jawaban",
    } as Record<string, string>,
  },
  en: {
    yes: "Yes",
    no: "No",
    title: "Your EchoCV data",
    intro: (on: string) =>
      `Exported on ${on}. This copy holds your account, consents, practice sessions, transcripts and scores (UU PDP No. 27/2022).`,
    account: "Account",
    created: "Created",
    profile: "Profile",
    name: "Name",
    birth: "Date of birth",
    status: "Status",
    field: "Field",
    language: "Preferred language",
    noProfile: "No profile yet.",
    consents: "Consents",
    analysis: "Practice analysis",
    training: "Recordings used to train models",
    hr: "Shared with HR raters",
    noConsents: "No consents yet.",
    sessions: (n: number) => `Practice sessions (${n})`,
    noSessions: "No practice sessions yet.",
    details: "Level, language, mode",
    score: "Practice score",
    outOf: (score: unknown) => `${score} out of 100`,
    question: (n: number, q: string) => `Question ${n}: ${q}`,
    answerStatus: "Answer status",
    unanswered: "Not answered",
    scores: "Scores",
    transcript: "Transcript",
    notes: "Notes",
    note: "Voice and video recordings are files in private storage and are not included. They are deleted automatically 7 days after analysis, except audio you agreed to keep. Scores are practice feedback, not a prediction of a job interview result.",
    levels: { internship: "Internship", fresh_graduate: "Fresh graduate", junior: "Junior", mid_level: "Mid level" } as Record<string, string>,
    modes: { live: "Live", upload: "Upload" } as Record<string, string>,
    statuses: {
      in_progress: "In progress",
      finished: "Finished",
      cancelled: "Cancelled",
      analyzed: "Analysed",
      skipped: "Skipped",
      failed: "Failed",
      pending: "Pending",
    } as Record<string, string>,
    scoreLabels: {
      eye_contact: "Eye contact",
      smile: "Smile",
      posture: "Posture",
      fillers: "Filler words",
      pace: "Speaking pace",
      pauses: "Pauses",
      voice: "Voice",
      content: "Answer content",
    } as Record<string, string>,
  },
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

export async function accountExportPdf(data: AccountExport, locale: "id" | "en" = "id"): Promise<Uint8Array> {
  const t = COPY[locale];
  const yesNo = (value: unknown) => (value ? t.yes : t.no);
  const doc = await PDFDocument.create();
  doc.setTitle(t.title);
  doc.setCreator("EchoCV");
  const w = new Writer(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));

  w.write(t.title, { size: SIZE.title, bold: true });
  w.write(t.intro(date(data.exportedAt)), { gap: 4 });

  w.heading(t.account);
  w.field("Email", text(data.account.email));
  w.field(t.created, date(data.account.createdAt));

  w.heading(t.profile);
  if (data.profile) {
    w.field(t.name, text(data.profile.full_name));
    w.field(t.birth, text(data.profile.date_of_birth));
    w.field(t.status, text(data.profile.status));
    w.field(t.field, text(data.profile.job_field));
    w.field(t.language, LANGUAGES[text(data.profile.preferred_language)] ?? text(data.profile.preferred_language));
  } else w.write(t.noProfile);

  w.heading(t.consents);
  if (data.consents) {
    w.field(t.analysis, yesNo(data.consents.analysis));
    w.field(t.training, yesNo(data.consents.model_training));
    w.field(t.hr, yesNo(data.consents.hr_rater_sharing));
  } else w.write(t.noConsents);

  const sessions = [...data.sessions].sort((a, b) => text(b.created_at).localeCompare(text(a.created_at)));
  w.heading(t.sessions(sessions.length));
  if (!sessions.length) w.write(t.noSessions);
  for (const [n, session] of sessions.entries()) {
    const report = data.reports.find((r) => r.session_id === session.id);
    w.write(`${n + 1}. ${text(session.role)}, ${date(session.created_at)}`, { bold: true, gap: 10 });
    w.field(
      t.details,
      `${t.levels[text(session.level)] ?? text(session.level)}, ${LANGUAGES[text(session.language)] ?? text(session.language)}, ${t.modes[text(session.mode)] ?? text(session.mode)}`,
      12,
    );
    w.field(t.status, t.statuses[text(session.status)] ?? text(session.status), 12);
    w.field(t.score, report?.overall_score === null || report?.overall_score === undefined ? "-" : t.outOf(report.overall_score), 12);

    const questions = data.questions
      .filter((q) => q.session_id === session.id)
      .sort((a, b) => Number(a.position) - Number(b.position));
    for (const question of questions) {
      const answer = data.answers.find((a) => a.session_question_id === question.id);
      w.write(t.question(Number(question.position) + 1, text(question.question_text)), { indent: 12, gap: 6, bold: true });
      w.field(t.answerStatus, answer ? (t.statuses[text(answer.status)] ?? text(answer.status)) : t.unanswered, 24);
      const scores = (answer?.scores ?? {}) as Record<string, unknown>;
      const scored = Object.entries(t.scoreLabels)
        .filter(([id]) => typeof scores[id] === "number")
        .map(([id, label]) => `${label} ${scores[id]}`);
      if (scored.length) w.field(t.scores, scored.join(", "), 24);
      const transcript = answer?.transcript ?? (answer?.speech_metrics as { transcript?: string } | null)?.transcript;
      if (transcript) w.field(t.transcript, text(transcript), 24);
    }
  }

  w.heading(t.notes);
  w.write(t.note);
  return doc.save();
}
