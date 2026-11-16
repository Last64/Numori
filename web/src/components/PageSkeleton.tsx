/** Emplacement du contenu d'une page de l'espace manager pendant qu'il arrive du serveur (blocs fixes, sans animation) */
export default function PageSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6" aria-busy="true" aria-label="Chargement">
      <div className="h-7 w-48 rounded-md bg-raised" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 rounded-lg border border-line bg-surface" />
        <div className="h-24 rounded-lg border border-line bg-surface" />
        <div className="h-24 rounded-lg border border-line bg-surface" />
      </div>
      <div className="h-72 rounded-lg border border-line bg-surface" />
    </main>
  );
}
