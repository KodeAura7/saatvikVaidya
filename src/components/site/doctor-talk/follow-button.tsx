import { UserCheck, UserPlus } from "lucide-react";
import { followAction } from "@/app/(site)/doctor-talk/actions";
import { buttonClasses } from "@/components/ui/button";
import { threads as copy } from "@/content/threads";

/**
 * Follow / Unfollow for a doctor: a plain form, so it works without client
 * JavaScript. Following shows as a "Following" state; pressing it unfollows.
 */
export function FollowButton({
  userId,
  name,
  following,
  size = "md",
}: {
  userId: string;
  name: string;
  following: boolean;
  size?: "md" | "sm";
}) {
  return (
    <form action={followAction}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="intent" value={following ? "unfollow" : "follow"} />
      <button
        type="submit"
        aria-pressed={following}
        aria-label={following ? copy.people.unfollowAction(name) : copy.people.followAction(name)}
        title={following ? copy.people.unfollow : undefined}
        className={buttonClasses({
          variant: following ? "secondary" : "dark",
          size,
          className: "gap-1.5 [&_svg]:size-4",
        })}
      >
        {following ? <UserCheck aria-hidden /> : <UserPlus aria-hidden />}
        {following ? copy.people.followingState : copy.people.follow}
      </button>
    </form>
  );
}
