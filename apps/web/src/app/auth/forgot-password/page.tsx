import { redirectIfAuthenticated } from "@/lib/auth-server";
import { ForgotPasswordView } from "@notebooklm/ui/views/auth/ForgotPasswordView";

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated();
  return <ForgotPasswordView />;
}
