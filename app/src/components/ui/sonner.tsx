import { useIsDark } from "@/components/layout/ThemeSync"
import { useT } from "@/i18n"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useIsDark() ? "dark" : "light"
  const t = useT()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      containerAriaLabel={t.shared.ui.notifications}
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // NFR-UX-5: an error's text can be selected and copied.
          title: "selectable",
          description: "selectable",
        },
        closeButtonAriaLabel: t.shared.ui.closeToast,
      }}
      {...props}
    />
  )
}

export { Toaster }
