import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { Suspense } from "react";
import { providerConfigured } from "@/lib/oauth";
import LoginForm from "./LoginForm";

export default function Page() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

/** Lu à chaque demande : les clés Google et Discord sont celles du serveur, pas celles du moment de la construction */
async function Login() {
  await connection();
  // déjà connecté : directement dans son espace
  if (await getSession()) redirect("/planning");
  return (
    <LoginForm
      providers={{
        google: providerConfigured("google"),
        discord: providerConfigured("discord"),
        sitePassword: !!process.env.MANAGER_PASSWORD,
      }}
    />
  );
}
