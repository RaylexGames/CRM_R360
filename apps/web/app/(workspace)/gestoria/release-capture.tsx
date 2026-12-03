"use client";

import { useId, useRef, useState, type FormEvent } from "react";

export function ReleaseCapture({ disabled, onRelease }: {
  disabled: boolean;
  onRelease: (reason: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [failure, setFailure] = useState<string>();

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) {
      setFailure("Escribe el motivo de liberación.");
      return;
    }
    setFailure(undefined);
    try {
      await onRelease(reason);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "No se pudo liberar el expediente.");
    }
  }

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => {
        dialog.current?.showModal();
        cancelButton.current?.focus();
      }}
        className="rounded-lg border border-amber-700 px-4 py-2 font-semibold text-amber-950 hover:bg-amber-50 disabled:opacity-60">
        Liberar expediente
      </button>
      <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
        onCancel={(event) => { if (disabled) event.preventDefault(); }}
        onClose={() => {
          dialog.current?.querySelector("form")?.reset();
          setFailure(undefined);
        }}
        className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-lg rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
        <h3 id={`${id}-title`} className="text-lg font-semibold">¿Liberar este expediente?</h3>
        <p id={`${id}-description`} className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          Saldrá de Mis expedientes y volverá a la bandeja común. Otro gestor podrá tomarlo.
          Se conservarán los datos, archivos y avances guardados. Guarda cualquier cambio pendiente antes de liberarlo.
        </p>
        <form method="dialog" onSubmit={(event) => void confirm(event)} className="mt-4 space-y-3">
          <label className="block font-medium">Motivo de liberación
            <textarea name="reason" required maxLength={500} rows={3}
              className="mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2" />
          </label>
          {failure && <p role="alert" className="text-sm text-red-800">{failure}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" ref={cancelButton} disabled={disabled} onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-400 px-4 py-2 font-semibold disabled:opacity-60">Cancelar</button>
            <button type="submit" disabled={disabled}
              className="rounded-lg bg-amber-800 px-4 py-2 font-semibold text-white disabled:opacity-60">Confirmar liberación</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
