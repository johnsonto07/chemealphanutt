import ForgotForm from "./ForgotForm";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  return <ForgotForm expired={expired === "1"} />;
}
