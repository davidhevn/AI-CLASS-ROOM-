import AnalyticsDashboard from "@/components/dashboard/AnalyticsDashboard";
import { requireTeacherOrAdmin } from "@/lib/auth/require-teacher";

export default async function AnalyticsPage() {
  await requireTeacherOrAdmin();
  return <AnalyticsDashboard />;
}