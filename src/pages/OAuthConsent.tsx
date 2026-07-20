import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Box } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Local typed wrapper for the beta supabase.auth.oauth namespace.
type AuthDetails = {
  client?: { name?: string; client_name?: string; client_uri?: string };
  scope?: string;
  redirect_uri?: string;
  redirect_url?: string;
  redirect_to?: string;
};
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<{ data: AuthDetails | null; error: { message: string } | null }>;
  approveAuthorization: (id: string) => Promise<{ data: AuthDetails | null; error: { message: string } | null }>;
  denyAuthorization: (id: string) => Promise<{ data: AuthDetails | null; error: { message: string } | null }>;
};
const oauth = (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

const OAuthConsent = () => {
  const params = new URLSearchParams(window.location.search);
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<AuthDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) {
        setError("Отсутствует authorization_id");
        return;
      }
      const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) {
        setError(error.message);
        return;
      }
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(data);
    })();
    return () => {
      active = false;
    };
  }, [authorizationId]);

  const decide = async (approve: boolean) => {
    setBusy(true);
    setError(null);
    const { data, error } = approve
      ? await oauth.approveAuthorization(authorizationId)
      : await oauth.denyAuthorization(authorizationId);
    if (error) {
      setBusy(false);
      setError(error.message);
      return;
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      setError("Сервер авторизации не вернул redirect.");
      return;
    }
    window.location.href = target;
  };

  const clientName = details?.client?.name ?? details?.client?.client_name ?? "приложение";
  const scopeList = (details?.scope ?? "").split(/\s+/).filter(Boolean);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <Box size={32} className="text-primary" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Подключить {clientName} к Cube</h1>
          <p className="text-sm text-muted-foreground">
            {clientName} сможет вызывать инструменты Cube от вашего имени.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
        )}

        {!details && !error && (
          <div className="text-center text-sm text-muted-foreground">Загрузка…</div>
        )}

        {details && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-muted/40 border border-border text-sm space-y-2">
              <div>
                <span className="text-muted-foreground">Клиент: </span>
                <span className="font-medium">{clientName}</span>
              </div>
              {details.redirect_uri && (
                <div className="break-all">
                  <span className="text-muted-foreground">Redirect: </span>
                  <span className="font-mono text-xs">{details.redirect_uri}</span>
                </div>
              )}
              {scopeList.length > 0 && (
                <div>
                  <span className="text-muted-foreground">Права: </span>
                  <span>{scopeList.join(", ")}</span>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Разрешение не обходит RLS и политики доступа Cube — клиент видит только ваши данные.
            </p>

            <div className="flex gap-3">
              <button
                disabled={busy}
                onClick={() => decide(false)}
                className="flex-1 h-11 rounded-xl border border-border text-foreground text-sm font-medium disabled:opacity-50"
              >
                Отклонить
              </button>
              <button
                disabled={busy}
                onClick={() => decide(true)}
                className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                Разрешить
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default OAuthConsent;
