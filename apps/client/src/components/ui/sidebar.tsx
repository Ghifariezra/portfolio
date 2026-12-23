import { Dialog as DialogPrimitive, Slot, Tooltip as TooltipPrimitive } from "radix-ui";
import {
    type ComponentProps,
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import { cn } from "@/lib/utils";

interface SidebarContextValue {
    isMobile: boolean;
    open: boolean;
    openMobile: boolean;
    setOpen: (open: boolean) => void;
    setOpenMobile: (open: boolean) => void;
    toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

function useSidebar() {
    const context = useContext(SidebarContext);
    if (!context) throw new Error("Sidebar components must be used inside SidebarProvider.");
    return context;
}

function SidebarProvider({
    defaultOpen = true,
    className,
    style,
    children,
    ...props
}: ComponentProps<"div"> & { defaultOpen?: boolean }) {
    const [open, setOpen] = useState(defaultOpen);
    const [openMobile, setOpenMobile] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 767px)");
        const updateIsMobile = () => setIsMobile(mediaQuery.matches);
        updateIsMobile();
        mediaQuery.addEventListener("change", updateIsMobile);
        return () => mediaQuery.removeEventListener("change", updateIsMobile);
    }, []);

    const toggleSidebar = useCallback(() => {
        if (isMobile) {
            setOpenMobile((wasOpen) => !wasOpen);
        } else {
            setOpen((wasOpen) => !wasOpen);
        }
    }, [isMobile]);

    return (
        <SidebarContext.Provider value={{ isMobile, open, openMobile, setOpen, setOpenMobile, toggleSidebar }}>
            <div
                data-slot="sidebar-wrapper"
                style={
                    {
                        "--sidebar-width": "17rem",
                        "--sidebar-width-icon": "4rem",
                        "--sidebar-width-mobile": "18rem",
                        ...style,
                    } as React.CSSProperties
                }
                className={cn("flex h-svh w-full overflow-hidden bg-muted/30", className)}
                {...props}
            >
                {children}
            </div>
        </SidebarContext.Provider>
    );
}

function Sidebar({
    side = "left",
    variant = "sidebar",
    collapsible = "offcanvas",
    className,
    children,
    ...props
}: ComponentProps<"div"> & {
    side?: "left" | "right";
    variant?: "sidebar" | "inset";
    collapsible?: "offcanvas" | "icon" | "none";
}) {
    const { isMobile, open, openMobile, setOpenMobile } = useSidebar();
    const isCollapsed = !open && collapsible !== "none";
    const widthClass =
        open || collapsible === "none"
            ? "w-[var(--sidebar-width)]"
            : collapsible === "icon"
              ? "w-[var(--sidebar-width-icon)]"
              : "w-0";

    const content = (
        <div
            data-sidebar="sidebar"
            data-slot="sidebar-inner"
            className={cn(
                "flex size-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground",
                variant === "inset" && "rounded-lg border border-sidebar-border shadow-sm",
                className,
            )}
            {...props}
        >
            {children}
        </div>
    );

    if (isMobile) {
        return (
            <DialogPrimitive.Root open={openMobile} onOpenChange={setOpenMobile}>
                <DialogPrimitive.Portal>
                    <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                    <DialogPrimitive.Content
                        aria-describedby={undefined}
                        className={cn(
                            "fixed inset-y-0 z-50 h-svh w-[var(--sidebar-width-mobile)] max-w-[calc(100vw-2rem)] outline-none",
                            side === "left" ? "left-0" : "right-0",
                        )}
                    >
                        <DialogPrimitive.Title className="sr-only">Admin navigation</DialogPrimitive.Title>
                        {content}
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        );
    }

    return (
        <div
            data-slot="sidebar"
            data-state={open ? "expanded" : "collapsed"}
            data-collapsible={isCollapsed ? collapsible : undefined}
            data-variant={variant}
            data-side={side}
            className={cn(
                "group hidden h-svh shrink-0 overflow-hidden transition-[width] duration-200 ease-linear md:flex",
                widthClass,
            )}
        >
            <aside className="sticky top-0 h-svh w-full shrink-0 p-2">{content}</aside>
        </div>
    );
}

