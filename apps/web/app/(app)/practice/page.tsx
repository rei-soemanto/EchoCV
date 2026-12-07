import bank from "../../../../../shared/questions/bank.json";

import { loadPlanUsage } from "@/lib/db/plan-state";
import { getLocale } from "@/lib/i18n/server";
import { ROLE_MAX_LENGTH } from "@/lib/practice/role";
import { quickStartExplanation } from "@/lib/practice/setup";
import { createClient } from "@/lib/supabase/server";

import { WordsToAvoidTips } from "@/components/words-to-avoid-tips";

import { SetupForm } from "./setup-form";

const COPY = {
  id: { title: "Atur sesi latihan", bestFor: "Cocok untuk" },
  en: { title: "Set up a practice session", bestFor: "Best for" },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function PracticePage(props: PageProps<"/practice">) {
  const query = await props.searchParams;
  const quick = query.quick !== undefined;
  const initialRole = typeof query.role === "string" ? query.role.slice(0, ROLE_MAX_LENGTH) : undefined;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const [{ data: profile }, usage] = await Promise.all([
    supabase.from("profiles").select("preferred_language, job_field").eq("id", auth.user?.id ?? "").maybeSingle(),
    loadPlanUsage(supabase),
  ]);
  const locale = await getLocale();
  const t = COPY[locale];
  const { roles, levels, question_sets } = bank.enums;
  const quickCopy = quick ? quickStartExplanation(locale) : null;
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{quickCopy ? quickCopy.label : t.title}</h1>
        {quickCopy && (
          <>
            <p className="text-body max-w-2xl text-ink-secondary">{quickCopy.description}</p>
            <p className="text-body-sm max-w-2xl text-ink-secondary">
              {t.bestFor}: {quickCopy.best_for}
            </p>
          </>
        )}
      </header>
      <SetupForm
        quick={quick}
        initialRole={initialRole}
        field={typeof profile?.job_field === "string" && profile.job_field ? profile.job_field : "IT"}
        language={profile?.preferred_language === "en" ? "en" : "id"}
        enums={{ roles, levels, question_sets }}
        usage={usage}
      />
      <WordsToAvoidTips locale={locale} />
    </div>
  );
}
