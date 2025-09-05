export function Footer() {
  return (
    <footer className="bg-card mt-12 shadow-inner">
      <div className="container mx-auto px-4 py-6 text-center text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} MediTrack. Toate drepturile rezervate.</p>
        <p className="text-sm mt-1">Partenerul tău de încredere în sănătate.</p>
      </div>
    </footer>
  );
}
