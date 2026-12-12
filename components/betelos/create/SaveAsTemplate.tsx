"use client";
import { useRouter } from "next/navigation";
import { saveAsTemplate } from "@/lib/db/templateActions";
import type { TemplateLevel } from "@/lib/domain/enums";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";

/** Save as template (F23, AC110): a Draft template of this item and everything under it, opened in Settings › OKRs › Templates. */
export function SaveAsTemplateButton({ level, id, size, label }: { level: TemplateLevel; id: string; size?: "sm"; /** Accessible name when several sit on one page (task rows). */ label?: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  return <Button variant="ghost" size={size} aria-label={label} data-save-template onClick={async () => {
    const r = await run(() => saveAsTemplate(slug, level, id));
    if (r.ok && "id" in r && typeof r.id === "string") router.push(`/${slug}/settings/okrs?tab=templates&edit=${r.id}`);
  }}>{t("tpl.saveAs")}</Button>;
}
