"use client";

export default function Failed({ reset }: { error: Error; reset: () => void }) {
  return <main className="tool words"><h1>This page didn’t load</h1><p>Your files are safe: they are still in this browser. Try once more.</p><p className="acts"><button type="button" className="button" onClick={reset}>Try again</button></p></main>;
}
