"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bus, Layers, Map as MapIcon, Share2, Users } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { FormField, Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { EventFormValues } from "@/forms/event/event-form";

export function EventFestivalCampaignFields({
  clubId,
  editingId,
  form,
  setForm,
}: {
  clubId: string;
  editingId?: string;
  form: EventFormValues;
  setForm: React.Dispatch<React.SetStateAction<EventFormValues>>;
}) {
  const hasFestivalValues = Boolean(
    form.parentEventId ||
      form.boothCode ||
      form.venueMapUrl ||
      form.coHostClubIds.length > 0,
  );
  const [festivalMode, setFestivalMode] = useState(hasFestivalValues);
  const showFestival = festivalMode || hasFestivalValues;

  const publicEventsQuery = useQuery({
    queryKey: qk.eventsPortal("festival-parent-options"),
    queryFn: () => apiModel.publicEvents(0, 100),
    enabled: showFestival,
    staleTime: 60_000,
  });

  const publicClubsQuery = useQuery({
    queryKey: qk.publicClubs("festival-cohost-options"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    enabled: showFestival,
    staleTime: 60_000,
  });

  const parentOptions = useMemo(
    () =>
      (publicEventsQuery.data?.items ?? []).filter(
        (ev) => ev.id !== editingId && !ev.parentEventId && ev.status !== "CANCELLED",
      ),
    [publicEventsQuery.data?.items, editingId],
  );

  const coHostOptions = useMemo(
    () => (publicClubsQuery.data?.items ?? []).filter((c) => c.id !== clubId),
    [publicClubsQuery.data?.items, clubId],
  );

  const handleToggleFestival = (checked: boolean) => {
    setFestivalMode(checked);
    if (!checked) {
      setForm((prev) => ({
        ...prev,
        parentEventId: "",
        boothCode: "",
        venueMapUrl: "",
        coHostClubIds: [],
      }));
    }
  };

  const toggleCoHost = (targetClubId: string) => {
    setForm((prev) => ({
      ...prev,
      coHostClubIds: prev.coHostClubIds.includes(targetClubId)
        ? prev.coHostClubIds.filter((id) => id !== targetClubId)
        : [...prev.coHostClubIds, targetClubId],
    }));
  };

  return (
    <div className="space-y-4 border-t border-border/70 pt-4 text-xs">
      <div className="space-y-3">
        <p className="text-xs font-bold text-foreground">Truyền thông &amp; Đưa đón</p>

        <div className="grid items-start gap-3 sm:grid-cols-2">
          <FormField label="Link bài Facebook" optional>
            <div className="relative">
              <Share2
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={form.facebookPostUrl}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, facebookPostUrl: e.target.value }))}
                placeholder="https://www.facebook.com/vnu.vju/..."
                className="pl-8"
              />
            </div>
          </FormField>

          <FormField label="Link album ảnh Recap" optional>
            <Input
              value={form.recapAlbumUrl}
              maxLength={500}
              onChange={(e) => setForm((f) => ({ ...f, recapAlbumUrl: e.target.value }))}
              placeholder="https://... (Album ảnh VJUP / Fanpage)"
            />
          </FormField>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={form.allowShuttleBus}
            onChange={(e) => setForm((f) => ({ ...f, allowShuttleBus: e.target.checked }))}
          />
          <Bus size={13} className="shrink-0 text-primary" />
          <span>Mở đăng ký xe bus Mỹ Đình ↔ Hòa Lạc</span>
        </label>
      </div>

      <div className="space-y-3 border-t border-border/70 pt-4">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-foreground">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={showFestival}
            onChange={(e) => handleToggleFestival(e.target.checked)}
          />
          <Layers size={14} className="shrink-0 text-primary" />
          <span>Thuộc Lễ hội đa CLB / Đồng tổ chức</span>
        </label>

        {showFestival && (
          <div className="space-y-3 rounded-lg border border-border bg-slate-50/60 p-3.5">
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <FormField label="Sự kiện mẹ" optional>
                <Select
                  value={form.parentEventId}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      parentEventId: e.target.value,
                      boothCode: e.target.value ? f.boothCode : "",
                    }))
                  }
                >
                  <option value="">Sự kiện độc lập / Sự kiện mẹ</option>
                  {parentOptions.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.clubCode ? `[${ev.clubCode}] ` : ""}
                      {ev.title}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="Mã gian hàng (Booth)" optional>
                <Input
                  value={form.boothCode}
                  maxLength={32}
                  disabled={!form.parentEventId}
                  onChange={(e) => setForm((f) => ({ ...f, boothCode: e.target.value }))}
                  placeholder={form.parentEventId ? "VD: B02, Khu Văn hóa A1…" : "Chọn sự kiện mẹ trước"}
                />
              </FormField>
            </div>

            <FormField label="Ảnh sơ đồ gian hàng" optional>
              <div className="relative">
                <MapIcon
                  size={13}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={form.venueMapUrl}
                  maxLength={500}
                  onChange={(e) => setForm((f) => ({ ...f, venueMapUrl: e.target.value }))}
                  placeholder="https://... (ảnh sơ đồ phân khu gian hàng)"
                  className="pl-8"
                />
              </div>
            </FormField>

            {coHostOptions.length > 0 && (
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Users size={13} className="text-primary" /> CLB đồng tổ chức ({form.coHostClubIds.length})
                </p>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto py-0.5">
                  {coHostOptions.map((c) => {
                    const active = form.coHostClubIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCoHost(c.id)}
                        className={cn(
                          "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-slate-300/90 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900",
                        )}
                      >
                        {c.code ? `${c.code} · ${c.name}` : c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
