/**
 * Simple wrapper component to use iconfiy via tailwind classes
 * with more semantic visibility instead of "span"
 * Usage: <Icon className="text-2xl icon-[mdi-light--check]"></Icon>
 */
export function Icon(props: {
  className?: string;
}) {
  return <span className={props.className}></span>;
}
