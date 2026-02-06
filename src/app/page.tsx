import { redirect } from "next/navigation";

export default function RootPage() {
  redirect("/login"); // Ahora incluye la carpeta auth
}