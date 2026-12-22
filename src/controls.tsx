import { hydrateRoot } from "react-dom/client";
import { useState } from "react";
import { Sidebar } from "@/islands/layout/Sidebar";
import { InitPasswordOption } from "@/routes/(authenticated)/users/(_islands)/InitPasswordOption";
function Navigation() {
  const [open, setOpen] = useState(true);
  return (
    <Sidebar
      url={new URL(location.href)}
      open={open}
      toggle={() => {
        document
          .querySelector("main")
          ?.classList.replace(open ? "pl-4" : "pl-14", open ? "pl-14" : "pl-4");
        setOpen(!open);
      }}
    />
  );
}
const nav = document.getElementById("navigation");
if (nav) hydrateRoot(nav, <Navigation />);
const options = document.getElementById("password-options");
if (options) hydrateRoot(options, <InitPasswordOption />);
