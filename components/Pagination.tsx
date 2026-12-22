import { Link } from "@tanstack/react-router";

export function Pagination(props: {
  to: "/users" | "/sessions" | "/connected-services" | "/ddns-profiles";
  page: number;
  hasNext: boolean;
}) {
  const { to, page, hasNext } = props;
  if (page === 0 && !hasNext) return null;
  return (
    <nav aria-label="Pages" className="flex gap-4 items-center my-4">
      <Link className="primary-btn" to={to} search={{ page: page - 1 }} disabled={page === 0}>
        Previous Page
      </Link>
      <span>Page: {page + 1}</span>
      <Link className="primary-btn" to={to} search={{ page: page + 1 }} disabled={!hasNext}>
        Next Page
      </Link>
    </nav>
  );
}
