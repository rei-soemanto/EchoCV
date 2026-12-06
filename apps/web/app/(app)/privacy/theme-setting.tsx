"use client";

import { ChoiceGroup } from "@/components/ui/choice-group";
import { useCopy } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { parseThemeChoice } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";

const COPY = defineCopy({
  id: {
    title: "Tampilan",
    label: "Tema",
    hint: "Pilihan ini disimpan di peramban ini.",
    system: "Ikuti perangkat",
    systemNote: "Gelap atau terang mengikuti pengaturan komputer atau ponsel Anda.",
    light: "Terang",
    lightNote: "Kertas hangat dengan tinta gelap.",
    dark: "Gelap",
    darkNote: "Lebih nyaman di ruangan redup.",
  },
  en: {
    title: "Appearance",
    label: "Theme",
    hint: "This choice is saved in this browser.",
    system: "Match my device",
    systemNote: "Dark or light follows your computer or phone setting.",
    light: "Light",
    lightNote: "Warm paper with dark ink.",
    dark: "Dark",
    darkNote: "Easier on the eyes in a dim room.",
  },
});

export function ThemeSetting() {
  const t = useCopy(COPY);
  const { choice, choose } = useTheme();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2">{t.title}</h2>
      <ChoiceGroup
        name="theme"
        label={t.label}
        hint={t.hint}
        value={choice}
        onChange={(value) => choose(parseThemeChoice(value))}
        options={[
          ["system", t.system, t.systemNote],
          ["light", t.light, t.lightNote],
          ["dark", t.dark, t.darkNote],
        ]}
      />
    </section>
  );
}
