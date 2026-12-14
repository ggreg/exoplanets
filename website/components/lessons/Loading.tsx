/** Loading and error states for the real dataset. */
export function DataLoading({ error, height = 300 }: { error: string | null; height?: number }) {
  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-rose/50 bg-rose/10 px-5 py-4 text-sm leading-relaxed text-paper">
        <p className="font-medium">The observations could not be loaded.</p>
        <p className="mt-1 text-paper-dim">{error}</p>
        <p className="mt-1 text-paper-dim">Nothing will be shown in their place: this site never substitutes made-up data.</p>
      </div>
    );
  }
  return (
    <div className="grid place-items-center rounded-lg bg-ink-850/60 text-sm text-paper-mute" style={{ height }} role="status">
      Loading 18,699 real measurements…
    </div>
  );
}