function SidebarInset({ className, ...props }: ComponentProps<"main">) {
    return (
        <main
            data-slot="sidebar-inset"
            className={cn(
                "flex h-svh min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background md:m-2 md:h-[calc(100svh-1rem)] md:rounded-lg md:border md:border-border md:shadow-sm",
                className,
            )}
            {...props}
        />
    );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            data-slot="sidebar-header"
            className={cn("flex shrink-0 flex-col gap-2 p-4 group-data-[collapsible=icon]:p-1", className)}
            {...props}
        />
    );
}

function SidebarContent({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            data-slot="sidebar-content"
            className={cn("flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2", className)}
            {...props}
        />
    );
}

function SidebarGroup({ className, ...props }: ComponentProps<"div">) {
    return <div data-slot="sidebar-group" className={cn("flex w-full min-w-0 flex-col", className)} {...props} />;
}

function SidebarGroupLabel({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            data-slot="sidebar-group-label"
            className={cn(
                "px-3 py-2 text-xs font-medium text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden",
                className,
            )}
            {...props}
        />
    );
}

function SidebarGroupContent({ className, ...props }: ComponentProps<"div">) {
    return <div data-slot="sidebar-group-content" className={cn("w-full", className)} {...props} />;
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
    return <ul data-slot="sidebar-menu" className={cn("flex w-full min-w-0 flex-col gap-1", className)} {...props} />;
}

function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
    return <li data-slot="sidebar-menu-item" className={cn("group/menu-item relative", className)} {...props} />;
}

function SidebarMenuButton({
    className,
    isActive = false,
    asChild = false,
    tooltip,
    children,
    ...props
}: ComponentProps<"button"> & {
    isActive?: boolean;
    asChild?: boolean;
    tooltip?: string;
    children: ReactNode;
}) {
    const { isMobile, open } = useSidebar();
    const isCollapsed = !isMobile && !open;
    const Component = asChild ? Slot.Root : "button";
    const button = (
        <Component
            data-slot="sidebar-menu-button"
            data-active={isActive}
            aria-label={isCollapsed ? tooltip : undefined}
            title={isCollapsed ? tooltip : undefined}
            className={cn(
                "flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-sidebar-foreground/80 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:px-0",
                className,
            )}
            {...props}
        >
            {children}
        </Component>
    );

    if (!tooltip || !isCollapsed) return button;

    return (
        <TooltipPrimitive.Provider delayDuration={200}>
            <TooltipPrimitive.Root>
                <TooltipPrimitive.Trigger asChild>{button}</TooltipPrimitive.Trigger>
                <TooltipPrimitive.Portal>
                    <TooltipPrimitive.Content
                        side="right"
                        sideOffset={8}
                        className="z-50 rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                    >
                        {tooltip}
                        <TooltipPrimitive.Arrow className="fill-popover" />
                    </TooltipPrimitive.Content>
                </TooltipPrimitive.Portal>
            </TooltipPrimitive.Root>
        </TooltipPrimitive.Provider>
    );
}

function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
    return (
        <div
            data-slot="sidebar-footer"
            className={cn("shrink-0 p-2 group-data-[collapsible=icon]:p-0", className)}
            {...props}
        />
    );
}

function SidebarTrigger({ className, onClick, ...props }: ComponentProps<"button">) {
    const { isMobile, open, openMobile, toggleSidebar } = useSidebar();
    const isOpen = isMobile ? openMobile : open;

    return (
        <button
            type="button"
            data-slot="sidebar-trigger"
            aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
            aria-expanded={isOpen}
            className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                className,
            )}
            onClick={(event) => {
                onClick?.(event);
                toggleSidebar();
            }}
            {...props}
        />
    );
}

export {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarTrigger,
    useSidebar,
};
