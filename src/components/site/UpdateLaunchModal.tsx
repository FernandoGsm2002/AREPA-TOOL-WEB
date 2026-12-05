import { useState } from "react";
import { Rocket, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { modalCopy, type Locale } from "@/lib/i18n";

export default function UpdateLaunchModal({ locale = "es" }: { locale?: Locale }) {
  const [open, setOpen] = useState(true);
  const copy = modalCopy[locale];
  const reopenLabel = locale === "es" ? "Novedades 3.0.8" : locale === "pt-br" ? "Novidades 3.0.8" : "What’s new in 3.0.8";

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="w-[calc(100vw-1rem)] max-w-none max-h-[calc(100dvh-1rem)] gap-0 overflow-y-auto rounded-[1.35rem] border-white/15 bg-[#101112] p-0 text-white shadow-2xl shadow-black/40 sm:w-[min(94vw,58rem)] sm:max-h-[calc(100vh-2rem)]" aria-describedby={undefined}>
          <DialogTitle className="sr-only">{copy.updateTitle}</DialogTitle>
          <DialogClose asChild>
            <button
              type="button"
              className="sticky top-3 z-20 ml-auto mr-3 mt-3 -mb-12 flex size-10 items-center justify-center rounded-full border border-white/20 bg-[#101112] text-white shadow-lg transition-colors hover:bg-[#242526] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
              aria-label={locale === "es" ? "Cerrar anuncio" : locale === "en" ? "Close announcement" : "Fechar anúncio"}
            >
              <X className="size-5" />
            </button>
          </DialogClose>
          <img
            src="/pngs/arepatool-v3.0.8-update.png"
            alt={copy.updateTitle}
            width={1024}
            height={1536}
            className="block h-auto w-full"
          />
        </DialogContent>
      </Dialog>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="site-update-trigger fixed bottom-5 left-5 z-40 inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-[#171819] px-4 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#242526] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          aria-label={reopenLabel}
          title={reopenLabel}
        >
          <Rocket className="size-5 shrink-0 text-amber-300" />
          <span>{reopenLabel}</span>
        </button>
      )}
    </>
  );
}
