import { redirect } from "next/navigation";

// Old address, kept so saved links still work.
export default function OldClassesPage() {
  redirect("/profile/classes");
}
