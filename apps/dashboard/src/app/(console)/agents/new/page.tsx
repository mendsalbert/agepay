import type { Metadata } from "next";
import { CreateAgentPage } from "@/components/agents/create-agent-page";

export const metadata: Metadata = { title: "Register an agent" };

export default function Page() {
  return <CreateAgentPage />;
}
