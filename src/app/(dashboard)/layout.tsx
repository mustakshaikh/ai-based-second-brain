export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r bg-gray-50 p-4">
        <nav className="space-y-2">
          <a href="/" className="block rounded px-3 py-2 font-medium hover:bg-gray-200">
            Dashboard
          </a>
          <a href="/search" className="block rounded px-3 py-2 hover:bg-gray-200">
            Search
          </a>
          <a href="/action-items" className="block rounded px-3 py-2 hover:bg-gray-200">
            Action Items
          </a>
          <a href="/ask" className="block rounded px-3 py-2 hover:bg-gray-200">
            Ask Your Inbox
          </a>
          <a href="/digests" className="block rounded px-3 py-2 hover:bg-gray-200">
            Digests
          </a>
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
