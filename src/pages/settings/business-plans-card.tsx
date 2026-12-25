import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { IconStack2 } from "@tabler/icons-react";

import { useSystemConfigCategory } from "#/hooks/use-system-config";
import { listBusinessPlans } from "#/lib/api/business-plans-controller";
import { BUSINESS_PLANS_KEY } from "#/hooks/use-business-plans-list";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { Separator } from "#/components/ui/separator";
import { GeoCombobox } from "#/components/geo-combobox";

type PackKey = "cv" | "offers" | "contacts" | "offer_drafts";

/** The packs a business may buy on top of its plan (SystemConfig `business.pack_*`). */
const PACKS: { key: PackKey; label: string; unit: string }[] = [
  { key: "cv", label: "CV analyses", unit: "CVs" },
  { key: "offers", label: "Offers to publish", unit: "offers" },
  { key: "contacts", label: "Contacts", unit: "contacts" },
  { key: "offer_drafts", label: "AI-written offers", unit: "offers" },
];

/**
 * The « Score Rabotka » of Rabotka applicants: computed from their trades,
 * place, missions and ratings, with no model. Weights are relative.
 */
const RULES_FIELDS = [
  { key: "business.rules_weight_trade", label: "Trade", hint: "Weight, 0 to 100", min: 0, max: 100, placeholder: "40" },
  { key: "business.rules_weight_experience", label: "Missions on Rabotka", hint: "Weight, 0 to 100", min: 0, max: 100, placeholder: "30" },
  { key: "business.rules_weight_location", label: "Proximity", hint: "Weight, 0 to 100", min: 0, max: 100, placeholder: "15" },
  { key: "business.rules_weight_reliability", label: "Reliability & ratings", hint: "Weight, 0 to 100", min: 0, max: 100, placeholder: "15" },
  { key: "business.rules_weight_answers", label: "Answers to the questions", hint: "Weight of the points a job sets, 0 to 100", min: 0, max: 100, placeholder: "30" },
  { key: "business.rules_weight_test", label: "Practical test", hint: "Weight of a careers-page candidate's test, 0 to 100", min: 0, max: 100, placeholder: "30" },
  { key: "business.rules_weight_skills", label: "CV skills (no AI)", hint: "Skills and job words found in a careers-page CV, 0 to 100", min: 0, max: 100, placeholder: "40" },
  { key: "business.rules_half_life_km", label: "Half-distance (km)", hint: "Proximity is 50/100 at this distance, 1 to 500", min: 1, max: 500, placeholder: "15" },
  { key: "business.rules_missions_saturation", label: "Missions for 63/100", hint: "Missions in the trade, 1 to 50", min: 1, max: 50, placeholder: "3" },
] as const;

type FormState = {
  "business.trial_days": string;
  "business.trial_plan_code": string;
  "business.trial_cv_analysis": string;
  "business.trial_cv_chat": string;
  "business.trial_offer_writer": string;
  "business.renewal_reminder_days": string;
  "business.offer_expiry_reminder_days": string;
  "business.talent_pool_months": string;
  "business.cv_limit_months": string;
  "business.pay_benchmark_min_offers": string;
  "business.pay_benchmark_min_businesses": string;
  "business.reference_reminder_days": string;
  "business.reference_expiry_days": string;
  "business.test_answer_days": string;
  "business.test_suggestions_per_day": string;
  "business.test_cv_weight": string;
  "business.practice_questions": string;
  "business.practice_questions_paid": string;
  "business.cv_grid_scoring": string;
  "business.ai_signals": string;
  "business.cv_rescore_limit": string;
} & Record<(typeof RULES_FIELDS)[number]["key"], string> &
  Record<`business.pack_${PackKey}_${"quantity" | "price_fcfa"}`, string>;

