import { useState } from 'react'
import { Outlet, NavLink, Link } from 'react-router-dom'
import { BookOpen, CalendarDays, Refrigerator, ShoppingCart, LogOut, Store, Tags, UserRound, MoreHorizontal, type LucideIcon } from 'lucide-react'
import { useAppDispatch } from '@/app/hooks'
import { logout } from '@/features/auth/authSlice'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { cardVariants } from '@/components/ui/variants'

const HOVEDSIDER: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/oppskrifter', label: 'Oppskrifter', icon: BookOpen },
  { to: '/ukesmeny', label: 'Ukesmeny', icon: CalendarDays },
  { to: '/handleliste', label: 'Handleliste', icon: ShoppingCart },
  { to: '/matlager', label: 'Matlager', icon: Refrigerator },
]

// Pages you rarely need: in the "⋯" menu on a phone, at the bottom of the sidebar on wider screens
const INNSTILLINGER: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/kategorier', label: 'Kategorier', icon: Tags },
  { to: '/butikkvarer', label: 'Butikkvarer', icon: Store },
  { to: '/konto', label: 'Konto', icon: UserRound },
]

function Wordmark({ className }: { className?: string }) {
  return <span className={cn('font-display font-extrabold tracking-tight', className)}>mealmate</span>
}

/**
 * The app shell around every page after login.
 * Phone: navy top bar with a "⋯" menu, and a bottom nav for the four main pages.
 * Wider screens (md and up): a sidebar on the left instead of both.
 */
export default function Layout() {
  const dispatch = useAppDispatch()
  const [menyÅpen, setMenyÅpen] = useState(false)
  const lukkMeny = () => setMenyÅpen(false)

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar (wider screens) */}
      <aside className="hidden bg-toppfelt px-4 py-7 md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:gap-7">
        <Wordmark className="px-3 text-2xl" />
        <nav aria-label="Hovedmeny" className="flex flex-col gap-1">
          {HOVEDSIDER.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] transition-colors',
                  isActive
                    ? 'bg-primary/15 font-bold text-primary'
                    : 'font-medium text-muted-foreground hover:bg-accent hover:text-foreground',
                )
              }
            >
              <Icon size={20} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t pt-4">
          {INNSTILLINGER.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 rounded-2xl px-3.5 text-sm transition-colors',
                  isActive ? 'bg-primary/15 font-bold text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )
              }
            >
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => dispatch(logout())}
            className="flex h-11 cursor-pointer items-center gap-3 rounded-2xl px-3.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut size={18} aria-hidden />
            Logg ut
          </button>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col md:min-w-0">
        {/* Top bar (phone) */}
        <header className="flex h-13 shrink-0 items-center justify-between bg-toppfelt pr-2 pl-5 md:hidden">
          <Wordmark className="text-xl" />
          <Button variant="ghost" size="icon" aria-label="Meny" onClick={() => setMenyÅpen(true)}>
            <MoreHorizontal size={22} />
          </Button>
        </header>

        {/* pb-28 keeps the content clear of the bottom nav on a phone. The content area is centred; pages
            narrower than it keep to its left edge (no mx-auto), so every page starts in the same place */}
        <main className="flex-1 p-4 pb-28 md:p-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>

        {/* Bottom nav (phone) */}
        <nav
          aria-label="Hovedmeny"
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-toppfelt/90 backdrop-blur safe-area-bottom md:hidden"
        >
          <div className="flex justify-around px-2 pt-1.5 pb-2">
            {HOVEDSIDER.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex min-w-20 flex-col items-center gap-1 py-1 text-xs transition-colors',
                    isActive ? 'font-bold text-primary' : 'font-medium text-muted-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-8 w-15 items-center justify-center rounded-full transition-colors',
                        isActive && 'bg-primary/18',
                      )}
                    >
                      <Icon size={22} aria-hidden />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>

      {/* "⋯" menu (phone) */}
      <Sheet open={menyÅpen} onClose={lukkMeny} title="Meny">
        <div className="flex flex-col gap-2">
          {INNSTILLINGER.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={lukkMeny}
              className={cn(cardVariants({ interactive: true }), 'flex h-14 items-center gap-3.5 px-4 font-bold')}
            >
              <Icon size={20} aria-hidden />
              {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => {
              lukkMeny()
              dispatch(logout())
            }}
            className="flex h-14 cursor-pointer items-center gap-3.5 rounded-lg px-4 font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut size={20} aria-hidden />
            Logg ut
          </button>
        </div>
      </Sheet>
    </div>
  )
}
