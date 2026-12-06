import type { Plan } from "@/lib/plans";

export function PlanCards({ plans, action }: { plans: Plan[]; action: (plan: Plan) => React.ReactNode }) {
  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 2xl:gap-6">
      {plans.map((plan) => (
        <div key={plan.id} className="flex flex-col gap-4">
          <div
            className={`sheet sheet-lift flex flex-1 flex-col gap-3 p-5 ${plan.featured ? "border-surface-accent bg-surface-accent-subtle ring-2 ring-surface-accent/30" : ""}`}
          >
            <h3 className="text-label text-ink-secondary">{plan.name}</h3>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[40px] leading-[44px] whitespace-nowrap">{plan.price}</span>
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
