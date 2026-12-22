import { JSX } from "react";
import { twJoin } from "tailwind-merge";

export function Card(props: {
  children: JSX.Element | JSX.Element[];
  className?: string;
}) {
  const classes = twJoin(
    "bg-white rounded-lg shadow-md p-4 border border-gray-300",
    props.className,
  );
  return <div className={classes}>{props.children}</div>;
}
