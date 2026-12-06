import { RequireSession } from "@/components/auth/require-session";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession>{children}</RequireSession>;
}