const EMPTY: FormState = {
  "business.trial_days": "",
  "business.trial_plan_code": "",
  "business.trial_cv_analysis": "false",
  "business.trial_cv_chat": "false",
  "business.trial_offer_writer": "false",
  "business.renewal_reminder_days": "",
  "business.offer_expiry_reminder_days": "",
  "business.talent_pool_months": "",
  "business.cv_limit_months": "",
  "business.pay_benchmark_min_offers": "",
  "business.pay_benchmark_min_businesses": "",
  "business.reference_reminder_days": "",
  "business.reference_expiry_days": "",
  "business.test_answer_days": "",
  "business.test_suggestions_per_day": "",
  "business.test_cv_weight": "",
  "business.practice_questions": "",
  "business.practice_questions_paid": "",
  "business.cv_grid_scoring": "false",
  "business.ai_signals": "false",
  "business.cv_rescore_limit": "",
  "business.rules_weight_trade": "",
  "business.rules_weight_experience": "",
  "business.rules_weight_location": "",
  "business.rules_weight_reliability": "",
  "business.rules_weight_answers": "",
  "business.rules_weight_test": "",
  "business.rules_weight_skills": "",
  "business.rules_half_life_km": "",
  "business.rules_missions_saturation": "",
  "business.pack_cv_quantity": "",
  "business.pack_cv_price_fcfa": "",
  "business.pack_offers_quantity": "",
  "business.pack_offers_price_fcfa": "",
  "business.pack_contacts_quantity": "",
  "business.pack_contacts_price_fcfa": "",
  "business.pack_offer_drafts_quantity": "",
  "business.pack_offer_drafts_price_fcfa": "",
};

/** The AI features a trial may include; each is off unless switched on. */
const TRIAL_AI: { key: keyof FormState; label: string; hint: string }[] = [
  { key: "business.trial_cv_analysis", label: "CV analysis", hint: "Scoring CVs (« CV inclus »)" },
  { key: "business.trial_cv_chat", label: "CV questions & compare", hint: "« Interroger le CV » and « Comparer »" },
  { key: "business.trial_offer_writer", label: "AI offer writer", hint: "« Rédiger avec l'IA »" },
];

function FieldLabel({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <label className="text-muted-foreground text-xs font-medium uppercase tracking-wide">{children}</label>
  );
}

/**
 * The business trial, renewal reminders and packs (SystemConfig `business.*`). The
 * plans themselves — prices, quotas — are edited on the Business plans page.
 */
