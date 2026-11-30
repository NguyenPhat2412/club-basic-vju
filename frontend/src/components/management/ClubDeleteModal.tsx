"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { apiModel, Club } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { FormField, Input } from "@/components/ui/input";

export function ClubDeleteModal({
  club,
  onClose,
  onDeleted,
  onError,
}: {
  club: Club | null;
  onClose: () => void;
  onDeleted: (club: Club) => void;
  onError: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [confirmCode, setConfirmCode] = useState("");

  const deleteMut = useMutation({
    mutationFn: () => apiModel.deleteClub(club!.id),
    onSuccess: () => {
      if (!club) return;
      queryClient.invalidateQueries({ queryKey: qk.clubs() });
      queryClient.invalidateQueries({ queryKey: qk.publicClubs() });
      queryClient.invalidateQueries({ queryKey: qk.home("public-clubs") });
      queryClient.invalidateQueries({ queryKey: qk.dashboard("public-clubs") });
      setConfirmCode("");
      onDeleted(club);
      onClose();
    },
    onError: (err) => onError(describeError(err)),
  });

  const codeMatches = Boolean(club && confirmCode.trim().toUpperCase() === club.code.trim().toUpperCase());

  return (
    <ModalShell
      open={!!club}
      onClose={() => { setConfirmCode(""); onClose(); }}
      title="Xoá vĩnh viễn câu lạc bộ"
      icon={<Trash2 />}
      size="sm"
      onSubmit={() => deleteMut.mutate()}
      submitLabel="Xoá vĩnh viễn CLB"
      submitDanger
      submitLoading={deleteMut.isPending}
      submitDisabled={!codeMatches}
    >
      {club && (
        <div className="space-y-3 text-sm text-foreground">
          <p>
            Bạn đang yêu cầu xoá vĩnh viễn câu lạc bộ{" "}
            <strong>{club.name}</strong> (<code className="font-mono font-bold text-primary">{club.code}</code>).
          </p>
          <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800">
            Hành động này không thể hoàn tác. Toàn bộ thành viên, ban chuyên môn, đơn ứng tuyển, sự kiện, chứng nhận, công việc, tài liệu và kênh chat thuộc câu lạc bộ này sẽ bị xoá vĩnh viễn.
          </p>
          <FormField
            label={`Nhập mã CLB "${club.code}" để xác nhận`}
            required
            error={deleteMut.error ? describeError(deleteMut.error) : undefined}
          >
            <Input
              maxLength={32}
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              placeholder={club.code}
              className="font-mono uppercase"
            />
          </FormField>
        </div>
      )}
    </ModalShell>
  );
}
