import { acceptFriend, removeFriend, requestFriend } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import type { FriendState } from "@/lib/friends";
import { secondaryButton } from "@/components/ui";

// Add friend / Requested / Accept / Friends, depending on where things stand.
export default function FriendButton({
  userId,
  username,
  state,
  back,
}: {
  userId: string;
  username: string;
  state: FriendState | undefined;
  back: string;
}) {
  const hidden = (
    <>
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="back" value={back} />
    </>
  );
  if (state === "friends") return <span className="text-xs text-muted">Friends</span>;
  if (state === "sent") {
    return (
      <form action={removeFriend}>
        {hidden}
        <SubmitButton className={`${secondaryButton} text-muted`} confirmMessage={`Cancel your request to @${username}?`}>
          Requested
        </SubmitButton>
      </form>
    );
  }
  if (state === "received") {
    return (
      <form action={acceptFriend}>
        {hidden}
        <SubmitButton className={`${secondaryButton} bg-foreground text-background`}>Accept</SubmitButton>
      </form>
    );
  }
  return (
    <form action={requestFriend}>
      {hidden}
      <SubmitButton className={secondaryButton}>Add friend</SubmitButton>
    </form>
  );
}