export function BusinessPlansCard() {
  const { configs, isLoading, saveChanges, isSaving } = useSystemConfigCategory("FEES");
  const { data: plans } = useQuery({ queryKey: BUSINESS_PLANS_KEY, queryFn: listBusinessPlans });
  const [form, setForm] = useState<FormState>(EMPTY);
  const [initial, setInitial] = useState<FormState>(EMPTY);

  useEffect(() => {
    if (configs.length === 0) return;
    const data = { ...EMPTY };
    for (const item of configs) {
      if (item.key in data) (data as Record<string, string>)[item.key] = item.value;
    }
    setForm(data);
    setInitial(data);
  }, [configs]);

  const isDirty = (Object.keys(form) as (keyof FormState)[]).some((k) => form[k] !== initial[k]);
  const set = (key: keyof FormState, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSave() {
    await saveChanges(form);
    setInitial(form);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
            <IconStack2 className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">Business plans</CardTitle>
            <p className="text-muted-foreground text-xs">
              Trial, reminders and packs. Plan prices and quotas:{" "}
              <Link to="/business-plans" className="underline underline-offset-2">
                Business plans
              </Link>
              .
            </p>
          </div>
        </div>
        <Button size="sm" onClick={handleSave} disabled={!isDirty || isSaving || isLoading}>
          {isSaving ? "Saving…" : "Save"}
        </Button>
      </CardHeader>

      <Separator />

      <CardContent>
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 pt-6 sm:grid-cols-2">
          <div className="space-y-1.5">
            <FieldLabel>Free trial (days)</FieldLabel>
            <Input
              type="number"
              min={0}
              value={form["business.trial_days"]}
              onChange={(e) => set("business.trial_days", e.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              Offered when a business is approved (the admin may untick it). 0: no trial.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Plan given during the trial</FieldLabel>
            <GeoCombobox
              // A custom plan is one business's: never the trial of every other.
              options={(plans ?? [])
                .filter((p) => !p.businessId)
                .map((p) => ({ value: p.code, label: `${p.name} (${p.code})` }))}
              value={form["business.trial_plan_code"] || null}
              onChange={(v) => set("business.trial_plan_code", v ?? "")}
              placeholder="No trial plan"
              searchPlaceholder="Search plans…"
            />
            <p className="text-muted-foreground text-xs">
              Its quotas and features apply during the trial, except the AI features below left off.
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <FieldLabel>AI during the trial</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-3">
              {TRIAL_AI.map((f) => (
                <label key={f.key} className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3">
                  <span>
                    <span className="block text-sm font-medium">{f.label}</span>
                    <span className="text-muted-foreground block text-xs">{f.hint}</span>
                  </span>
                  <Switch
                    checked={form[f.key] === "true"}
                    onCheckedChange={(on) => set(f.key, on ? "true" : "false")}
                  />
                </label>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              Off: the business sees the feature locked until it takes a paid plan. A paid period always gets its
              plan&apos;s AI.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel>Renewal reminders (days before the end)</FieldLabel>
            <Input
              value={form["business.renewal_reminder_days"]}
              onChange={(e) => set("business.renewal_reminder_days", e.target.value)}
              placeholder="7,1"
            />
            <p className="text-muted-foreground text-xs">
              Comma-separated. Sent by email and in-app, never WhatsApp.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel>Offer ending reminder (days before the end)</FieldLabel>
            <Input
              type="number"
              min={0}
              value={form["business.offer_expiry_reminder_days"]}
              onChange={(e) => set("business.offer_expiry_reminder_days", e.target.value)}
              placeholder="3"
            />
            <p className="text-muted-foreground text-xs">
              Sent by email and in-app, never WhatsApp. 0 turns it off.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel>Kept candidatures (months)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={36}
              value={form["business.talent_pool_months"]}
              onChange={(e) => set("business.talent_pool_months", e.target.value)}
              placeholder="12"
            />
            <p className="text-muted-foreground text-xs">
              How long a careers-page candidate who ticked « garder ma candidature » stays searchable in the
              business&apos;s « Mes profils », with their CV. 1 to 36; the candidate can withdraw at any time.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel>Longest CV retention (months)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={60}
              value={form["business.cv_limit_months"]}
              onChange={(e) => set("business.cv_limit_months", e.target.value)}
              placeholder="24"
            />
            <p className="text-muted-foreground text-xs">
              CVs never expire while their offer recruits. After it closes, the business deletes them when it wants;
              this is how long they stay otherwise. 1 to 60; businesses are told 30 days before.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Pay benchmark: minimum offers</FieldLabel>
            <Input
              type="number"
              min={3}
              value={form["business.pay_benchmark_min_offers"]}
              onChange={(e) => set("business.pay_benchmark_min_offers", e.target.value)}
              placeholder="5"
            />
            <p className="text-muted-foreground text-xs">
              « Repères de salaire » under an offer&apos;s pay: shown only from at least this many comparable offers
              (same trade, contract type, period and currency, last 12 months). 3 at least.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Pay benchmark: minimum employers</FieldLabel>
            <Input
              type="number"
              min={3}
              value={form["business.pay_benchmark_min_businesses"]}
              onChange={(e) => set("business.pay_benchmark_min_businesses", e.target.value)}
              placeholder="3"
            />
            <p className="text-muted-foreground text-xs">
              …and from at least this many distinct employers, so no one&apos;s pay can be read back. 3 at least.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>References: reminder after (days)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={60}
              value={form["business.reference_reminder_days"]}
              onChange={(e) => set("business.reference_reminder_days", e.target.value)}
              placeholder="3"
            />
            <p className="text-muted-foreground text-xs">
              « Demander des références »: one reminder e-mail to a referee who hasn&apos;t answered after this many
              days. Always before the deadline.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>References: time to answer (days)</FieldLabel>
            <Input
              type="number"
              min={2}
              max={60}
              value={form["business.reference_expiry_days"]}
              onChange={(e) => set("business.reference_expiry_days", e.target.value)}
              placeholder="10"
            />
            <p className="text-muted-foreground text-xs">
              After this, an unanswered reference closes and shows as « N&apos;a pas répondu à temps » to the business. 2 to 60.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Practical test: time to take it (days)</FieldLabel>
            <Input
              type="number"
              min={1}
              max={60}
              value={form["business.test_answer_days"]}
              onChange={(e) => set("business.test_answer_days", e.target.value)}
              placeholder="7"
            />
            <p className="text-muted-foreground text-xs">
              « Envoyer le test »: a candidate who hasn&apos;t started by then can no longer take it, and the test goes
              back to the plan. 1 to 60.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Practical test: AI suggestions per day</FieldLabel>
            <Input
              type="number"
              min={1}
              max={500}
              value={form["business.test_suggestions_per_day"]}
              onChange={(e) => set("business.test_suggestions_per_day", e.target.value)}
              placeholder="20"
            />
            <p className="text-muted-foreground text-xs">
              « Suggérer des questions », per organisation and per day. A suggestion that fails doesn&apos;t count.
              The test written by the AI when a job is published doesn&apos;t count either.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Practical test: share in the CV score (%)</FieldLabel>
            <Input
              type="number"
              min={0}
              max={100}
              value={form["business.test_cv_weight"]}
              onChange={(e) => set("business.test_cv_weight", e.target.value)}
              placeholder="30"
            />
            <p className="text-muted-foreground text-xs">
              Once a candidate&apos;s test is graded, their card&apos;s score is the CV analysis and the test mixed:
              30 = 70% CV, 30% test. 0 = the CV analysis alone. 0 to 100.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Interview practice: questions per free session</FieldLabel>
            <Input
              type="number"
              min={3}
              max={10}
              value={form["business.practice_questions"]}
              onChange={(e) => set("business.practice_questions", e.target.value)}
              placeholder="5"
            />
            <p className="text-muted-foreground text-xs">
              « S&apos;entraîner à l&apos;entretien »: an opening, then the job&apos;s technical questions, past
              situations (STAR), a scenario and the interview classics, then a closing. A session keeps the count it
              started with. 3 to 10.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Interview practice: questions per paid session</FieldLabel>
            <Input
              type="number"
              min={3}
              max={10}
              value={form["business.practice_questions_paid"]}
              onChange={(e) => set("business.practice_questions_paid", e.target.value)}
              placeholder="8"
            />
            <p className="text-muted-foreground text-xs">
              For sessions bought after the free one. Countries without a price always use the free number. 3 to 10.
            </p>
          </div>
          <div className="space-y-1.5">
            <FieldLabel>Re-analyses per job</FieldLabel>
            <Input
              type="number"
              min={0}
              max={10}
              value={form["business.cv_rescore_limit"]}
              onChange={(e) => set("business.cv_rescore_limit", e.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              Free, after a job&apos;s criteria change (0 to 10). Each one is a model call per candidate.
            </p>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <FieldLabel>Score on the job&apos;s own criteria</FieldLabel>
              <p className="text-muted-foreground text-xs">
                New jobs only. Off: the previous method. A job already on its criteria stays on them.
              </p>
            </div>
            <Switch
              aria-label="Score on the job's own criteria"
              checked={form["business.cv_grid_scoring"] === "true"}
              onCheckedChange={(on) => set("business.cv_grid_scoring", on ? "true" : "false")}
            />
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <FieldLabel>Hints on AI-written applications</FieldLabel>
              <p className="text-muted-foreground text-xs">
                Careers-page candidates who apply while it is on: pasted or near-identical answers, and text that reads
                like an AI&apos;s. Shown to the business, never scored. The form tells the candidate. One model call per
                application.
              </p>
            </div>
            <Switch
              aria-label="Hints on AI-written applications"
              checked={form["business.ai_signals"] === "true"}
              onCheckedChange={(on) => set("business.ai_signals", on ? "true" : "false")}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <FieldLabel>Score Rabotka (no AI)</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-3">
              {RULES_FIELDS.map((f) => (
                <div key={f.key} className="space-y-1 rounded-lg border p-3">
                  <span className="block text-sm font-medium">{f.label}</span>
                  <Input
                    type="number"
                    min={f.min}
                    max={f.max}
                    aria-label={f.label}
                    value={form[f.key]}
                    onChange={(e) => set(f.key, e.target.value)}
                    placeholder={f.placeholder}
                  />
                  <span className="text-muted-foreground block text-xs">{f.hint}</span>
                </div>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              The main score of a Rabotka applicant, shown before any AI analysis. A criterion Rabotka knows nothing
              about is left out, never counted as zero. A value out of range falls back to its default.
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <FieldLabel>Packs</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {PACKS.map((p) => (
                <div key={p.key} className="space-y-2 rounded-lg border p-3">
                  <span className="block text-sm font-medium">{p.label}</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs">{`${p.unit[0].toUpperCase()}${p.unit.slice(1)} per pack`}</span>
                      <Input
                        type="number"
                        min={0}
                        value={form[`business.pack_${p.key}_quantity`]}
                        onChange={(e) => set(`business.pack_${p.key}_quantity`, e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs">Price (FCFA)</span>
                      <Input
                        type="number"
                        min={0}
                        value={form[`business.pack_${p.key}_price_fcfa`]}
                        onChange={(e) => set(`business.pack_${p.key}_price_fcfa`, e.target.value)}
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              Bought on top of a plan, kept 12 months and used once the plan&apos;s own quota for the period runs out.
              A price of 0 means the pack is not sold.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
