import { Link } from "@tanstack/react-router";

export function Pagination(props: {
  to: "/users" | "/sessions" | "/connected-services" | "/ddns-profiles";
  page: number;
  pageCount: number;
}) {
  const { to, page, pageCount } = props;
  if (page === 0 && pageCount === 1) return null;
  // Deleting rows can leave the current page past the last one.
  const previous = Math.min(page, pageCount) - 1;
  return (
    <nav aria-label="Pages" className="flex gap-4 items-center my-4">
      <Link className="primary-btn" to={to} search={{ page: previous }} disabled={page === 0}>
        Previous Page
      </Link>
      <span>
        Page {page + 1} of {pageCount}
      </span>
      <Link
        className="primary-btn"
        to={to}
        search={{ page: page + 1 }}
        disabled={page + 1 >= pageCount}
      >
        Next Page
      </Link>
    </nav>
  );
}
