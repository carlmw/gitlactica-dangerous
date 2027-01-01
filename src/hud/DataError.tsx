const MOST_SHOWN = 10;

export function DataError({ errors }: { errors: string[] }) {
  const hidden = errors.length - MOST_SHOWN;
  return (
    <div className="data-error" role="alert">
      <h2>This data can’t be shown</h2>
      <p>It has {errors.length === 1 ? "a problem" : `${errors.length} problems`}:</p>
      <ul>
        {errors.slice(0, MOST_SHOWN).map((error, index) => (
          <li key={index}>{error}</li>
        ))}
        {hidden > 0 && <li>And {hidden} more.</li>}
      </ul>
    </div>
  );
}
