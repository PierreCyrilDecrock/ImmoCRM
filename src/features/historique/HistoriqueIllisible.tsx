/** L'historique n'a pas pu être lu : la fiche reste entière, une ligne le dit et propose de réessayer. */
export default function HistoriqueIllisible({ reessayer }: { reessayer: () => void }) {
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-2 text-sm text-encre-douce">
      L’historique n’a pas pu être lu.
      <button
        type="button"
        onClick={reessayer}
        className="inline-flex min-h-11 items-center font-medium text-accent-texte hover:underline focus-visible:outline-2 focus-visible:outline-accent-texte"
      >
        Réessayer
      </button>
    </p>
  )
}
