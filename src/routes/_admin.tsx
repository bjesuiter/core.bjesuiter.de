import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { Sidebar } from "@/components/Sidebar";
import { requireSession } from "@/src/auth";
export const Route = createFileRoute("/_admin")({
  server: { middleware: [requireSession] },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  component: AdminLayout,
});
function AdminLayout() {
  const [open, setOpen] = useState(true);
  const pathname = useLocation({ select: (l) => l.pathname });
  return (
    <div className="accent-teal-700 text-teal-700 bg-teal-100 h-[100dvh] grid grid-cols-[min-content_1fr] relative">
      <Sidebar open={open} pathname={pathname} toggle={() => setOpen(!open)} />
      <main
        className={`overflow-auto h-full bg-white pt-2.5 pr-4 mt-2 rounded-tl-md border-l border-t border-teal-400 transition-all duration-300 ease-in-out ${open ? "pl-4" : "pl-14"}`}
      >
        <Outlet />
      </main>
    </div>
  );
}
