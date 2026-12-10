import * as React from "react"

// Below this width the sidebar is a slide-out drawer opened from the top bar.
// Matches DashboardLayout's MobileHeader (lg:hidden) and the sidebar's lg:
// classes: at 768 the sidebar used to pin open while the top bar's menu button
// still showed, leaving tablets a third of the screen narrower.
const MOBILE_BREAKPOINT = 1024

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return !!isMobile
}
