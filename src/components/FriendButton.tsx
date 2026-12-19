import { acceptFriend, removeFriend, requestFriend } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import type { FriendState } from "@/lib/friends";
import { menuItem, secondaryButton } from "@/components/ui";

const accentButton =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink disabled:opacity-50";

// Add friend / Requested / Accept / Friends, depending on where things stand.
// `inMenu` renders it as a row inside a three-dots Menu.
export default function FriendButton({
  userId,
  username,
  state,
  back,
  inMenu = false,
}: {
  userId: string;
  username: string;
  state: FriendState | undefined;
  back: string;
  inMenu?: boolean;
}) {
  const hidden = (
    <>
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="back" value={back} />
    </>
  );
  if (state === "friends") {
    return inMenu ? null : <span className="rounded-full bg-accent/15 px-4 py-1 text-sm font-semibold text-accent">Friends</span>;
  }
  if (state === "sent") {
    return (
      <form action={removeFriend}>
        {hidden}
        <SubmitButton
          className={inMenu ? `${menuItem} text-muted` : `${secondaryButton} text-muted`}
          confirmMessage={`Cancel your request to @${username}?`}
        >
          {inMenu ? "Cancel friend request" : "Requested"}
        </SubmitButton>
      </form>
    );
  }
  if (state === "received") {
    return (
      <form action={acceptFriend}>
        {hidden}
        <SubmitButton className={inMenu ? `${menuItem} font-semibold text-accent` : accentButton}>
          {inMenu ? "Accept friend request" : "Accept"}
        </SubmitButton>
      </form>
    );
  }
  return (
    <form action={requestFriend}>
      {hidden}
      <SubmitButton className={inMenu ? menuItem : secondaryButton}>Add friend</SubmitButton>
    </form>
  );
}
