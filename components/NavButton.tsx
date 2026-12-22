import { Link } from "@tanstack/react-router";

export function NavButton(props: { href: string; children: string }) {
  return (
    <Link className="primary-btn" reloadDocument to={props.href}>
      {props.children}
    </Link>
  );
}
