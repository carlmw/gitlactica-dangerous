const MOST_SHOWN = 10;

export function DataError({ errors }: { errors: string[] }) {
  const hidden = errors.length - MOST_SHOWN;
  return (
    <main className="data-error" role="alert">
      <h1>This data can’t be shown</h1>
      <p>It has {errors.length === 1 ? "a problem" : `${errors.length} problems`}:</p>
      <ul>
        {errors.slice(0, MOST_SHOWN).map((error, index) => (
          <li key={index}>{error}</li>
        ))}
        {hidden > 0 && <li>And {hidden} more.</li>}
      </ul>
    </main>
  );
}
