export function Skeleton() {
  return (
    <main className="app-page" aria-busy="true" aria-label="Loading">
      <div className="bone bone-title" />
      <div className="bone-grid">
        <div className="bone bone-panel" />
        <div className="bone bone-panel" />
      </div>
    </main>
  );
}
