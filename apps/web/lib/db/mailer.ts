import "server-only";
import config from "@echocv/shared/auth.json";
import nodemailer from "nodemailer";
import { defineCopy, type Locale } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    subject: "Kode masuk EchoCV Anda",
    body: (code: string, minutes: number) =>
      `Kode masuk EchoCV Anda: ${code}\n\nKode berlaku ${minutes} menit dan hanya bisa dipakai sekali. Jangan bagikan kepada siapa pun.\n\nJika Anda tidak memintanya, abaikan email ini.`,
  },
  en: {
    subject: "Your EchoCV sign-in code",
    body: (code: string, minutes: number) =>
      `Your EchoCV sign-in code: ${code}\n\nThe code works for ${minutes} minutes and only once. Do not share it with anyone.\n\nIf you did not ask for it, ignore this email.`,
  },
});

export function mailerReady() {
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);
}

export async function sendCode(to: string, code: string, locale: Locale) {
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  const t = COPY[locale];
  await transport.sendMail({
    from: { name: "EchoCV", address: process.env.EMAIL_USER ?? "" },
    to,
    subject: t.subject,
    text: t.body(code, config.codeMinutes),
  });
}
