import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ExternalLink, FileText, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useMasterAuth } from "@/context/MasterAuthContext";
import {
  documentQuery,
  markDocumentSeen,
  safeLink,
  unseenDocumentsQuery,
  type DocumentDraft,
} from "@/lib/documents";
import { fileToSmallImage } from "@/lib/image";
import { usePlayerCharacterId } from "@/lib/player-character";
import { cn } from "@/lib/utils";

/** O papel em si: foto (toque para ampliar), texto e link. */
function DocumentBody({ doc }: { doc: DocumentDraft }) {
  const [zoom, setZoom] = useState(false);
  const link = safeLink(doc.link);
  return (
    <div className="space-y-3">
      {doc.image_url && (
        <div className="max-h-[60dvh] overflow-auto rounded-md border border-border bg-background">
          <button
            type="button"
            className="block w-full"
            aria-label={zoom ? "Diminuir a imagem" : "Ampliar a imagem"}
            onClick={() => setZoom((z) => !z)}
          >
            <img
              src={doc.image_url}
              alt="Imagem do arquivo"
              className={cn(zoom ? "w-[220%] max-w-none" : "mx-auto max-h-[58dvh] object-contain")}
            />
          </button>
        </div>
      )}
      {doc.body && (
        <p className="whitespace-pre-wrap rounded-md border-l-4 border-primary/60 bg-background p-4 leading-relaxed">
          {doc.body}
        </p>
      )}
      {link && (
        <Button asChild variant="outline" className="h-11 w-full">
          <a href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> Abrir o arquivo em outra aba
          </a>
        </Button>
      )}
    </div>
  );
}

/** Abre o arquivo de um item em cima de qualquer tela. */
export function DocumentDialog({
  title,
  hint,
  documentId,
  draft,
  onClose,
}: {
  title: string;
  hint?: string;
  documentId?: string | null;
  /** Prévia do mestre: mostra o que está sendo escrito, sem salvar. */
  draft?: DocumentDraft;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useQuery({
    ...documentQuery(documentId ?? ""),
    enabled: !!documentId && !draft,
  });
  const doc = draft ?? data;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left">
            <FileText className="size-5 shrink-0 text-primary" /> {title}
          </DialogTitle>
          <DialogDescription className="text-left">{hint || "Arquivo do item"}</DialogDescription>
        </DialogHeader>
        {doc ? (
          <DocumentBody doc={doc} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {isLoading
              ? "Abrindo…"
              : error
                ? "Não foi possível abrir. Confira a internet e tente de novo."
                : "Este arquivo foi apagado."}
          </p>
        )}
        <DialogFooter>
          <Button className="h-11" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Item com arquivo abre sozinho para quem acabou de receber, venha de onde vier. */
export function DocumentOverlay() {
  const { isMaster, isLoading } = useMasterAuth();
  const characterId = usePlayerCharacterId();
  if (isLoading || isMaster || !characterId) return null;
  return <NewDocuments key={characterId} characterId={characterId} />;
}

function NewDocuments({ characterId }: { characterId: string }) {
  const qc = useQueryClient();
  const { data: items = [] } = useQuery(unseenDocumentsQuery(characterId));
  const [closed, setClosed] = useState<string[]>([]);
  const item = items.find((x) => !closed.includes(x.id));
  if (!item) return null;
  return (
    <DocumentDialog
      key={item.id}
      title={item.name}
      hint={`${item.notes ? `${item.notes.trim().replace(/([^.!?…])$/, "$1.")} ` : ""}Fica guardado na Mochila para ler de novo.`}
      documentId={item.document_id}
      onClose={() => {
        setClosed((list) => [...list, item.id]);
        void markDocumentSeen(item.id)
          .catch((error) => console.error("O arquivo pode abrir de novo.", error))
          .finally(() => void qc.invalidateQueries({ queryKey: ["sheet", characterId] }));
      }}
    />
  );
}

/** Parte do formulário do mestre: o que abre na tela de quem pega o item. */
export function DocumentFields({
  value,
  itemName,
  onChange,
}: {
  value: DocumentDraft;
  itemName: string;
  onChange: (next: DocumentDraft) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(false);
  const badLink = value.link.trim() !== "" && !safeLink(value.link);
  const filled = !!(value.body.trim() || value.image_url || safeLink(value.link));
  return (
    <fieldset className="space-y-3 rounded-md border border-border p-4">
      <legend className="label-caps px-1 text-primary">Arquivo que abre na tela (opcional)</legend>
      <p className="text-sm text-muted-foreground">
        Carta, foto, relatório… Abre sozinho para quem pega o item e fica na Mochila para ler de
        novo.
      </p>
      <label className="block space-y-1">
        <span className="label-caps text-muted-foreground">Texto</span>
        <Textarea
          rows={5}
          value={value.body}
          placeholder="Ex.: “Se você está lendo isto, eles já sabem do cais 7.”"
          onChange={(e) => onChange({ ...value, body: e.target.value })}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (!picked) return;
            try {
              onChange({ ...value, image_url: await fileToSmallImage(picked, 1400, 0.8) });
            } catch {
              toast.error("Não foi possível ler essa imagem.");
            }
          }}
        />
        <Button type="button" variant="outline" onClick={() => file.current?.click()}>
          <Camera /> {value.image_url ? "Trocar foto" : "Colocar foto"}
        </Button>
        {value.image_url && (
          <>
            <img src={value.image_url} alt="" className="h-9 rounded border border-border" />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Tirar a foto do arquivo"
              onClick={() => onChange({ ...value, image_url: "" })}
            >
              <X />
            </Button>
          </>
        )}
      </div>
      <label className="block space-y-1">
        <span className="label-caps text-muted-foreground">Link (PDF, vídeo, Google Drive)</span>
        <Input
          value={value.link}
          placeholder="https://…"
          onChange={(e) => onChange({ ...value, link: e.target.value })}
        />
        {badLink && (
          <span className="text-sm text-destructive">
            O link precisa começar com http:// ou https://
          </span>
        )}
      </label>
      {filled && (
        <Button type="button" variant="outline" onClick={() => setPreview(true)}>
          <FileText /> Ver como o jogador vê
        </Button>
      )}
      {preview && (
        <DocumentDialog
          title={itemName || "Item sem nome"}
          draft={value}
          onClose={() => setPreview(false)}
        />
      )}
    </fieldset>
  );
}
