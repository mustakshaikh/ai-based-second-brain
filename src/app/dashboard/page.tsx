import { SyncStatusPanel } from "@/components/dashboard/sync-status";

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-2 text-gray-600">
        Welcome to your Second Brain. Connect your Gmail to get started.
      </p>
      <div className="mt-6">
        <SyncStatusPanel />
      </div>
    </div>
  );
}
