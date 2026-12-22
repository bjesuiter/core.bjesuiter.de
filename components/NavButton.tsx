import { Link } from "@tanstack/react-router";

export function NavButton(props: { href: string; children: string; onClick?: () => void }) {
  return (
    <Link onClick={props.onClick} className="primary-btn" to={props.href}>
      {props.children}
    </Link>
  );
}
