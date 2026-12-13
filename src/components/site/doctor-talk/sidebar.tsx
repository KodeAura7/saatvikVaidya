import Link from "next/link";
import { threads as copy } from "@/content/threads";
import { DsVideo } from "./ds-icons";

/**
 * Dr. Talk side column in the client's v10 look (`.dt-aside`): the Saatvik
 * Live card and the community standard.
 */
export function DoctorTalkSidebar() {
  const { sideLive, standard, liveHref } = copy.v3;
  return (
    <aside className="dt-aside">
      <section className="dt-live">
        <span className="dt-kicker">
          <DsVideo /> {sideLive.kicker}
        </span>
        <h2>{sideLive.title}</h2>
        <p>{sideLive.text}</p>
        <Link className="dt-btn dt-paper" href={liveHref}>
          {sideLive.cta}
        </Link>
      </section>
      <section className="dt-standards">
        <span className="dt-kicker">{standard.kicker}</span>
        <h2>{standard.title}</h2>
        <p>{standard.text}</p>
      </section>
    </aside>
  );
}
