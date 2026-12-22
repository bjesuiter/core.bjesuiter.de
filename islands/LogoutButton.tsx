import { twJoin } from "tailwind-merge";

export function LogoutButton(props: { className?: string }) {
  const classes = twJoin(
    "button",
    props.className ?? "",
  );

  return (
    <form action="/logout" method="post" className={classes}>
      <button type="submit">Logout</button>
    </form>
  );
}
