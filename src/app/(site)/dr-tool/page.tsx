import type { Metadata } from "next";
import { LineIcon } from "@/components/site/line-icon";
import { PlanRailControls } from "@/components/site/plan-rail-controls";
import { drTool as text } from "@/content/dr-tool";

export const metadata: Metadata = {
  title: text.metaTitle,
  description: text.metaDescription,
};

export default function DrToolPage() {
  const { hero, plans, show, library } = text;
  return (
    <div className="dtool-page" lang="en">
      <header className="dtool-hero">
        <div>
          <span className="dtool-k">{hero.kicker}</span>
          <h1>{hero.title}</h1>
          <p>{hero.body}</p>
          <div className="dtool-actions">
            <button type="button" className="dtool-btn gold">
              {hero.open}
            </button>
            <button type="button" className="dtool-btn glass">
              <LineIcon id="video" />
              {hero.walkthrough}
            </button>
            <button type="button" className="dtool-btn glass">
              {hero.login}
            </button>
          </div>
        </div>
        <div className="dtool-start">
          <span>{hero.startLabel}</span>
          <strong>{hero.startPrice}</strong>
          <span>{hero.startUnit}</span>
        </div>
      </header>

      <section className="dtool-prices" id="dr-annual" aria-labelledby="dt-plans-title">
        <span className="dtool-k">{plans.kicker}</span>
        <h2 id="dt-plans-title">{plans.title}</h2>
        <div className="dt-rail-bar">
          <p>{plans.help}</p>
          <PlanRailControls previous={plans.previous} next={plans.next} />
        </div>
        <div className="dtool-grid" id="dt-plan-list" role="list" aria-label={plans.listLabel}>
          {plans.items.map((plan, index) => (
            <article key={plan.key} role="listitem" className={`dtool-plan dtool-plan-${index}`}>
              <span className="dtool-plan-icon">
                <LineIcon id={plan.icon} />
              </span>
              <h3>{plan.name}</h3>
              <p>{plan.who}</p>
              <span className="dtool-seat">{plan.seats}</span>
              <div className="dtool-old">
                {plans.standard} <del>{plan.was}</del>
              </div>
              <div className="dtool-price">
                <strong>{plan.price}</strong>
                <span>{plans.perYear}</span>
              </div>
              <span className="dtool-off">{plans.off(plan.off)}</span>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <LineIcon id="check" />
                    {feature}
                  </li>
                ))}
              </ul>
              <button type="button" className={plan.solid ? "dtool-btn solid" : "dtool-btn"}>
                {plans.choose}
              </button>
            </article>
          ))}
        </div>
        <p className="dtool-foot">{plans.foot}</p>
      </section>

      <section className="dtool-show" aria-labelledby="dt-show-title">
        <div>
          <span className="dtool-k">{show.kicker}</span>
          <h2 id="dt-show-title">{show.title}</h2>
          <p>{show.body}</p>
          <span className="dtool-show-rule">{show.rule}</span>
        </div>
        <div className="dtool-board">
          <span className="dtool-k">{show.boardKicker}</span>
          <h3>{show.boardTitle}</h3>
          <p>{show.boardBody}</p>
          <button type="button" className="dtool-btn solid">
            {show.start}
          </button>
        </div>
      </section>

      <section className="dt-library" aria-labelledby="dt-lib-title">
        <span className="dtool-k">{library.kicker}</span>
        <h2 id="dt-lib-title">{library.title}</h2>
        <div className="dt-library-grid">
          {library.items.map((item) => (
            <button key={item.key} type="button">
              <span className="dt-feature-icon">
                <LineIcon id={item.icon} />
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.sub}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
