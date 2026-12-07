import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, Box, Users, KeyRound, RefreshCw, LogOut, Search, ShieldAlert, ShieldCheck, Upload, Copy, Check, Eye, EyeOff, ExternalLink, Pencil, Trash2, X, LoaderCircle, HardDriveUpload, Megaphone, Smartphone, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import "@/styles/admin.css";
import { clearSession, loadSession, webApiFetch } from "@/lib/web-session";
import AdminLogin from "./AdminLogin";
import TotpSecurity from "./TotpSecurity";
import RomCatalog from "./RomCatalog";
import SamsungRootCatalog from "./SamsungRootCatalog";
import AppleServiceAdmin from "./AppleServiceAdmin";
import CreditAccessPrices from "./CreditAccessPrices";
import MetaMdmDiagnostics from "./MetaMdmDiagnostics";
import ProcessDiagnostics from "./ProcessDiagnostics";
import DesktopAnnouncementAdmin from "./DesktopAnnouncementAdmin";
import ResellerPortalAdmin, { ResellerTopUp } from "./ResellerPortalAdmin";
import ArpKnxGuardAdmin from "./ArpKnxGuardAdmin";
import CorePackageAdmin, { type CoreRelease } from "./CorePackageAdmin";
import { readApkMetadata } from "@/lib/apk-metadata";

type Tab = "users" | "rentals" | "credit-prices" | "task" | "mtk" | "meta-mdm" | "payjoy-newsec" | "secplugin-new" | "xiaomi" | "apple" | "arpknxguard" | "apks" | "roms" | "samsung-root" | "version" | "announcements" | "resellers" | "reseller-portal" | "partners" | "security";
const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "users", label: "Usuarios", icon: Users }, { id: "task", label: "Task IDs", icon: Search },
  { id: "rentals", label: "Licencias de alquiler", icon: KeyRound },
  { id: "credit-prices", label: "Créditos · Recargas y tarifas", icon: KeyRound },
  { id: "mtk", label: "MTK · Historial", icon: AlertTriangle },
  { id: "meta-mdm", label: "MDM META · Diagnósticos", icon: ShieldAlert },
  { id: "payjoy-newsec", label: "PayJoy NewSec · Diagnósticos", icon: ShieldAlert },
  { id: "secplugin-new", label: "SecPlugin · New Method", icon: Activity },
  { id: "xiaomi", label: "Xiaomi Auth · Historial", icon: ShieldCheck },
  { id: "apple", label: "Apple · Servicio", icon: ShieldCheck },
  { id: "arpknxguard", label: "ARPKNXGUARD", icon: ShieldCheck },
  { id: "apks", label: "APK Catalog", icon: Box }, { id: "roms", label: "ROMs", icon: HardDriveUpload }, { id: "samsung-root", label: "Samsung Root", icon: Smartphone }, { id: "version", label: "Actualización", icon: Upload },
  { id: "announcements", label: "Anuncio V3", icon: Megaphone },
  { id: "resellers", label: "Revendedores", icon: KeyRound },
  { id: "reseller-portal", label: "Portal de revendedores", icon: Megaphone },
  { id: "partners", label: "API Partners", icon: Activity },
  { id: "security", label: "Seguridad", icon: ShieldCheck },
];

const date = (value?: string | null) => value ? new Date(value).toLocaleString("es-PE") : "—";
const money = (value?: string | number) => `$${Number(value || 0).toFixed(2)}`;
type ApkDraft = { id?: string; name: string; version: string; packageName: string; category: string; description: string; isActive: boolean; apkFile: string; iconFile: string; icon: Blob | null; iconPreview: string; file: File | null };
type ResellerDraft = { id?: string; username: string; name: string; email: string; status: string; price3m: string; price6m: string; price12m: string; creditPrice: string; rentalPrice: string; arpknxguardPrice: string; arpknxguardPremiumPrice: string; telegramChatId: string };
type PartnerDraft = { id?: string; name: string; status: string; requestsPerMinute: string; requestsPerDay: string; notes: string; frp: boolean; unlock: boolean };
const emptyApkDraft = (): ApkDraft => ({ name: "", version: "", packageName: "", category: "general", description: "", isActive: true, apkFile: "", iconFile: "", icon: null, iconPreview: "", file: null });
// El software Dhru agrega /api/index.php automáticamente a este dominio.
const DHRU_API_URL = "https://dhru.arepatool.com";

const fileSha256 = async (file: File) => {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
};

const uploadFile = (url: string, file: File, contentType: string, onProgress: (percent: number) => void) => new Promise<void>((resolve, reject) => {
  const request = new XMLHttpRequest();
  request.open("PUT", url);
  request.setRequestHeader("Content-Type", contentType);
  request.upload.onprogress = event => {
    if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
  };
  request.onload = () => request.status >= 200 && request.status < 300
    ? resolve()
    : reject(new Error(`R2 respondió ${request.status} al cargar el instalador.`));
  request.onerror = () => reject(new Error("No se pudo conectar con R2 para cargar el instalador."));
  request.send(file);
});

const formatFileSize = (bytes?: number | null) => bytes
  ? `${(Number(bytes) / 1024 / 1024).toFixed(1)} MB`
  : "";

