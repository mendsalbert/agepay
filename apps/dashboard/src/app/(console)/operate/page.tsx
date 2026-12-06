import type { Metadata } from "next";
import { OperatePage } from "@/components/operate/operate-page";

export const metadata: Metadata = { title: "Operate" };

export default function Page() {
  return <OperatePage />;
}
