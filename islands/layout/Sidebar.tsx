import Menu from "@/components/menu.tsx";
import { Icon } from "@/lib/fresh-iconify/Icon.tsx";
import { twJoin } from "tailwind-merge";

/**
 * Contains the sidebar and the floating toolbar to toggle it
 * Might include other icons in the toolbar too, like search
 *
 * @requires the surrounding component to have position: relative,
 * so the absolute toolbar can be positioned correctly
 */
export function Sidebar(
  props: {
    url: URL;
    open: boolean; toggle: ()=>void;
  },
) {
  const handleOpenCloseButtonClick = () => {
    props.toggle();
    // props.onOpenChange?.(sidebarOpen.value);
  };

  return (
    <div
      className={twJoin(
        "transition-all duration-300 ease-in-out",
        props.open ? "pl-4 pt-4" : "pl-2 pt-2",
      )}
    >
      {/* Small floating toolbar */}
      <div
        className={twJoin(
          "absolute top-4 left-5 p-1 rounded-md ",
          // props.open ? "bg-transparent" : "bg-primary/20",
          props.open ? "bg-transparent" : "bg-transparent",
        )}
      >
        {/* This div below builds the frame around the icon, not around the toolbar itself */}
        <button
          type="button"
          className="hover:rounded-md hover:bg-primary/20 p-1 aspect-square h-8 w-8"
          onClick={handleOpenCloseButtonClick}
        >
          <Icon className="text-2xl icon-[mynaui--sidebar] select-none">
          </Icon>
        </button>
      </div>

      {/* Left Sidebar */}
      <div
        className={twJoin(
          "duration-400 transition-[padding,width]",
          props.open ? "w-[200px]" : "w-0",
          props.open ? "px-2" : "px-0",
        )}
      >
        <h1
          className={twJoin(
            "text-2xl font-bold mb-4 mt-0 text-center duration-200 transition-all",
            props.open
              ? "visible opacity-100"
              : "invisible opacity-0",
          )}
        >
          coresvc
        </h1>
        {/* TODO: optimize text wrapping while animating */}
        <Menu
          className={twJoin(
            props.open ? "" : "overflow-hidden text-nowrap",
          )}
          currentPath={props.url.pathname}
        />
      </div>
    </div>
  );
}
