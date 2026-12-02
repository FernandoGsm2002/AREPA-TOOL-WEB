import { useEffect, useState } from "react";
import { Activity, ChevronLeft, ChevronRight, Download, FileText, RefreshCw, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { webApiFetch } from "@/lib/web-session";

type Attachment = { name: string; sha256: string; size_bytes: number; created_at: string };

type Report = {
  task_id: string;
  client_run_id: string;
  operation: string;
  device_model: string | null;
  success: boolean;
  error_message: string | null;
  details: Record<string, string> | null;
  log_sha256: string;
  log_bytes: number;
  log_text?: string;
  attachments?: Attachment[];
  created_at: string;
  username: string;
  email: string;
};

type Summary = { total: number; successful: number; failed: number; review_required: number };

const pageSize = 30;
const operationNames: Record<string, string> = {
  "Remove Security Plugin [ INFINIX ADB ]": "SecPlugin New Method",
  "Enable ADB [ META ]": "Enable ADB NVRAM",
  "Read ADB [ META ]": "Read ADB NVRAM",
  "Analyze AntiCrack [ TRANSSION ADB ]": "Analyze AntiCrack ADB",
  "Remove Security Plugin V2 [ TRANSSION ADB ]": "Remove Security Plugin V2",
};

function download(report: Report) {
  const url = URL.createObjectURL(new Blob([report.log_text || ""], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${report.task_id}.log`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ProcessDiagnostics() {
  const [reports, setReports] = useState<Report[]>([]);
  const [selected, setSelected] = useState<Report | null>(null);
  const [summary, setSummary] = useState<Summary>({ total: 0, successful: 0, failed: 0, review_required: 0 });
  const [operation, setOperation] = useState("");
  const [result, setResult] = useState("");
  const [taskId, setTaskId] = useState("");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = async (nextPage: number, search = taskId) => {
    setBusy(true);
    setError("");
    try {
      const response = await webApiFetch("/api/admin/operation-diagnostics/list", {
        limit: pageSize, offset: nextPage * pageSize, operation, result,
        taskId: search.trim().toUpperCase(),
      });
      if (!response?.success) throw new Error(response?.error || "No se pudo cargar el historial.");
      setReports(response.reports || []);
      setSummary(response.summary || { total: 0, successful: 0, failed: 0, review_required: 0 });
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar el historial.");
    } finally { setBusy(false); }
  };

  const open = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      const response = await webApiFetch("/api/admin/operation-diagnostics/detail", { taskId: id });
      if (!response?.success) throw new Error(response?.error || "No se pudo abrir el diagnóstico.");
      setSelected(response.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir el diagnóstico.");
    } finally { setBusy(false); }
  };

  const openAttachment = async (name: string) => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const response = await webApiFetch("/api/admin/operation-diagnostics/attachment", {
        taskId: selected.task_id, name,
      });
      if (!response?.success) throw new Error(response?.error || "No se pudo descargar el adjunto.");
      const binary = atob(response.data || "");
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo descargar el adjunto.");
    } finally { setBusy(false); }
  };

  useEffect(() => { void load(0, ""); }, [operation, result]);

  return <section className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-xl font-semibold">SecPlugin · New Method</h2>
        <p className="text-muted-foreground mt-1 max-w-3xl text-sm">Diagnósticos silenciosos de SecPlugin, Enable ADB y Read ADB. El usuario ve solo el progreso; aquí queda el trace técnico, el resultado y la evidencia AntiCrack.</p>
      </div>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void load(page)}><RefreshCw/>Actualizar</Button>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="border-border/60 bg-card rounded-xl border p-4"><Activity/><p className="mt-3 text-2xl font-semibold">{summary.total}</p><p className="text-muted-foreground text-xs">Procesos</p></div>
      <div className="border-border/60 bg-card rounded-xl border p-4"><ShieldCheck className="text-emerald-600"/><p className="mt-3 text-2xl font-semibold">{summary.successful}</p><p className="text-muted-foreground text-xs">Exitosos</p></div>
      <div className="border-border/60 bg-card rounded-xl border p-4"><ShieldAlert className="text-destructive"/><p className="mt-3 text-2xl font-semibold">{summary.failed}</p><p className="text-muted-foreground text-xs">Fallidos</p></div>
      <div className="border-border/60 bg-card rounded-xl border p-4"><ShieldAlert className="text-amber-600"/><p className="mt-3 text-2xl font-semibold">{summary.review_required}</p><p className="text-muted-foreground text-xs">AntiCrack por revisar</p></div>
    </div>

    <div className="flex flex-wrap gap-2">
      <select aria-label="Operación" className="border-border bg-background h-9 rounded-md border px-3 text-sm" value={operation} onChange={event => setOperation(event.target.value)}>
        <option value="">Todas las operaciones</option>
        {Object.entries(operationNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select aria-label="Resultado" className="border-border bg-background h-9 rounded-md border px-3 text-sm" value={result} onChange={event => setResult(event.target.value)}>
        <option value="">Todos los resultados</option><option value="success">Exitosos</option><option value="failed">Fallidos</option>
      </select>
      <input aria-label="Buscar por Task ID" placeholder="AT-XXXXXX" className="border-border bg-background h-9 min-w-44 rounded-md border px-3 font-mono text-sm uppercase" value={taskId} onChange={event => setTaskId(event.target.value)} onKeyDown={event => { if (event.key === "Enter") void load(0); }} />
      <Button variant="outline" size="sm" disabled={busy || !taskId.trim()} onClick={() => void load(0)}><Search/>Buscar</Button>
      {taskId && <Button variant="ghost" size="sm" onClick={() => { setTaskId(""); void load(0, ""); }}>Limpiar</Button>}
    </div>
    {error && <p role="alert" className="text-destructive border-destructive/30 rounded-lg border p-3 text-sm">{error}</p>}

    <div className="border-border/60 overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-xs"><tr><th className="p-3">Fecha / Task ID</th><th className="p-3">Operación</th><th className="p-3">Dispositivo</th><th className="p-3">Usuario</th><th className="p-3">Resultado</th><th className="p-3">AntiCrack</th><th className="p-3">Log</th></tr></thead>
        <tbody>{reports.map(report => {
          const antiCrack = report.details?.antiCrackAfter || "Sin captura";
          const review = antiCrack.includes("review_required");
          return <tr key={report.task_id} className="border-border/50 border-t">
            <td className="p-3 whitespace-nowrap"><b className="font-mono text-xs">{report.task_id}</b><span className="text-muted-foreground block text-xs">{new Date(report.created_at).toLocaleString("es-PE")}</span></td>
            <td className="p-3 text-xs">{operationNames[report.operation] || report.operation}</td>
            <td className="p-3"><b>{report.device_model || "Sin lectura"}</b><span className="text-muted-foreground block text-xs">Android {report.details?.android || "—"}</span></td>
            <td className="p-3 text-xs"><b>{report.username}</b><span className="text-muted-foreground block">{report.email}</span></td>
            <td className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${report.success ? "bg-emerald-500/15 text-emerald-600" : "bg-destructive/10 text-destructive"}`}>{report.success ? "Exitoso" : "Fallido"}</span></td>
            <td className={`p-3 text-xs ${review ? "text-amber-600" : "text-muted-foreground"}`}>{review ? "Revisar" : antiCrack === "Sin captura" ? antiCrack : "Sin detección observada"}</td>
            <td className="p-3"><Button variant="outline" size="sm" disabled={busy} onClick={() => void open(report.task_id)}><FileText/>Abrir</Button></td>
          </tr>;
        })}{reports.length === 0 && <tr><td colSpan={7} className="text-muted-foreground p-8 text-center">No hay diagnósticos para estos filtros.</td></tr>}</tbody>
      </table>
    </div>
    {summary.total > 0 && <div className="flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">{page * pageSize + 1}–{Math.min((page + 1) * pageSize, summary.total)} de {summary.total}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy || page === 0} onClick={() => void load(page - 1)}><ChevronLeft/>Anterior</Button><Button size="sm" variant="outline" disabled={busy || (page + 1) * pageSize >= summary.total} onClick={() => void load(page + 1)}>Siguiente<ChevronRight/></Button></div></div>}

    {selected && <div className="border-border/60 bg-card rounded-xl border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{selected.task_id} · {operationNames[selected.operation] || selected.operation}</h3><p className="text-muted-foreground mt-1 text-xs">{selected.device_model || "Sin lectura"} · {selected.username} · {new Date(selected.created_at).toLocaleString("es-PE")}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => download(selected)}><Download/>Descargar</Button><Button size="sm" variant="outline" onClick={() => setSelected(null)}>Cerrar</Button></div></div>
      {selected.error_message && <p className="text-destructive border-destructive/30 mt-4 rounded-lg border p-3 text-sm">{selected.error_message}</p>}
      {selected.details?.antiCrackAfter && <div className="border-border/60 bg-muted/30 mt-4 rounded-lg border p-3"><p className="text-sm font-medium">AntiCrack después del reinicio</p><p className="mt-1 font-mono text-xs break-all">{selected.details.antiCrackAfter}</p></div>}
      {!!selected.attachments?.length && <div className="border-border/60 mt-4 rounded-lg border p-3"><p className="text-sm font-medium">Binarios capturados</p><div className="mt-2 grid gap-2">{selected.attachments.map(attachment => <div key={attachment.name} className="border-border/60 flex flex-wrap items-center justify-between gap-2 rounded-md border p-2"><span className="font-mono text-xs break-all">{attachment.name} · {attachment.size_bytes} bytes</span><Button size="sm" variant="outline" disabled={busy} onClick={() => void openAttachment(attachment.name)}><Download/>Descargar</Button></div>)}</div></div>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(selected.details || {}).map(([key, value]) => <div key={key} className="border-border/60 rounded-lg border p-3"><span className="text-muted-foreground text-xs">{key}</span><p className="mt-1 font-mono text-xs break-all">{value}</p></div>)}</div>
      <p className="text-muted-foreground mt-4 font-mono text-xs break-all">SHA-256 {selected.log_sha256} · {selected.log_bytes} bytes</p>
      <pre className="border-border/60 bg-background mt-3 max-h-[560px] overflow-auto rounded-lg border p-4 font-mono text-xs whitespace-pre-wrap">{selected.log_text}</pre>
    </div>}
  </section>;
}
