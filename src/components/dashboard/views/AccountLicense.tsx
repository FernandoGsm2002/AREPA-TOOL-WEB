import { useEffect, useState } from "react";
import { Loader2, BadgeCheck, CalendarClock, Clock3, Mail, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { webApiFetch, loadSession, type WebUser } from "@/lib/web-session";

const statusLabel: Record<string, string> = {
  active: "Activa",
  admin: "Administrador",
  pending: "Pendiente de aprobación",
  suspended: "Suspendida",
};

type PcChangeStatus = {
  availableAt: string | null;
  exempt: boolean;
  serverOffsetMs: number;
  error?: boolean;
};

function countdown(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
}

export default function AccountLicense() {
  const [user, setUser] = useState<WebUser | null>(loadSession()?.user ?? null);
  const [pcChange, setPcChange] = useState<PcChangeStatus | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let mounted = true;
    async function refresh() {
      try {
        const data = await webApiFetch("/api/web-me", {});
        if (!mounted) return;
        if (!data) {
          window.location.href = "/login";
          return;
        }
        if (data.success) {
          const serverTimestamp = Date.parse(data.serverTime ?? "");
          setUser({
            userId: data.userId,
            username: data.username,
            email: data.email,
            status: data.status,
            subscriptionEnd: data.subscriptionEnd,
            dhruOrderId: data.dhruOrderId,
          });
          setPcChange({
            availableAt: data.pcChangeAvailableAt ?? null,
            exempt: data.pcChangeExempt === true,
            serverOffsetMs: Number.isFinite(serverTimestamp) ? serverTimestamp - Date.now() : 0,
          });
        } else {
          setPcChange({ availableAt: null, exempt: false, serverOffsetMs: 0, error: true });
        }
      } catch {
        if (mounted) setPcChange({ availableAt: null, exempt: false, serverOffsetMs: 0, error: true });
      }
    }
    void refresh();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener("focus", refresh);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (!user) {
    return (
      <div className="dashboard-state text-muted-foreground flex items-center gap-2 text-sm" role="status">
        <Loader2 className="size-4 animate-spin" />
        Cargando…
      </div>
    );
  }

  const expiresText = user.subscriptionEnd
    ? new Date(user.subscriptionEnd).toLocaleDateString("es", { year: "numeric", month: "long", day: "numeric" })
    : "Sin fecha de vencimiento";
  const remainingSeconds = pcChange?.availableAt
    ? Math.max(0, Math.ceil((Date.parse(pcChange.availableAt) - now - pcChange.serverOffsetMs) / 1000))
    : 0;

  return (
    <div className="dashboard-view dashboard-account">
      <h2 className="dashboard-heading">Cuenta y Licencia</h2>
      <p className="dashboard-description">Estado de tu cuenta ArepaTool.</p>

      <div className="dashboard-account-details">
        <div className="dashboard-account-identity">
          <User className="dashboard-account-avatar" aria-hidden="true" />
          <span>{user.username}</span>
        </div>
        <div className="dashboard-account-row">
          <Mail className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          <span>{user.email}</span>
        </div>
        <div className="dashboard-account-row">
          <BadgeCheck className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          <Badge variant={user.status === "suspended" ? "destructive" : "default"}>
            {statusLabel[user.status] ?? user.status}
          </Badge>
        </div>
        <div className="dashboard-account-row">
          <CalendarClock className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
          <span>Vence: {expiresText}</span>
        </div>
        {user.dhruOrderId && (
          <p className="dashboard-account-order text-muted-foreground font-mono text-xs">
            Orden: {user.dhruOrderId}
          </p>
        )}
      </div>
      <section className="dashboard-pc-change" aria-labelledby="pc-change-heading">
        <div className="dashboard-pc-change-icon"><Clock3 className="size-5" aria-hidden="true" /></div>
        <div>
          <h3 id="pc-change-heading">Cambio de PC</h3>
          {!pcChange && <p>Consultando disponibilidad…</p>}
          {pcChange?.error && <p>No se pudo consultar el tiempo restante. Inténtalo de nuevo más tarde.</p>}
          {pcChange?.exempt && <p>Puedes cambiar de PC sin tiempo de espera.</p>}
          {pcChange && !pcChange.error && !pcChange.exempt && !pcChange.availableAt &&
            <p>Aún no hay una PC vinculada a tu cuenta.</p>}
          {pcChange && !pcChange.error && !pcChange.exempt && pcChange.availableAt && remainingSeconds > 0 && <>
            <p>Podrás cambiar de PC sin costo en:</p>
            <time className="dashboard-pc-countdown" dateTime={pcChange.availableAt}>{countdown(remainingSeconds)}</time>
          </>}
          {pcChange && !pcChange.error && !pcChange.exempt && pcChange.availableAt && remainingSeconds === 0 &&
            <p>Ya puedes cambiar de PC sin costo.</p>}
        </div>
      </section>
    </div>
  );
}
