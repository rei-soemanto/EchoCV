import type { Plan } from "@/lib/plans";

export function PlanCards({ plans, action }: { plans: Plan[]; action: (plan: Plan) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-6">
      {plans.map((plan) => (
        <div key={plan.id} className="flex min-w-0 flex-col gap-4">
          <div
            className={`sheet flex min-w-0 flex-1 flex-col gap-3 p-5 [container-type:inline-size] ${plan.featured ? "border-surface-accent bg-surface-accent-subtle ring-2 ring-surface-accent/30" : ""}`}
          >
            <h3 className="text-label text-ink-secondary">{plan.name}</h3>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[clamp(28px,17cqw,40px)] leading-[1.1] whitespace-nowrap">{plan.price}</span>
              <span className="text-body-sm text-ink-secondary">{plan.period}</span>
            </p>
            <ul className="text-body-sm flex flex-col gap-1 text-ink-secondary">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>
          {action(plan)}
        </div>
      ))}
    </div>
  );
}
