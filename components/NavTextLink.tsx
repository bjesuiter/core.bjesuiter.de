import { Link } from "@tanstack/react-router";
import { JSX } from "react";
import { twJoin } from "tailwind-merge";

export function NavTextLink(props: {
  children: string | JSX.Element | JSX.Element[];
  href: string;
  isActive?: boolean;
}) {
  return (
    <Link
      to={props.href}
      className={twJoin(
        " text-teal-700 p-2 rounded-md align-middle",
        props.isActive ? "bg-white" : "bg-transparent",
      )}
    >
      {props.children}
    </Link>
  );
}
