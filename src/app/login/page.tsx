import { redirect } from "next/navigation";
import { authEnabled, verifySessionToken, SESSION_COOKIE } from "@/lib/auth";
import { cookies } from "next/headers";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (!authEnabled()) redirect("/admin");

  const store = await cookies();
  if (verifySessionToken(store.get(SESSION_COOKIE)?.value)) redirect("/admin");

  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="brand-mark" style={{ width: 38, height: 38, fontSize: 18 }}>
          ◈
        </span>
        <h1>ISO Portal</h1>
        <p>
          Anmeldung für die Verwaltung: Quellen, Jobs und Server-Cache. Katalog und Downloads sind
          ohne Anmeldung frei zugänglich.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
