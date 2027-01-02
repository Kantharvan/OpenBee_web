import { homePath } from "@/lib/catalog";
import { redirect } from "next/navigation";

export default function RootPage() {
  redirect(homePath);
}
