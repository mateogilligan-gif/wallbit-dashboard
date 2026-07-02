import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Sidebar from "@/components/sidebar";
import DemoBanner from "@/components/demo-banner";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const apiKey = cookieStore.get("wb_api_key");
  const isDemo = cookieStore.get("wb_demo")?.value === "true";

  if (!apiKey && !isDemo) {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen bg-wb-bg">
      <Sidebar isDemo={isDemo} />
      <main className="flex-1 ml-0 md:ml-56 min-h-screen pt-14 md:pt-0">
        {isDemo && <DemoBanner />}
        {children}
      </main>
    </div>
  );
}
