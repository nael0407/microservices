"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Activity, ShieldCheck, Ticket, Wrench } from "lucide-react";
import { checkHealth, getApiBaseUrl, setApiBaseUrlOverride } from "@/lib/api";

export function TopNav() {
  const pathname = usePathname();
  const [healthState, setHealthState] = useState<"checking" | "ok" | "error">("checking");
  const [bucketName, setBucketName] = useState<string>("");
  const [showUrlConfig, setShowUrlConfig] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState("");

  const runHealthCheck = useCallback(async () => {
    setHealthState("checking");
    try {
      const res = await checkHealth();
      setHealthState(res.status === "ok" ? "ok" : "error");
      setBucketName(res.bucket || "");
    } catch {
      setHealthState("error");
      setBucketName("");
    }
  }, []);

  useEffect(() => {
    setApiUrlInput(getApiBaseUrl());
    void runHealthCheck();
  }, [runHealthCheck]);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setApiBaseUrlOverride(apiUrlInput);
    setShowUrlConfig(false);
    void runHealthCheck();
  };

  return (
    <header className="border-b-[3px] border-[#111111] bg-[#FFE500]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border-2 border-[#111111] bg-[#111111] text-[#FFE500]">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-lg font-extrabold leading-tight tracking-tight text-[#111111]">
              SEMINAR CLOUD 2026
            </p>
            <p className="font-mono-code text-xs font-semibold text-[#111111]">
              SERVERLESS TICKETING · LAMBDA + S3
            </p>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className={`brutal-btn flex items-center gap-1.5 px-3.5 py-2 text-sm ${
              pathname === "/" ? "bg-[#111111] text-[#FFE500]" : "bg-white text-[#111111]"
            }`}
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            Peserta
          </Link>
          <Link
            href="/admin"
            className={`brutal-btn flex items-center gap-1.5 px-3.5 py-2 text-sm ${
              pathname === "/admin" ? "bg-[#111111] text-[#FFE500]" : "bg-white text-[#111111]"
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Panitia / Gatekeeper
          </Link>

          <button
            type="button"
            onClick={() => void runHealthCheck()}
            title={bucketName ? `Bucket S3: ${bucketName}` : "Klik untuk cek ulang /health"}
            className={`brutal-btn flex items-center gap-1.5 px-3 py-2 text-xs font-mono-code ${
              healthState === "ok"
                ? "bg-[#16A34A] text-white"
                : healthState === "error"
                ? "bg-[#FF4D00] text-white"
                : "bg-white text-[#111111]"
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {healthState === "ok" ? "S3 OK" : healthState === "error" ? "API OFFLINE" : "CEK..."}
          </button>

          <button
            type="button"
            onClick={() => setShowUrlConfig((prev) => !prev)}
            className="brutal-btn flex items-center gap-1 bg-white px-2.5 py-2 text-xs text-[#111111]"
            aria-expanded={showUrlConfig}
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            URL API
          </button>
        </nav>
      </div>

      {showUrlConfig && (
        <div className="border-t-2 border-[#111111] bg-white px-4 py-3 sm:px-6">
          <form
            onSubmit={handleSaveUrl}
            className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center"
          >
            <label htmlFor="api-url-override" className="text-xs font-bold uppercase tracking-wide">
              Lambda Function URL:
            </label>
            <input
              id="api-url-override"
              type="url"
              value={apiUrlInput}
              onChange={(e) => setApiUrlInput(e.target.value)}
              placeholder="https://<id>.lambda-url.us-east-1.on.aws"
              className="brutal-input font-mono-code flex-1 py-1.5 text-xs"
            />
            <button type="submit" className="brutal-btn bg-[#FFE500] px-4 py-1.5 text-xs">
              Simpan & Cek /health
            </button>
          </form>
        </div>
      )}
    </header>
  );
}

