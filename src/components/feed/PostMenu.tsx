import Link from "next/link";
import Menu from "@/components/Menu";
import { menuItem } from "@/components/ui";

// The three-dots menu on someone else's post.
export default function PostMenu({ checkinId, canReject }: { checkinId: string; canReject: boolean }) {
  return (
    <Menu>
      <Link href={`/checkins/${checkinId}`} className={menuItem}>
        View post
      </Link>
      {canReject && (
        <Link href={`/checkins/${checkinId}#reject`} className={`${menuItem} text-danger`}>
          Reject check-in
        </Link>
      )}
    </Menu>
  );
}
