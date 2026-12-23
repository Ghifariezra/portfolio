import {
    AppWindow,
    ArrowSquareOut,
    Briefcase,
    CaretUpDown,
    Certificate,
    FilePdf,
    FolderOpen,
    GraduationCap,
    Moon,
    SignOut,
    SquaresFour,
    Sun,
    UserCircle,
    Wrench,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, Outlet } from "@tanstack/react-router";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { List } from "@/components/ui/icons";
import {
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
} from "@/components/ui/sidebar";
import { SITE } from "@/config/site";
import { useThemeToggle } from "@/hooks/use-theme-toggle";
import { adminToken, useAdminToken } from "@/lib/auth/admin-token";
import { ADMIN_NAV_ITEMS } from "./admin-nav-items";

const ADMIN_NAV_ICONS = {
    Dashboard: SquaresFour,
    Profile: UserCircle,
    Projects: FolderOpen,
    Apps: AppWindow,
    Experience: Briefcase,
    Education: GraduationCap,
    Certifications: Certificate,
    Skills: Wrench,
    CV: FilePdf,
} as const;

function AdminSidebar({ signOut }: { signOut: () => void }) {
    const { isDark, toggleTheme } = useThemeToggle();
    const { setOpenMobile } = useSidebar();

    return (
        <Sidebar variant="inset" collapsible="icon">
            <SidebarHeader>
                <Link
                    to="/admin"
                    className="flex items-center gap-3 rounded-md px-2 py-2 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                    onClick={() => setOpenMobile(false)}
                >
                    <img src="/favicon.ico" alt="" className="size-8 shrink-0 rounded-md object-contain" />
                    <span className="min-w-0 group-data-[collapsible=icon]:hidden">
                        <span className="block truncate font-heading text-sm font-semibold text-sidebar-foreground">
                            {SITE.name}
                        </span>
                        <span className="block text-xs text-sidebar-foreground/60">Portfolio admin</span>
                    </span>
                </Link>
            </SidebarHeader>

            <SidebarContent>
                <nav aria-label="Admin navigation">
                    <SidebarGroup>
                        <SidebarGroupLabel>Workspace</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                {ADMIN_NAV_ITEMS.map((item) => {
                                    const Icon = ADMIN_NAV_ICONS[item.label];

                                    return (
                                        <SidebarMenuItem key={item.to}>
                                            <SidebarMenuButton asChild tooltip={item.label}>
                                                <Link
                                                    to={item.to}
                                                    activeOptions={{ exact: item.exact }}
                                                    activeProps={{ "data-active": "true" }}
                                                    onClick={() => setOpenMobile(false)}
                                                >
                                                    <Icon size={18} aria-hidden="true" />
                                                    <span className="truncate group-data-[collapsible=icon]:sr-only">
                                                        {item.label}
                                                    </span>
                                                </Link>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    );
                                })}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </nav>
            </SidebarContent>

            <SidebarFooter>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            aria-label={`Admin user menu for ${SITE.name}`}
                            title={SITE.name}
                            className="flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
                        >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-sm font-semibold text-sidebar-accent-foreground">
                                GE
                            </span>
                            <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                                <span className="block truncate text-sm font-medium text-sidebar-foreground">
                                    {SITE.name}
                                </span>
                                <span className="block text-xs text-sidebar-foreground/60">Administrator</span>
                            </span>
                            <CaretUpDown
                                size={16}
                                aria-hidden="true"
                                className="shrink-0 text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden"
                            />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="top" align="start" className="w-[var(--sidebar-width)]">
                        <DropdownMenuItem onSelect={toggleTheme}>
                            {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                            <span>Theme</span>
                            <span className="ml-auto text-xs text-muted-foreground">{isDark ? "Light" : "Dark"}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link to="/projects" className="cursor-pointer">
                                <ArrowSquareOut size={18} aria-hidden="true" />
                                <span>View site</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={signOut}>
                            <SignOut size={18} aria-hidden="true" />
                            <span>Log out</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarFooter>
        </Sidebar>
    );
}

/**
 * Layout semua halaman admin yang butuh login. Guard utamanya ada di beforeLoad route (_authed),
 * tapi komponen ini juga memantau token: begitu token dihapus (logout atau 401 dari server),
 * pengguna langsung dilempar ke halaman login tanpa menunggu navigasi.
 */
export function AdminShell() {
    const token = useAdminToken();
    const queryClient = useQueryClient();

    if (!token) return <Navigate to="/admin/login" />;

    const signOut = () => {
        adminToken.clear();
        queryClient.clear(); // buang data tersembunyi dari memori
    };

    return (
        <SidebarProvider>
            <AdminSidebar signOut={signOut} />
            <SidebarInset>
                <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
                    <SidebarTrigger>
                        <List size={18} aria-hidden="true" />
                        <span className="sr-only">Toggle navigation</span>
                    </SidebarTrigger>
                    <span className="text-sm font-medium text-muted-foreground">Admin workspace</span>
                </header>
                <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                    <Outlet />
                </div>
            </SidebarInset>
        </SidebarProvider>
    );
}
