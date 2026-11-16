import type { Metadata } from "next";
import { CtaBand, PageHeader, SectionTitle } from "@/components/site/blocks";
import { DiscordPreview } from "@/components/site/previews";

export const metadata: Metadata = {
  title: "Bot Discord · Numori",
  description: "Avant chaque scrim ou match, le bot ping les joueurs convoqués sur Discord : heure, adversaire et maps.",
};

const ROLE = [
  { title: "Un ping avant chaque événement", text: "Une heure avant un scrim, un match ou un entraînement, les joueurs convoqués sont mentionnés dans le salon de l'équipe." },
  { title: "Les infos utiles", text: "L'heure, le type, l'adversaire, les maps et le format, tels que remplis sur le site. Et qui n'a pas encore répondu." },
  { title: "Rien d'autre", text: "Pas de commande à apprendre : le planning, les dispos et les strats se gèrent sur le site." },
];

const SETUP = [
  "Sur la page Équipes du site, ouvre ton équipe et clique sur « ajouter le bot Numori » pour l'inviter sur ton serveur.",
  "Copie l'identifiant du salon de l'équipe (mode développeur de Discord, clic droit sur le salon) et colle-le dans la fiche de l'équipe.",
  "Pour chaque joueur, colle son identifiant Discord dans le roster : c'est lui qui recevra le ping.",
];

export default function BotPage() {
  return (
    <>
      <PageHeader
        title="Bot Discord"
        intro="Le site sert à tout organiser. Le bot ne fait qu'une chose : envoyer un ping aux joueurs avant chaque événement."
      />

      <section className="mx-auto mt-10 grid max-w-6xl gap-x-10 gap-y-6 px-4 sm:grid-cols-3 sm:px-6">
        {ROLE.map((r) => (
          <div key={r.title}>
            <h2 className="font-semibold">{r.title}</h2>
            <p className="mt-1 text-sm text-gray-400">{r.text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <DiscordPreview />
        </div>
      </section>


      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <SectionTitle title="Installation" />
        <ol className="mt-5 space-y-3">
          {SETUP.map((s, i) => (
            <li key={s} className="flex gap-4 text-sm text-gray-300">
              <span className="w-5 shrink-0 text-gray-500">{i + 1}.</span>
              {s}
            </li>
          ))}
        </ol>
      </section>

      <CtaBand text="Crée ton espace, ajoute tes équipes, puis relie le salon de chacune." />
    </>
  );
}