export default function Admin() {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("users");
  const [appleReloadKey, setAppleReloadKey] = useState(0);
  const [portalReloadKey, setPortalReloadKey] = useState(0);
  const [portalVisited, setPortalVisited] = useState(false);
  const [topUpReseller, setTopUpReseller] = useState<{ id: string; name: string; username: string } | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState(""); const [userFilter, setUserFilter] = useState("all"); const [page, setPage] = useState(0); const [totalUsers, setTotalUsers] = useState(0);
  const [task, setTask] = useState(""); const [operation, setOperation] = useState<any>(undefined);
  const [chargeDetail, setChargeDetail] = useState<any>(null);
  const [apks, setApks] = useState<any[]>([]); const [resellers, setResellers] = useState<any[]>([]); const [partners, setPartners] = useState<any[]>([]); const [partnerLogs, setPartnerLogs] = useState<any[]>([]);
  const [unsupportedMtk, setUnsupportedMtk] = useState<any[]>([]); const [mtkPage, setMtkPage] = useState(0); const [totalUnsupportedMtk, setTotalUnsupportedMtk] = useState(0);
  const [successfulMtk, setSuccessfulMtk] = useState<any[]>([]); const [successfulMtkPage, setSuccessfulMtkPage] = useState(0); const [totalSuccessfulMtk, setTotalSuccessfulMtk] = useState(0);
  const [xiaomiOperations, setXiaomiOperations] = useState<any[]>([]); const [xiaomiPage, setXiaomiPage] = useState(0); const [totalXiaomiOperations, setTotalXiaomiOperations] = useState(0); const [xiaomiCreditCost, setXiaomiCreditCost] = useState("1"); const [xiaomiConfigBusy, setXiaomiConfigBusy] = useState(false);
  const [server3Price, setServer3Price] = useState(""); const [server3Enabled, setServer3Enabled] = useState(false); const [server3PriceAvailable, setServer3PriceAvailable] = useState(false); const [server3Busy, setServer3Busy] = useState(false);
  const [version, setVersion] = useState<any>(null); const [notice, setNotice] = useState("");
  const [coreReleases, setCoreReleases] = useState<CoreRelease[]>([]);
  const [updateFile, setUpdateFile] = useState<File | null>(null); const [updateBusy, setUpdateBusy] = useState(false); const [updateProgress, setUpdateProgress] = useState(0);
  const [visibleKeyId, setVisibleKeyId] = useState<string | null>(null); const [copied, setCopied] = useState("");
  const [apkDraft, setApkDraft] = useState<ApkDraft | null>(null); const [apkBusy, setApkBusy] = useState(false);
  const [apkParsing, setApkParsing] = useState(false);
  const [apkIconUrls, setApkIconUrls] = useState<Record<string, string>>({});
  const [resellerDraft, setResellerDraft] = useState<ResellerDraft | null>(null); const [resellerBusy, setResellerBusy] = useState(false);
  const [partnerDraft, setPartnerDraft] = useState<PartnerDraft | null>(null); const [partnerBusy, setPartnerBusy] = useState(false); const [partnerCredentials, setPartnerCredentials] = useState<any>(null);
  const [rentalCount, setRentalCount] = useState("1"); const [rentalPrefix, setRentalPrefix] = useState("arepatoolrent"); const [rentalBusy, setRentalBusy] = useState(false); const [rentalAccounts, setRentalAccounts] = useState<Array<{username:string;email:string;password:string}>>([]);

  const onPortalSessionExpired = useCallback(() => { setNeedsLogin(true); setAllowed(null); setTopUpReseller(null); }, []);

  const call = async (path: string, body: Record<string, unknown> = {}) => {
    const data = await webApiFetch(`/api/admin/${path}`, body);
    if (!data) { setNeedsLogin(true); setAllowed(null); return null; }
    if (!data.success) { setNotice(data.error || "No se pudo completar la acción."); return null; }
    return data;
  };
  const loadUsers = async (nextPage = page, filter = userFilter) => { const d = await call("users/list", { search, status:filter === "all" ? "" : filter, limit:30, offset:nextPage * 30 }); if (d) { setUsers(d.users); setTotalUsers(d.total); setPage(nextPage); } };
  const loadUnsupportedMtk = async (nextPage = mtkPage) => { const d = await call("mtk/unsupported/list", { limit:50, offset:nextPage * 50 }); if (d) { setUnsupportedMtk(d.devices); setTotalUnsupportedMtk(d.total); setMtkPage(nextPage); } };
  const loadSuccessfulMtk = async (nextPage = successfulMtkPage) => { const d = await call("mtk/successful/list", { limit:50, offset:nextPage * 50 }); if (d) { setSuccessfulMtk(d.operations); setTotalSuccessfulMtk(d.total); setSuccessfulMtkPage(nextPage); } };
  const loadXiaomiOperations = async (nextPage = xiaomiPage) => { const d = await call("xiaomi-auth/list", { limit:50, offset:nextPage * 50 }); if (d) { setXiaomiOperations(d.operations); setTotalXiaomiOperations(d.total); setXiaomiPage(nextPage); } };
  const loadXiaomiConfig = async () => { const d = await call("xiaomi-auth/config/get"); if (d) setXiaomiCreditCost(String(d.creditCost ?? "1")); };
  const saveXiaomiConfig = async (e: React.FormEvent) => { e.preventDefault(); if (xiaomiConfigBusy) return; const value = Number(xiaomiCreditCost); if (!Number.isFinite(value) || value <= 0) { setNotice("Indica un costo Xiaomi Auth mayor que 0."); return; } setXiaomiConfigBusy(true); setNotice(""); try { const d = await call("xiaomi-auth/config/save", { creditCost:value }); if (d) { setXiaomiCreditCost(String(d.creditCost)); setNotice("Precio Xiaomi Auth actualizado."); } } finally { setXiaomiConfigBusy(false); } };
  const loadServer3Price = async () => {
    const d = await call("credit-access/prices");
    if (!d) return;
    const row = (d.prices as Array<{operation_code:string;credit_cost:number|string|null;enabled:boolean}>)
      .find(price => price.operation_code === "xiaomi_auth_server3");
    setServer3PriceAvailable(Boolean(row));
    setServer3Price(row?.credit_cost == null ? "" : String(row.credit_cost));
    setServer3Enabled(row?.enabled === true);
  };
  const saveServer3Price = async (e: React.FormEvent) => {
    e.preventDefault(); if (server3Busy || !server3PriceAvailable) return;
    const raw = server3Price.trim(); const value = Number(raw);
    if (raw && (!/^\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isFinite(value) || value <= 0 || value > 10000)) {
      setNotice("Indica un precio de Server 3 mayor que cero, con hasta dos decimales."); return;
    }
    if (server3Enabled && !raw) { setNotice("Define el precio antes de activar Server 3."); return; }
    setServer3Busy(true); setNotice("");
    try {
      const d = await call("credit-access/prices/save", {
        operationCode: "xiaomi_auth_server3", creditCost: raw ? value : null, enabled: server3Enabled,
      });
      if (d) { setServer3Price(d.price.credit_cost == null ? "" : String(d.price.credit_cost)); setServer3Enabled(d.price.enabled); setNotice("Precio de Server 3 actualizado."); }
    } finally { setServer3Busy(false); }
  };
  const loadTab = async (next: Tab = tab) => {
    if (next === "reseller-portal") { setPortalVisited(true); setPortalReloadKey(value => value + 1); }
    if (next === "apple") setAppleReloadKey(value => value + 1);
    if (next === "users") await loadUsers();
    if (next === "apks") { const d = await call("apks/list"); if (d) { setApks(d.apks); const icons = await Promise.all((d.apks as any[]).filter(a=>a.icon_file?.startsWith("catalog/icons/")).map(async a => { try { const result = await webApiFetch("/api/admin/apks/icon-url", { key: a.icon_file }); return [a.icon_file, result?.url || ""] as const; } catch { return [a.icon_file, ""] as const; } })); setApkIconUrls(Object.fromEntries(icons)); } }
    if (next === "resellers") { const d = await call("resellers/list"); if (d) setResellers(d.resellers); }
    if (next === "partners") { const [partnerData, logData] = await Promise.all([call("partners/list"), call("partners/logs", {limit:100})]); if (partnerData) setPartners(partnerData.partners); if (logData) setPartnerLogs(logData.logs); }
    if (next === "mtk") await Promise.all([loadSuccessfulMtk(), loadUnsupportedMtk()]);
    if (next === "xiaomi") await Promise.all([loadXiaomiOperations(), loadXiaomiConfig(), loadServer3Price()]);
    if (next === "version") {
      const [versionData, coreData] = await Promise.all([call("app-version/get"), call("core-package/get")]);
      if (versionData) setVersion(versionData.version || { latest_version:"", min_version:"", download_url:"", sha256:"", message:"" });
      if (coreData) setCoreReleases(coreData.releases || []);
    }
  };
  useEffect(() => {
    const session = loadSession();
    if (!session) { setNeedsLogin(true); return; }
    if (session.user.status !== "admin") { setAllowed(false); return; }
    setAllowed(true); loadTab("users");
  }, []);
  const onLoginSuccess = () => { setNeedsLogin(false); setAllowed(true); loadTab("users"); };
  const choose = (next: Tab) => { setTab(next); setNotice(""); loadTab(next); };
  const resetSession = async (id: string) => { if (confirm("¿Liberar la sesión y HWID de este usuario?")) { await call("users/reset-session", { userId:id }); loadUsers(); } };
  const suspend = async (id: string, current: string) => { const status = current === "suspended" ? "active" : "suspended"; if (confirm(`¿Cambiar estado a ${status}?`)) { await call("users/update", {userId:id,status}); loadUsers(); } };
  const removeUser = async (id:string, username:string) => { if (confirm(`Eliminar definitivamente a ${username}?`)) { await call("users/delete", {userId:id}); loadUsers(); } };
  const searchTask = async (e: React.FormEvent) => { e.preventDefault(); setOperation(undefined); setChargeDetail(null); const d = await call("operations/find", { taskId:task }); if (d) setOperation(d.operation); };
  const openTaskCharge = async (requestId: string) => { const d = await call("credit-access/charges/detail", { requestId }); if (d) setChargeDetail(d.charge); };
  const editApk = (apk?: any) => setApkDraft(apk ? { id: apk.id, name: apk.name || "", version: apk.version || "", packageName: apk.package_name || "", category: apk.category || "general", description: apk.description || "", isActive: apk.is_active !== false, apkFile: apk.apk_file || "", iconFile: apk.icon_file || "", icon: null, iconPreview: apkIconUrls[apk.icon_file] || "", file: null } : emptyApkDraft());
  const selectApkFile = async (file: File | null) => {
    if (!apkDraft) return;
    if (!file) { setApkDraft({ ...apkDraft, file: null, icon: null }); return; }
    setApkParsing(true); setNotice("Leyendo datos e icono del APK…");
    try {
      const metadata = await readApkMetadata(file);
      setApkDraft(current => current ? { ...current, file, icon: metadata.icon,
        iconPreview: metadata.iconPreview, name: current.name || metadata.name,
        version: current.version || metadata.version, packageName: current.packageName || metadata.packageName } : null);
      setNotice(metadata.icon ? "Icono detectado automáticamente." : "Este APK no incluye un icono legible; se guardará sin imagen.");
    } catch (error) {
      setApkDraft(current => current ? { ...current, file, icon: null, iconPreview: "" } : null);
      setNotice(error instanceof Error ? `No se pudo leer el icono: ${error.message}` : "No se pudo leer el icono del APK.");
    } finally { setApkParsing(false); }
  };
  const saveApk = async (e: React.FormEvent) => {
    e.preventDefault(); if (!apkDraft || apkBusy || apkParsing) return;
    if (!apkDraft.name.trim() || !apkDraft.version.trim() || (!apkDraft.file && !apkDraft.apkFile)) { setNotice("Indica nombre, versión y selecciona un APK."); return; }
    setApkBusy(true); setNotice("");
    try {
      let uploadedKey: string | undefined;
      let uploadedIconKey: string | undefined;
      if (apkDraft.file) {
        const type = apkDraft.file.type || "application/vnd.android.package-archive";
        const signed = await call("apks/upload-url", { filename: apkDraft.file.name, contentType: type, sizeBytes: apkDraft.file.size });
        if (!signed) return;
        const upload = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": signed.contentType }, body: apkDraft.file });
        if (!upload.ok) throw new Error(`R2 respondió ${upload.status} al cargar el APK.`);
        uploadedKey = signed.key;
        if (apkDraft.icon) {
          const iconSigned = await call("apks/icon-upload-url", { sizeBytes: apkDraft.icon.size });
          if (!iconSigned) return;
          const iconUpload = await fetch(iconSigned.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/png" }, body: apkDraft.icon });
          if (!iconUpload.ok) throw new Error(`R2 respondió ${iconUpload.status} al cargar el icono.`);
          uploadedIconKey = iconSigned.key;
        }
      }
      const saved = await call("apks/save", { id: apkDraft.id, name: apkDraft.name.trim(), version: apkDraft.version.trim(), packageName: apkDraft.packageName.trim(), category: apkDraft.category, description: apkDraft.description.trim(), isActive: apkDraft.isActive, apkFile: apkDraft.apkFile, iconFile: apkDraft.iconFile, uploadedKey, uploadedIconKey });
      if (!saved) return;
      setApkDraft(null); await loadTab("apks"); setNotice("APK guardado y disponible para APK Installer.");
    } catch (err) { setNotice(err instanceof Error ? err.message : "No se pudo cargar el APK a R2."); }
    finally { setApkBusy(false); }
  };
  const deleteApk = async (apk: any) => { if (!confirm(`¿Eliminar “${apk.name}” del catálogo y de R2? Esta acción no se puede deshacer.`)) return; const done = await call("apks/delete", { id: apk.id }); if (done) { await loadTab("apks"); setNotice("APK eliminado del catálogo y R2."); } };
  const credit = (id: string) => { const reseller = resellers.find(item => item.id === id); if (reseller) setTopUpReseller({ id: reseller.id, name: reseller.name || "", username: reseller.username }); };
  const createReseller = () => setResellerDraft({ username:"", name:"", email:"", status:"active", price3m:"10.00", price6m:"14.00", price12m:"22.00", creditPrice:"1.00", rentalPrice:"1.50", arpknxguardPrice:"0.82", arpknxguardPremiumPrice:"1.64", telegramChatId:"" });
  const editReseller = (r:any) => setResellerDraft({ id:r.id, username:r.username||"", name:r.name||"", email:r.email||"", status:r.status||"active", price3m:String(r.service_price_3m??""), price6m:String(r.service_price_6m??""), price12m:String(r.service_price??""), creditPrice:String(r.credit_price??""), rentalPrice:String(r.rental_price??""), arpknxguardPrice:String(r.arpknxguard_price??"0.82"), arpknxguardPremiumPrice:String(r.arpknxguard_premium_price??"1.64"), telegramChatId:r.telegram_chat_id||"" });
  const saveReseller = async (e:React.FormEvent) => { e.preventDefault(); if (!resellerDraft || resellerBusy) return; const creating=!resellerDraft.id; setResellerBusy(true); setNotice(""); try { const saved=await call("resellers/save", resellerDraft); if (!saved) return; setResellerDraft(null); await loadTab("resellers"); setNotice(creating?"Revendedor creado. Su API key ya está disponible en su tarjeta.":"Precios y datos del revendedor guardados. Dhru los aplicará en la siguiente consulta."); } finally { setResellerBusy(false); } };
  const editPartner = (p?:any) => setPartnerDraft(p ? { id:p.id, name:p.name||"", status:p.status||"active", requestsPerMinute:String(p.requests_per_minute??10), requestsPerDay:String(p.requests_per_day??200), notes:p.notes||"", frp:(p.allowed_operations||[]).includes("erase-frp"), unlock:(p.allowed_operations||[]).includes("unlock-bootloader") } : { name:"", status:"active", requestsPerMinute:"10", requestsPerDay:"200", notes:"", frp:true, unlock:true });
  const savePartner = async (e:React.FormEvent) => { e.preventDefault(); if (!partnerDraft || partnerBusy) return; const allowedOperations=[partnerDraft.frp&&"erase-frp",partnerDraft.unlock&&"unlock-bootloader"].filter(Boolean); if (!allowedOperations.length) { setNotice("Selecciona al menos una operación."); return; } setPartnerBusy(true); setNotice(""); try { const saved=await call("partners/save", {...partnerDraft,allowedOperations}); if (!saved) return; setPartnerDraft(null); if (saved.credentials) setPartnerCredentials(saved.credentials); await loadTab("partners"); setNotice(saved.credentials?"Partner creado. Copia su secreto ahora: no se mostrará otra vez.":"Partner actualizado."); } finally { setPartnerBusy(false); } };
  const rotatePartner = async (id:string,name:string) => { if (!confirm(`¿Rotar la clave de ${name}? Su servicio Render deberá actualizarse inmediatamente.`)) return; const saved=await call("partners/rotate-secret", {partnerId:id}); if (saved) { setPartnerCredentials(saved.credentials); await loadTab("partners"); setNotice("Clave rotada. Copia el nuevo secreto ahora."); } };
  const copyDhruValue = async (id: string, value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(`${id}:${label}`); setTimeout(() => setCopied(""), 1800); }
    catch { setNotice("No se pudo copiar. Revisa los permisos del navegador."); }
  };
  const saveVersion = async (e:React.FormEvent) => {
    e.preventDefault(); if (updateBusy) return;
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const latestVersion = String(form.get("latestVersion") || "").trim();
    const downloadUrl = String(form.get("downloadUrl") || "").trim();
    const enteredSha256 = String(form.get("sha256") || "").trim();
    const parts = latestVersion.split(".").map(Number);
    const requiresCore = /^\d+\.\d+\.\d+$/.test(latestVersion) &&
      (parts[0] > 3 || parts[0] === 3 && parts[1] >= 1);
    if (requiresCore && !coreReleases.some(release => release.version === latestVersion)) {
      setNotice(`Publica primero el paquete principal ${latestVersion}.`); return;
    }
    if (!updateFile && !version?.installer_key && !downloadUrl) {
      setNotice("Selecciona un instalador o indica una URL HTTPS de respaldo."); return;
    }
    if (!updateFile && latestVersion !== version?.latest_version &&
        (!downloadUrl || !enteredSha256 ||
          enteredSha256.toLowerCase() === (version?.sha256 || "").toLowerCase())) {
      setNotice("Para publicar otra versión, carga su instalador nuevo. Si usas URL externa, indica su URL y SHA-256 nuevos."); return;
    }
    setUpdateBusy(true); setUpdateProgress(0); setNotice(updateFile ? "Preparando instalador…" : "Publicando actualización…");
    try {
      let uploadedKey: string | undefined;
      let sha256 = enteredSha256;
      if (updateFile) {
        setNotice("Calculando SHA-256…");
        sha256 = await fileSha256(updateFile);
        const signed = await call("app-version/upload-url", {
          version: latestVersion, filename: updateFile.name, sizeBytes: updateFile.size,
        });
        if (!signed) return;
        setNotice("Cargando instalador a R2…");
        await uploadFile(signed.uploadUrl, updateFile, signed.contentType, setUpdateProgress);
        uploadedKey = signed.key;
      }
      const saved = await call("app-version/save", {
        latestVersion,
        minVersion: form.get("minVersion"),
        downloadUrl,
        useExternalUrl: !updateFile && Boolean(downloadUrl),
        sha256,
        message: form.get("message"),
        uploadedKey,
        installerKey: version?.installer_key,
        installerFileName: updateFile?.name || version?.installer_file_name,
        installerSizeBytes: updateFile?.size || version?.installer_size_bytes,
      });
      if (!saved) return;
      setUpdateFile(null); setUpdateProgress(100); setVersion(saved.version);
      const installerInput = document.querySelector<HTMLInputElement>('input[accept^=".exe,.msi"]');
      if (installerInput) installerInput.value = "";
      setNotice(`Actualización ${latestVersion} publicada correctamente.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo publicar la actualización.");
    } finally { setUpdateBusy(false); }
  };
  const generateRentals = async (e: React.FormEvent) => {
    e.preventDefault(); if (rentalBusy) return;
    const count = Number(rentalCount);
    if (!Number.isInteger(count) || count < 1 || count > 50) { setNotice("La cantidad debe estar entre 1 y 50."); return; }
    setRentalBusy(true); setNotice(""); setRentalAccounts([]);
    try {
      const generated = await call("rentals/generate", { count, prefix: rentalPrefix });
      if (!generated) return;
      setRentalAccounts(generated.accounts || []);
      setNotice(`${generated.accounts?.length || 0} licencias creadas. Las 6 horas empiezan con su primer inicio de sesión.`);
    } finally { setRentalBusy(false); }
  };
  const copyRentalAccounts = async () => {
    const content = rentalAccounts.map((account) => `Usuario: ${account.username}\nCorreo: ${account.email}\nContraseña: ${account.password}\nDuración: 6 horas desde el primer inicio de sesión`).join("\n\n");
    try { await navigator.clipboard.writeText(content); setCopied("rentals"); setTimeout(() => setCopied(""), 1800); }
    catch { setNotice("No se pudo copiar las credenciales. Revisa los permisos del navegador."); }
  };
  if (needsLogin) return <AdminLogin onSuccess={onLoginSuccess} />;
  if (allowed === null) return <div className="flex min-h-screen items-center justify-center text-muted-foreground"><RefreshCw className="mr-2 size-4 animate-spin"/>Comprobando acceso…</div>;
  if (!allowed) return <div className="flex min-h-screen items-center justify-center p-6"><div className="border-destructive/30 bg-card max-w-md rounded-2xl border p-7 text-center"><ShieldAlert className="text-destructive mx-auto size-8"/><h1 className="font-display mt-4 text-xl font-bold">Acceso restringido</h1><p className="text-muted-foreground mt-2 text-sm">Esta cuenta no tiene permisos administrativos.</p><a href="/dashboard" className="text-primary mt-5 inline-block text-sm">Volver al panel</a></div></div>;
  const navigation = <>
    <a href="/" className="admin-brand"><img src="/pngs/arepatool-logo-mark.webp" alt="" width="36" height="36"/>ArepaTool</a>
    <p className="admin-sidebar-label">Administración</p>
    <nav className="admin-navigation">{tabs.map(({id,label,icon:Icon}) => <button key={id} type="button" aria-current={tab===id?"page":undefined} onClick={()=>{choose(id);setNavigationOpen(false)}} className="admin-navigation-item"><Icon className="size-4" aria-hidden="true"/><span>{label}</span></button>)}</nav>
    <div className="admin-session"><p>Sesión: <strong>{loadSession()?.user.username}</strong></p><Button variant="ghost" className="w-full justify-start" onClick={()=>{clearSession();setAllowed(null);setNeedsLogin(true)}}><LogOut/>Cerrar sesión</Button></div>
  </>;
  return <div className="admin-shell">
    <aside className="admin-sidebar">{navigation}</aside>
    <main className="admin-main"><header className="admin-page-header"><div className="admin-page-title"><Sheet open={navigationOpen} onOpenChange={setNavigationOpen}><SheetTrigger asChild><Button variant="outline" size="icon" className="admin-menu-toggle" aria-label="Administración"><Menu/></Button></SheetTrigger><SheetContent side="left" className="admin-mobile-sidebar"><SheetTitle className="sr-only">Administración</SheetTitle>{navigation}</SheetContent></Sheet><div><h1>{tabs.find(x=>x.id===tab)?.label}</h1><p>Control operativo</p></div></div><Button variant="outline" size="sm" onClick={()=>loadTab()}><RefreshCw className="size-4"/>Actualizar</Button></header>{notice&&<p className="admin-notice" role="status">{notice}</p>}
      {tab==="apple" && <AppleServiceAdmin key={appleReloadKey} />}
      {tab==="credit-prices" && <CreditAccessPrices />}
      {tab==="meta-mdm" && <MetaMdmDiagnostics />}
      {tab==="payjoy-newsec" && <MetaMdmDiagnostics operation="payjoy_newsec" />}
      {tab==="secplugin-new" && <ProcessDiagnostics />}
      {tab==="users" && <section><form className="mb-4 flex gap-2" onSubmit={e=>{e.preventDefault();setUserFilter("all");void loadUsers(0,"all")}}><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar usuario o email"/><Button>Buscar</Button></form><div className="mb-4 flex flex-wrap gap-2">{["all","active","pending","expired","suspended"].map(status=><Button key={status} size="sm" variant={userFilter===status?"default":"outline"} onClick={()=>{setUserFilter(status); void loadUsers(0,status)}}>{status==="all"?"Todos":status==="active"?"Activos":status==="pending"?"Pendientes":status==="expired"?"Vencidos":"Suspendidos"}</Button>)}</div><div className="border-border/60 overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Usuario</th><th className="p-3">Estado</th><th className="p-3">Vence</th><th className="p-3"></th></tr></thead><tbody>{users.map(u=><tr key={u.id} className="border-border/50 border-t"><td className="p-3"><b>{u.username}</b><span className="text-muted-foreground block text-xs">{u.email}</span></td><td className="p-3">{u.status==="expired"?"Vencida":u.status}</td><td className="p-3 text-xs">{date(u.subscription_end)}</td><td className="p-3 text-right">{u.status!=="expired"&&<Button size="sm" variant="ghost" onClick={()=>suspend(u.id,u.status)}>{u.status==="suspended"?"Activar":"Suspender"}</Button>}{u.status!=="admin"&&<Button size="sm" variant="ghost" className="text-destructive" onClick={()=>removeUser(u.id,u.username)}>Eliminar</Button>}</td></tr>)}</tbody></table></div><div className="mt-4 flex items-center justify-between text-sm"><span className="text-muted-foreground">{totalUsers} usuarios · Página {page+1} de {Math.max(1,Math.ceil(totalUsers/30))}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page===0} onClick={()=>loadUsers(page-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={(page+1)*30>=totalUsers} onClick={()=>loadUsers(page+1)}>Siguiente</Button></div></div></section>}
      {tab==="rentals" && <section className="max-w-4xl"><div className="border-primary/25 bg-primary/5 rounded-xl border p-5"><h2 className="font-display text-lg font-semibold">Generar licencias de 6 horas</h2><p className="text-muted-foreground mt-1 text-sm">Cada cuenta se activa al iniciar sesión por primera vez. Antes de eso no vence; después del primer acceso, expira exactamente 6 horas más tarde.</p><form onSubmit={generateRentals} className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem_auto]"><label className="grid gap-1.5 text-sm">Prefijo de usuario<Input value={rentalPrefix} onChange={e=>setRentalPrefix(e.target.value.toLowerCase())} maxLength={60} placeholder="arepatoolrent"/></label><label className="grid gap-1.5 text-sm">Cantidad<Input type="number" min="1" max="50" value={rentalCount} onChange={e=>setRentalCount(e.target.value)}/></label><Button className="self-end" disabled={rentalBusy}>{rentalBusy?<LoaderCircle className="animate-spin"/>:<KeyRound/>}{rentalBusy?"Generando…":"Generar"}</Button></form></div>{rentalAccounts.length>0&&<div className="border-border/60 bg-card mt-5 rounded-xl border"><div className="border-border/60 flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">Credenciales recién creadas</h3><p className="text-muted-foreground mt-1 text-xs">Guárdalas ahora: las contraseñas no se vuelven a mostrar.</p></div><Button size="sm" variant="outline" onClick={copyRentalAccounts}>{copied==="rentals"?<Check/>:<Copy/>}{copied==="rentals"?"Copiado":"Copiar todo"}</Button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Usuario</th><th className="p-3">Correo</th><th className="p-3">Contraseña</th></tr></thead><tbody>{rentalAccounts.map(account=><tr key={account.username} className="border-border/50 border-t"><td className="p-3 font-mono">{account.username}</td><td className="p-3 font-mono text-xs">{account.email}</td><td className="p-3 font-mono">{account.password}</td></tr>)}</tbody></table></div></div>}</section>}
      {tab==="task" && <section className="max-w-3xl"><p className="text-muted-foreground mb-4 text-sm">Consulta el registro enviado por la herramienta Windows.</p><form onSubmit={searchTask} className="flex gap-2"><Input value={task} onChange={e=>setTask(e.target.value.toUpperCase())} placeholder="AT-XXXXXX"/><Button>Buscar Task ID</Button></form>{operation===null&&<p className="text-muted-foreground mt-5 text-sm">No existe una operación con ese Task ID.</p>}{operation&&<div className="mt-5 space-y-4"><pre className="border-border/60 bg-card overflow-auto rounded-xl border p-5 text-xs">{JSON.stringify({...operation, details: {...operation.details, output: undefined}},null,2)}</pre>{typeof operation.details?.output === "string" && <div><h3 className="mb-2 font-semibold">Salida completa de la consola</h3><pre className="border-border/60 bg-card max-h-[32rem] overflow-auto rounded-xl border p-5 text-xs whitespace-pre-wrap break-words">{operation.details.output}</pre></div>}{typeof operation.details?.chargeRequestId === "string" && <Button variant="outline" onClick={() => void openTaskCharge(operation.details.chargeRequestId)}>Ver cargo de créditos</Button>}{chargeDetail && <div><h3 className="mb-2 font-semibold">Cargo {chargeDetail.request_id}</h3><p className="text-muted-foreground text-sm">{chargeDetail.cost} créditos · {chargeDetail.status}</p><pre className="border-border/60 bg-card mt-2 max-h-[32rem] overflow-auto rounded-xl border p-5 text-xs whitespace-pre-wrap break-words">{chargeDetail.operation_log || "El resultado aún no ha llegado del cliente."}</pre></div>}</div>}</section>}
      {tab==="mtk" && <section className="space-y-9">
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Operaciones MTK exitosas</h2><p className="text-muted-foreground mt-1 text-sm">Confirmadas por la herramienta Windows después de completar la operación.</p></div><span className="bg-emerald-500/12 text-emerald-600 rounded-full px-3 py-1 text-xs font-medium">{totalSuccessfulMtk} éxitos</span></div>
          <div className="border-border/60 overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Modelo</th><th className="p-3">Android</th><th className="p-3">Operación</th><th className="p-3">Usuario</th><th className="p-3">Fecha</th></tr></thead><tbody>{successfulMtk.map(o=><tr key={o.id} className="border-border/50 border-t"><td className="p-3"><b>{o.sku||"—"}</b><span className="text-muted-foreground block text-xs">{o.codename||"—"}</span></td><td className="p-3">{o.android_version?`Android ${o.android_version}`:"No detectado"}</td><td className="p-3 text-emerald-600">{o.operation}</td><td className="p-3 text-xs">{o.username||"—"}<span className="text-muted-foreground block">{o.email||""}</span></td><td className="p-3 text-xs">{date(o.created_at)}</td></tr>)}{successfulMtk.length===0&&<tr><td className="text-muted-foreground p-6 text-center" colSpan={5}>Aún no hay operaciones exitosas.</td></tr>}</tbody></table></div>
          {totalSuccessfulMtk>0&&<div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Mostrando {successfulMtkPage*50+1}–{Math.min((successfulMtkPage+1)*50,totalSuccessfulMtk)} de {totalSuccessfulMtk} · Página {successfulMtkPage+1} de {Math.max(1,Math.ceil(totalSuccessfulMtk/50))}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={successfulMtkPage===0} onClick={()=>loadSuccessfulMtk(successfulMtkPage-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={(successfulMtkPage+1)*50>=totalSuccessfulMtk} onClick={()=>loadSuccessfulMtk(successfulMtkPage+1)}>Siguiente</Button></div></div>}
        </div>
        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">MTK no soportados</h2><p className="text-muted-foreground mt-1 text-sm">Read Info con una combinación XT y Android que todavía no tiene soporte publicado.</p></div><span className="text-primary bg-primary/10 rounded-full px-3 py-1 text-xs font-medium">{totalUnsupportedMtk} reportes</span></div>
          <div className="border-border/60 overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Modelo</th><th className="p-3">Android</th><th className="p-3">IMEI</th><th className="p-3">Usuario</th><th className="p-3">Último reporte</th><th className="p-3">Vistos</th></tr></thead><tbody>{unsupportedMtk.map(d=><tr key={d.id} className="border-border/50 border-t"><td className="p-3"><b>{d.sku||"—"}</b><span className="text-muted-foreground block text-xs">{d.codename||"—"} · {d.cpu||"—"}</span></td><td className="p-3">{d.android_version||"No detectado"}</td><td className="p-3 font-mono text-xs">{d.imei||"—"}</td><td className="p-3 text-xs">{d.username||"—"}<span className="text-muted-foreground block">{d.email||""}</span></td><td className="p-3 text-xs">{date(d.last_seen)}</td><td className="p-3">{d.report_count}</td></tr>)}{unsupportedMtk.length===0&&<tr><td className="text-muted-foreground p-6 text-center" colSpan={6}>Aún no hay reportes.</td></tr>}</tbody></table></div>
          {totalUnsupportedMtk>0&&<div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Mostrando {mtkPage*50+1}–{Math.min((mtkPage+1)*50,totalUnsupportedMtk)} de {totalUnsupportedMtk} · Página {mtkPage+1} de {Math.max(1,Math.ceil(totalUnsupportedMtk/50))}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={mtkPage===0} onClick={()=>loadUnsupportedMtk(mtkPage-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={(mtkPage+1)*50>=totalUnsupportedMtk} onClick={()=>loadUnsupportedMtk(mtkPage+1)}>Siguiente</Button></div></div>}
        </div>
      </section>}
      {tab==="xiaomi" && <section><form onSubmit={saveXiaomiConfig} className="border-primary/30 bg-card mb-5 flex flex-wrap items-end gap-4 rounded-xl border p-5"><label className="grid gap-1.5 text-sm"><span className="font-medium">Precio Xiaomi Auth (créditos)</span><Input required type="number" min="0.01" step="0.01" value={xiaomiCreditCost} onChange={e=>setXiaomiCreditCost(e.target.value)} disabled={xiaomiConfigBusy}/><span className="text-muted-foreground text-xs">Costo global descontado por cada FRP + Erase userdata.</span></label><Button disabled={xiaomiConfigBusy}>{xiaomiConfigBusy?<LoaderCircle className="animate-spin"/>:<Check/>}{xiaomiConfigBusy?"Guardando…":"Guardar precio"}</Button></form><form onSubmit={saveServer3Price} className="border-primary/30 bg-card mb-5 flex flex-wrap items-end gap-4 rounded-xl border p-5"><div className="w-full"><h2 className="font-semibold">Precio Server 3</h2><p className="text-muted-foreground mt-1 text-xs">Mismo precio para usuarios con licencia y usuarios por créditos. Solo se ofrece después de que Server 1 y Server 2 fallen.</p></div>{server3PriceAvailable ? <><label className="grid gap-1.5 text-sm"><span className="font-medium">Créditos por operación</span><Input type="number" min="0.01" max="10000" step="0.01" placeholder="Por definir" value={server3Price} onChange={e=>setServer3Price(e.target.value)} disabled={server3Busy}/></label><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={server3Enabled} onChange={e=>setServer3Enabled(e.target.checked)} disabled={server3Busy}/>Activado</label><Button disabled={server3Busy}>{server3Busy?<LoaderCircle className="animate-spin"/>:<Check/>}{server3Busy?"Guardando…":"Guardar Server 3"}</Button></> : <p className="text-muted-foreground text-sm">La configuración de Server 3 estará disponible cuando se aplique la migración en la VPS.</p>}</form><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg font-semibold">Xiaomi Auth operations</h2><p className="text-muted-foreground mt-1 text-sm">FRP + Erase userdata, incluidos éxitos, fallos y reembolsos.</p></div><span className="bg-primary/10 text-primary rounded-full px-3 py-1 text-xs font-medium">{totalXiaomiOperations} operaciones</span></div><div className="border-border/60 overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Resultado</th><th className="p-3">Usuario</th><th className="p-3">Modelo / versión</th><th className="p-3">Créditos</th><th className="p-3">Referencia</th><th className="p-3">Fecha</th></tr></thead><tbody>{xiaomiOperations.map(o=><tr key={o.id} className="border-border/50 border-t"><td className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${o.status==="success"?"bg-emerald-500/15 text-emerald-600":o.status==="failed"?"bg-destructive/10 text-destructive":"bg-amber-500/15 text-amber-700"}`}>{o.status==="success"?"✓ DONE":o.status==="failed"?"✕ FAILED":"PROCESSING"}</span><span className="text-muted-foreground mt-1 block text-xs">{o.error_message||o.vendor_status||"FRP + Erase userdata"}</span></td><td className="p-3 text-xs"><b>{o.username||"—"}</b><span className="text-muted-foreground block">{o.email||""}</span></td><td className="p-3"><b>{o.codename||"—"}</b><span className="text-muted-foreground block text-xs">{o.version||"—"}</span></td><td className="p-3 text-xs"><b>{o.status==="success"?`Charged: ${o.cost}`:o.status==="failed"?`Refunded: ${o.cost}`:`Reserved: ${o.cost}`}</b><span className="text-muted-foreground block">Available after: {o.credits_after ?? "—"}</span></td><td className="p-3 font-mono text-xs">{o.request_id}</td><td className="p-3 text-xs">{date(o.completed_at||o.created_at)}</td></tr>)}{xiaomiOperations.length===0&&<tr><td className="text-muted-foreground p-6 text-center" colSpan={6}>Aún no hay operaciones Xiaomi Auth.</td></tr>}</tbody></table></div>{totalXiaomiOperations>0&&<div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">Mostrando {xiaomiPage*50+1}–{Math.min((xiaomiPage+1)*50,totalXiaomiOperations)} de {totalXiaomiOperations} · Página {xiaomiPage+1} de {Math.max(1,Math.ceil(totalXiaomiOperations/50))}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={xiaomiPage===0} onClick={()=>loadXiaomiOperations(xiaomiPage-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={(xiaomiPage+1)*50>=totalXiaomiOperations} onClick={()=>loadXiaomiOperations(xiaomiPage+1)}>Siguiente</Button></div></div>}</section>}
      {tab==="apks" && <section><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-muted-foreground text-sm">Carga .apk, .apks o .xapk directamente en R2. Al reemplazarlo o eliminarlo, el archivo anterior también se borra.</p><Button onClick={()=>editApk()}><Upload/>Subir paquete</Button></div>{apkDraft&&<form onSubmit={saveApk} className="border-primary/30 bg-card mb-6 grid gap-4 rounded-xl border p-5 shadow-lg shadow-primary/5 md:grid-cols-2"><div className="md:col-span-2 flex items-center justify-between"><div><h2 className="font-display font-semibold">{apkDraft.id?"Editar APK":"Nuevo APK"}</h2><p className="text-muted-foreground mt-1 text-xs">{apkDraft.id?"Selecciona un archivo nuevo sólo si deseas reemplazarlo.":"El archivo se carga a R2 y luego se registra en el catálogo."}</p></div><Button type="button" variant="ghost" size="icon" onClick={()=>setApkDraft(null)} aria-label="Cerrar"><X/></Button></div>{apkDraft.iconPreview&&<div className="md:col-span-2 flex items-center gap-3"><img src={apkDraft.iconPreview} alt="Icono de la aplicación" className="size-12 rounded-xl object-contain"/><span className="text-muted-foreground text-xs">Icono extraído del paquete</span></div>}<label className="grid gap-1.5 text-sm">Nombre<Input required value={apkDraft.name} onChange={e=>setApkDraft({...apkDraft,name:e.target.value})} placeholder="Magisk"/></label><label className="grid gap-1.5 text-sm">Versión<Input required value={apkDraft.version} onChange={e=>setApkDraft({...apkDraft,version:e.target.value})} placeholder="29.0"/></label><label className="grid gap-1.5 text-sm md:col-span-2">Archivo (.apk, .apks o .xapk)<Input type="file" accept=".apk,.apks,.xapk,application/vnd.android.package-archive" required={!apkDraft.apkFile} onChange={e=>void selectApkFile(e.target.files?.[0]||null)}/>{apkDraft.apkFile&&<span className="text-muted-foreground truncate font-mono text-xs">Actual: {apkDraft.apkFile}</span>}</label><label className="grid gap-1.5 text-sm">Package name<Input value={apkDraft.packageName} onChange={e=>setApkDraft({...apkDraft,packageName:e.target.value})} placeholder="com.example.app"/></label><label className="grid gap-1.5 text-sm">Categoría<select className="border-input bg-background h-10 rounded-md border px-3 text-sm" value={apkDraft.category} onChange={e=>setApkDraft({...apkDraft,category:e.target.value})}><option value="general">General</option><option value="root">Root</option><option value="banking">Banking</option><option value="tools">Tools</option><option value="system">System</option></select></label><label className="grid gap-1.5 text-sm md:col-span-2">Descripción<Input value={apkDraft.description} onChange={e=>setApkDraft({...apkDraft,description:e.target.value})} placeholder="Descripción opcional"/></label><label className="text-muted-foreground flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={apkDraft.isActive} onChange={e=>setApkDraft({...apkDraft,isActive:e.target.checked})}/>Visible para los usuarios</label><div className="flex gap-2 md:col-span-2"><Button disabled={apkBusy||apkParsing}>{apkBusy||apkParsing?<LoaderCircle className="animate-spin"/>:<Upload/>}{apkParsing?"Leyendo APK…":apkBusy?"Cargando a R2…":"Guardar APK"}</Button><Button type="button" variant="outline" disabled={apkBusy} onClick={()=>setApkDraft(null)}>Cancelar</Button></div></form>}<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{apks.map(a=><article key={a.id} className="border-border/60 bg-card rounded-xl border p-4"><div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-3">{apkIconUrls[a.icon_file]&&<img src={apkIconUrls[a.icon_file]} alt="" className="size-10 shrink-0 rounded-lg object-contain"/>}<div className="min-w-0"><p className="font-semibold">{a.name}</p><p className="text-muted-foreground mt-1 text-xs">{a.version} · {a.category}</p></div></div><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs">{a.is_active?"Activo":"Inactivo"}</span></div><p className="text-muted-foreground mt-3 truncate font-mono text-xs" title={a.apk_file}>{a.apk_file}</p><p className="text-muted-foreground mt-1 text-xs">{a.size_mb ? `${Number(a.size_mb).toFixed(2)} MB` : "Tamaño no registrado"}</p><div className="mt-4 flex gap-2"><Button size="sm" variant="outline" onClick={()=>editApk(a)}><Pencil/>Editar</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={()=>deleteApk(a)}><Trash2/>Eliminar</Button></div></article>)}{apks.length===0&&<p className="text-muted-foreground col-span-full rounded-xl border border-dashed p-8 text-center text-sm">Aún no hay APKs en el catálogo.</p>}</div></section>}
      {tab==="roms" && <RomCatalog />}
      {tab==="samsung-root" && <SamsungRootCatalog />}
      {tab==="arpknxguard" && <ArpKnxGuardAdmin />}
      {tab==="version" && version&&<div className="space-y-5"><CorePackageAdmin releases={coreReleases} onPublished={release => setCoreReleases(current => [release, ...current.filter(item => item.version !== release.version)])}/><form onSubmit={saveVersion} className="border-border/60 bg-card max-w-2xl space-y-5 rounded-xl border p-5"><div><h2 className="font-display text-lg font-semibold">Publicar actualización</h2><p className="text-muted-foreground mt-1 text-sm">Paso 2 · Publica el instalador después del paquete principal. ArepaTool generará una descarga segura y permanente.</p></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm">Última versión<Input required name="latestVersion" defaultValue={version.latest_version} placeholder="3.1.0"/></label><label className="block text-sm">Mínima obligatoria<Input name="minVersion" defaultValue={version.min_version||""} placeholder="Opcional"/><span className="text-muted-foreground mt-1 block text-xs">Las versiones inferiores no podrán ignorarla.</span></label></div><label className="border-primary/30 bg-primary/5 hover:border-primary/60 block cursor-pointer rounded-xl border border-dashed p-5 transition"><span className="flex items-center gap-2 text-sm font-semibold"><HardDriveUpload className="text-primary size-5"/>Instalador de Windows</span><span className="text-muted-foreground mt-1 block text-xs">Selecciona el .exe o .msi compilado con la versión indicada.</span><Input className="mt-3 cursor-pointer" type="file" accept=".exe,.msi,application/vnd.microsoft.portable-executable,application/x-msi" disabled={updateBusy} onChange={e=>{setUpdateFile(e.target.files?.[0]||null);setUpdateProgress(0)}}/>{updateFile&&<span className="mt-2 block text-sm font-medium">{updateFile.name} · {formatFileSize(updateFile.size)}</span>}{!updateFile&&version.installer_file_name&&<span className="text-muted-foreground mt-2 block text-xs">Publicado actualmente: {version.installer_file_name} · {formatFileSize(version.installer_size_bytes)}</span>}</label>{updateBusy&&<div className="space-y-2"><div className="bg-muted h-2 overflow-hidden rounded-full"><div className="bg-primary h-full transition-[width]" style={{width:`${updateProgress}%`}}/></div><p className="text-muted-foreground text-xs">{updateProgress>0?`Cargando ${updateProgress}%`:"Preparando archivo…"}</p></div>}<details className="border-border/60 rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Usar URL externa en su lugar</summary><div className="mt-3 grid gap-3"><label className="block text-sm">URL HTTPS<Input type="url" name="downloadUrl" defaultValue={version.download_url||""} placeholder="https://.../ArepaTool_Setup.exe"/></label><label className="block text-sm">SHA-256<Input name="sha256" minLength={64} maxLength={64} defaultValue={version.sha256||""} className="font-mono"/><span className="text-muted-foreground mt-1 block text-xs">Al cargar un archivo, el panel lo calcula automáticamente.</span></label></div></details><label className="block text-sm">Mensaje de la versión<Input name="message" defaultValue={version.message||""} placeholder="Mejoras y correcciones incluidas"/></label><Button disabled={updateBusy}>{updateBusy?<LoaderCircle className="animate-spin"/>:<Upload/>}{updateBusy?"Publicando…":"Publicar actualización"}</Button></form></div>}
      {tab==="resellers" && <section><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-muted-foreground text-sm">Crea resellers y administra sus credenciales, saldo y precios de Dhru.</p><Button onClick={createReseller} disabled={resellerBusy}><KeyRound/>Nuevo reseller</Button></div>{resellerDraft&&<form onSubmit={saveReseller} className="border-primary/30 bg-card mb-6 grid gap-4 rounded-xl border p-5 shadow-lg shadow-primary/5 md:grid-cols-2"><div className="md:col-span-2 flex items-start justify-between gap-4"><div><h2 className="font-display font-semibold">{resellerDraft.id?"Configurar revendedor":"Crear reseller"}</h2><p className="text-muted-foreground mt-1 text-xs">{resellerDraft.id?"Edita precios y datos de conexión para Dhru.":"Completa los datos y precios. El servidor generará una API key al crear la cuenta."}</p></div><Button type="button" variant="ghost" size="icon" onClick={()=>setResellerDraft(null)} aria-label="Cerrar"><X/></Button></div><label className="grid gap-1.5 text-sm">Nombre<Input required value={resellerDraft.name} onChange={e=>setResellerDraft({...resellerDraft,name:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Usuario<Input required value={resellerDraft.username} onChange={e=>setResellerDraft({...resellerDraft,username:e.target.value.toLowerCase()})}/></label><label className="grid gap-1.5 text-sm">Precio 3 meses (USD)<Input required type="number" min="0" step="0.01" value={resellerDraft.price3m} onChange={e=>setResellerDraft({...resellerDraft,price3m:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Precio 6 meses (USD)<Input required type="number" min="0" step="0.01" value={resellerDraft.price6m} onChange={e=>setResellerDraft({...resellerDraft,price6m:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Precio 12 meses (USD)<Input required type="number" min="0" step="0.01" value={resellerDraft.price12m} onChange={e=>setResellerDraft({...resellerDraft,price12m:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Precio por crédito (USD)<Input required type="number" min="0.01" step="0.01" value={resellerDraft.creditPrice} onChange={e=>setResellerDraft({...resellerDraft,creditPrice:e.target.value})}/><span className="text-muted-foreground text-xs">El precio que pagará el reseller por cada crédito de ArepaTool.</span></label><label className="grid gap-1.5 text-sm">Precio renta 6 horas (USD)<Input type="number" min="0.01" step="0.01" value={resellerDraft.rentalPrice} onChange={e=>setResellerDraft({...resellerDraft,rentalPrice:e.target.value})} placeholder="Ej. 1.00"/><span className="text-muted-foreground text-xs">El contador empieza con el primer login de la herramienta.</span></label><label className="grid gap-1.5 text-sm">ArpKnxGuard por código (USD)<Input required type="number" min="0.01" step="0.01" value={resellerDraft.arpknxguardPrice} onChange={e=>setResellerDraft({...resellerDraft,arpknxguardPrice:e.target.value})}/></label><label className="grid gap-1.5 text-sm">ArpKnxGuard Premium por código (USD)<Input required type="number" min="0.01" step="0.01" value={resellerDraft.arpknxguardPremiumPrice} onChange={e=>setResellerDraft({...resellerDraft,arpknxguardPremiumPrice:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Estado<select className="border-input bg-background h-10 rounded-md border px-3 text-sm" value={resellerDraft.status} onChange={e=>setResellerDraft({...resellerDraft,status:e.target.value})}><option value="active">Activo</option><option value="suspended">Suspendido</option></select></label><label className="grid gap-1.5 text-sm md:col-span-2">Correo<Input type="email" value={resellerDraft.email} onChange={e=>setResellerDraft({...resellerDraft,email:e.target.value})}/></label><label className="grid gap-1.5 text-sm md:col-span-2">Chat ID Telegram (opcional)<Input value={resellerDraft.telegramChatId} onChange={e=>setResellerDraft({...resellerDraft,telegramChatId:e.target.value})}/></label><div className="flex gap-2 md:col-span-2"><Button disabled={resellerBusy}>{resellerBusy?<LoaderCircle className="animate-spin"/>:<Check/>}{resellerBusy?"Guardando…":resellerDraft.id?"Guardar cambios":"Crear reseller"}</Button><Button type="button" variant="outline" disabled={resellerBusy} onClick={()=>setResellerDraft(null)}>Cancelar</Button></div></form>}<div className="grid gap-4 xl:grid-cols-2">{resellers.map(r=>{
        const keyVisible = visibleKeyId === r.id;
        const keyText = String(r.api_key || "");
        const maskedKey = keyText ? `${keyText.slice(0, 7)}${"•".repeat(Math.max(16, keyText.length - 14))}${keyText.slice(-7)}` : "Sin clave asignada";
        const isCopied = (label:string) => copied === `${r.id}:${label}`;
        return <article key={r.id} className="border-border/60 bg-card overflow-hidden rounded-xl border">
          <div className="flex justify-between gap-3 p-5"><div><p className="font-semibold">{r.name}</p><p className="text-muted-foreground text-xs">{r.username} · {r.status}</p></div><p className="font-mono text-lg">{money(r.balance)}</p></div>
          <div className="border-border/55 bg-muted/25 border-y px-5 py-3 text-xs text-muted-foreground">3m {money(r.service_price_3m)} · 6m {money(r.service_price_6m)} · 12m {money(r.service_price)} · crédito {money(r.credit_price)} · renta 6h {r.rental_price ? money(r.rental_price) : "sin configurar"} · ArpKnxGuard {money(r.arpknxguard_price)} · Premium {money(r.arpknxguard_premium_price)}</div>
          <div className="p-5"><div className="mb-3 flex items-center justify-between"><div><p className="text-primary text-[10px] font-bold tracking-[.14em] uppercase">Conexión Dhru</p><p className="text-muted-foreground mt-1 text-xs">Copia estos valores en el panel del revendedor.</p></div><ExternalLink className="text-primary/70 size-4"/></div>
            <div className="border-border/60 bg-background/70 divide-border/50 overflow-hidden rounded-lg border divide-y font-mono text-xs">
              <div className="flex items-center gap-2 px-3 py-2.5"><span className="text-muted-foreground w-15 shrink-0 font-sans text-[10px] font-bold tracking-wide uppercase">URL</span><span className="min-w-0 flex-1 truncate">{DHRU_API_URL}</span><Button aria-label="Copiar URL Dhru" size="icon-xs" variant="ghost" onClick={()=>copyDhruValue(r.id,DHRU_API_URL,"url")}>{isCopied("url")?<Check/>:<Copy/>}</Button></div>
              <div className="flex items-center gap-2 px-3 py-2.5"><span className="text-muted-foreground w-15 shrink-0 font-sans text-[10px] font-bold tracking-wide uppercase">Usuario</span><span className="min-w-0 flex-1 truncate">{r.username}</span><Button aria-label="Copiar usuario Dhru" size="icon-xs" variant="ghost" onClick={()=>copyDhruValue(r.id,r.username,"user")}>{isCopied("user")?<Check/>:<Copy/>}</Button></div>
              <div className="flex items-center gap-2 px-3 py-2.5"><span className="text-muted-foreground w-15 shrink-0 font-sans text-[10px] font-bold tracking-wide uppercase">API key</span><span className="min-w-0 flex-1 truncate">{keyVisible ? keyText : maskedKey}</span><Button aria-label={keyVisible?"Ocultar API key":"Mostrar API key"} size="icon-xs" variant="ghost" onClick={()=>setVisibleKeyId(keyVisible?null:r.id)}>{keyVisible?<EyeOff/>:<Eye/>}</Button><Button aria-label="Copiar API key Dhru" size="icon-xs" variant="ghost" onClick={()=>copyDhruValue(r.id,keyText,"key")} disabled={!keyText}>{isCopied("key")?<Check/>:<Copy/>}</Button></div>
            </div>
            <p className="text-muted-foreground mt-3 text-[11px]">La API key autoriza cobros y activaciones. Compártela solo con este revendedor.</p>
            <div className="mt-4 flex gap-2"><Button size="sm" onClick={()=>credit(r.id)}>Recargar saldo</Button><Button size="sm" variant="outline" onClick={()=>editReseller(r)}><Pencil/>Configurar precios</Button></div>
          </div>
        </article>;
      })}</div></section>}
      {tab==="partners" && <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-muted-foreground max-w-3xl text-sm">Integraciones servidor-a-servidor. Cada partner solo puede usar sus operaciones habilitadas; suspenderlo corta las peticiones nuevas de inmediato.</p><Button onClick={()=>{setPartnerCredentials(null);editPartner();}}><KeyRound/>Nuevo partner</Button></div>
        {partnerCredentials&&<div className="border-primary/30 bg-primary/8 mb-6 rounded-xl border p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="font-display font-semibold">Credenciales nuevas</h2><p className="text-muted-foreground mt-1 text-xs">Guarda el secreto en las variables de entorno de Render. No se volverá a mostrar.</p></div><Button size="icon" variant="ghost" onClick={()=>setPartnerCredentials(null)} aria-label="Cerrar"><X/></Button></div><div className="mt-4 grid gap-3 font-mono text-xs"><div className="border-border/60 bg-background/70 rounded-lg border p-3 break-all"><b className="font-sans">X-Arepa-Partner: </b>{partnerCredentials.keyId}</div><div className="border-border/60 bg-background/70 rounded-lg border p-3 break-all"><b className="font-sans">AREPA_PARTNER_SECRET: </b>{partnerCredentials.secret}</div></div><p className="text-muted-foreground mt-3 text-xs">Endpoint: <span className="font-mono">https://api2.arepatool.com/api/partner/v1/mtk/patch</span></p></div>}
        {partnerDraft&&<form onSubmit={savePartner} className="border-primary/30 bg-card mb-6 grid gap-4 rounded-xl border p-5 shadow-lg shadow-primary/5 md:grid-cols-2"><div className="md:col-span-2 flex items-start justify-between gap-4"><div><h2 className="font-display font-semibold">{partnerDraft.id?"Configurar partner":"Crear partner"}</h2><p className="text-muted-foreground mt-1 text-xs">Sin saldo ni acceso a usuarios de ArepaTool. Los límites incluyen intentos fallidos y exitosos.</p></div><Button type="button" variant="ghost" size="icon" onClick={()=>setPartnerDraft(null)} aria-label="Cerrar"><X/></Button></div><label className="grid gap-1.5 text-sm md:col-span-2">Nombre<Input required value={partnerDraft.name} onChange={e=>setPartnerDraft({...partnerDraft,name:e.target.value})} placeholder="Nombre del servicio o partner"/></label><label className="grid gap-1.5 text-sm">Límite por minuto<Input required type="number" min="1" max="120" value={partnerDraft.requestsPerMinute} onChange={e=>setPartnerDraft({...partnerDraft,requestsPerMinute:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Límite por día<Input required type="number" min="1" max="10000" value={partnerDraft.requestsPerDay} onChange={e=>setPartnerDraft({...partnerDraft,requestsPerDay:e.target.value})}/></label><label className="grid gap-1.5 text-sm">Estado<select className="border-input bg-background h-10 rounded-md border px-3 text-sm" value={partnerDraft.status} onChange={e=>setPartnerDraft({...partnerDraft,status:e.target.value})}><option value="active">Activo</option><option value="suspended">Suspendido</option></select></label><fieldset className="grid gap-2 text-sm"><legend className="mb-1">Operaciones permitidas</legend><label className="flex gap-2"><input type="checkbox" checked={partnerDraft.frp} onChange={e=>setPartnerDraft({...partnerDraft,frp:e.target.checked})}/>FRP</label><label className="flex gap-2"><input type="checkbox" checked={partnerDraft.unlock} onChange={e=>setPartnerDraft({...partnerDraft,unlock:e.target.checked})}/>Unlock bootloader</label></fieldset><label className="grid gap-1.5 text-sm md:col-span-2">Notas privadas<Input value={partnerDraft.notes} onChange={e=>setPartnerDraft({...partnerDraft,notes:e.target.value})} placeholder="Contrato, contacto o condición de uso"/></label><div className="flex gap-2 md:col-span-2"><Button disabled={partnerBusy}>{partnerBusy?<LoaderCircle className="animate-spin"/>:<Check/>}{partnerBusy?"Guardando…":"Guardar partner"}</Button><Button type="button" variant="outline" disabled={partnerBusy} onClick={()=>setPartnerDraft(null)}>Cancelar</Button></div></form>}
        <div className="grid gap-4 xl:grid-cols-2">{partners.map(p=><article key={p.id} className="border-border/60 bg-card rounded-xl border p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{p.name}</h3><p className="text-muted-foreground mt-1 font-mono text-xs">{p.key_id}</p></div><span className={`rounded-full px-2 py-1 text-xs ${p.status==="active"?"bg-emerald-500/15 text-emerald-600":"bg-destructive/10 text-destructive"}`}>{p.status==="active"?"Activo":"Suspendido"}</span></div><div className="text-muted-foreground mt-4 grid grid-cols-2 gap-3 text-xs"><span>Última hora: <b className="text-foreground">{p.operations_1h}</b></span><span>Últimas 24 h: <b className="text-foreground">{p.operations_24h}</b></span><span>{p.requests_per_minute}/min</span><span>{p.requests_per_day}/día</span><span className="col-span-2">Última: {date(p.last_operation_at)}</span></div><p className="text-muted-foreground mt-3 text-xs">{(p.allowed_operations||[]).join(" · ") || "Sin operaciones"}</p><div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>editPartner(p)}><Pencil/>Configurar</Button><Button size="sm" variant="outline" onClick={()=>rotatePartner(p.id,p.name)}><RefreshCw/>Rotar clave</Button><Button size="sm" variant={p.status==="active"?"destructive":"default"} onClick={()=>{if(confirm(`¿${p.status==="active"?"Suspender":"Activar"} ${p.name}?`)){call("partners/save",{id:p.id,name:p.name,status:p.status==="active"?"suspended":"active",allowedOperations:p.allowed_operations,requestsPerMinute:p.requests_per_minute,requestsPerDay:p.requests_per_day,notes:p.notes||""}).then(()=>loadTab("partners"));}}}>{p.status==="active"?"Cortar acceso":"Activar"}</Button></div></article>)}{partners.length===0&&<p className="text-muted-foreground col-span-full rounded-xl border border-dashed p-8 text-center text-sm">Aún no hay partners creados.</p>}</div>
        <div className="border-border/60 bg-card mt-6 overflow-x-auto rounded-xl border"><div className="border-border/60 border-b p-4"><h3 className="font-display font-semibold">Últimas operaciones partner</h3><p className="text-muted-foreground mt-1 text-xs">No se almacenan seriales en claro.</p></div><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs"><tr><th className="p-3">Partner</th><th className="p-3">Operación</th><th className="p-3">Equipo</th><th className="p-3">Resultado</th><th className="p-3">Fecha</th></tr></thead><tbody>{partnerLogs.map(log=><tr key={log.id} className="border-border/50 border-t"><td className="p-3">{log.partner_name}</td><td className="p-3">{log.operation}</td><td className="p-3">{log.sku||"—"}<span className="text-muted-foreground block text-xs">Android {log.android_version||"—"}</span></td><td className="p-3">{log.success===true?"Correcta":log.success===false?`Error ${log.status_code||""}`:"En proceso"}</td><td className="p-3 text-xs">{date(log.created_at)}</td></tr>)}{partnerLogs.length===0&&<tr><td className="text-muted-foreground p-6 text-center" colSpan={5}>Aún no hay operaciones.</td></tr>}</tbody></table></div>
      </section>}
      {tab==="announcements" && <DesktopAnnouncementAdmin/>}
      <div hidden={tab!=="reseller-portal"}>{portalVisited && <ResellerPortalAdmin reloadKey={portalReloadKey} onSessionExpired={onPortalSessionExpired}/>}</div>
      <ResellerTopUp reseller={topUpReseller} onClose={()=>setTopUpReseller(null)} onComplete={()=>loadTab("resellers")} onSessionExpired={onPortalSessionExpired}/>
      {tab==="security" && <TotpSecurity/>}
    </main></div>;
}
