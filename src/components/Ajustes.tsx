"use client";

import { useEffect, useState } from "react";
import { campo } from "@/lib/format";
import type { Excluido, Item, Kind, Pessoa } from "@/lib/types";

async function pedir(path: string, opts?: RequestInit) {
  const res = await fetch(path, {
    ...opts,
    headers: { "content-type": "application/json", ...(opts?.headers || {}) },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 401) location.reload();
  return { res, data };
}

export function Ajustes({
  pessoas,
  itens,
  copias,
  diasCopia,
  onMudou,
  onSair,
}: {
  pessoas: Pessoa[];
  itens: Item[];
  copias: string[];
  diasCopia: number;
  onMudou: () => Promise<void>;
  onSair: () => void;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [excluidos, setExcluidos] = useState<Excluido[]>([]);
  const [edit, setEdit] = useState<Editor | null>(null);
  const [filtroItem, setFiltroItem] = useState("");
  const [frase, setFrase] = useState("");
  const [pessoa, setPessoa] = useState("");
  const [arquivo, setArquivo] = useState<Record<string, unknown> | null>(null);
  const ativos = pessoas.filter((p) => p.active);

  useEffect(() => {
    void pedir("/api/excluidos").then(({ data }) => {
      setExcluidos(Array.isArray(data.excluidos) ? (data.excluidos as Excluido[]) : []);
    });
  }, [pessoas, itens]);

  async function addPessoa() {
    setErro("");
    const { res, data } = await pedir("/api/pessoas", { method: "POST", body: JSON.stringify({ nome }) });
    if (!res.ok) {
      setErro(String(data.erro || "Não adicionou."));
      return;
    }
    setNome("");
    await onMudou();
  }

  async function ativoPessoa(p: Pessoa, active: boolean) {
    setErro("");
    const { res, data } = await pedir("/api/pessoas", { method: "PATCH", body: JSON.stringify({ id: p.id, active }) });
    if (!res.ok) setErro(String(data.erro || "Não alterou."));
    await onMudou();
  }

  async function salvarItem() {
    if (!edit) return;
    setErro("");
    const body = {
      pretty: edit.pretty,
      unit: edit.unit,
      kind: edit.kind,
      saiposId: edit.saiposId,
      principalName: edit.principalName,
      principalQty: edit.principalQty,
      principalUnit: edit.principalUnit,
      yieldQty: edit.yieldQty,
      active: edit.active,
      section: edit.section,
      foods: edit.kind === "pizza" || edit.kind === "pizza25" ? edit.foods : undefined,
    };
    const caminho = edit.id ? `/api/itens/${edit.id}` : "/api/itens";
    const { res, data } = await pedir(caminho, { method: edit.id ? "PATCH" : "POST", body: JSON.stringify(body) });
    if (!res.ok) {
      setErro(String(data.erro || "Não salvou o item."));
      return;
    }
    setEdit(null);
    await onMudou();
  }

  async function baixar() {
    const res = await fetch("/api/copia");
    if (res.status === 401) location.reload();
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "francisco-copia.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function restaurar(extra: Record<string, unknown>) {
    setErro("");
    const { res, data } = await pedir("/api/copia", {
      method: "POST",
      body: JSON.stringify({ pessoa, frase, confirmar: true, ...extra }),
    });
    if (!res.ok) {
      setErro(String(data.erro || "Não trouxe a cópia."));
      return;
    }
    setFrase("");
    setArquivo(null);
    await onMudou();
    setErro(`Trouxe o que faltava: ${String(data.registros ?? 0)} registros.`);
  }

  async function recuperar(auditId: number, acao: "recuperar" | "dispensar") {
    setErro("");
    const { res, data } = await pedir("/api/excluidos", {
      method: "POST",
      body: JSON.stringify({ auditId, acao, pessoa, confirmar: true }),
    });
    if (!res.ok) {
      setErro(String(data.erro || "Não deu."));
      return;
    }
    await onMudou();
  }

  return (
    <div>
      <h2 className="secao">Responsáveis</h2>
      <div className="lista">
        {pessoas.map((p) => (
          <div key={p.id} className="card linha">
            <strong>{p.name}</strong>
            <button className="fantasma" type="button" onClick={() => void ativoPessoa(p, !p.active)}>
              {p.active ? "Desativar" : "Ativar"}
            </button>
          </div>
        ))}
      </div>
      <label className="campo">
        Novo nome
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} />
      </label>
      <button className="btn secundario" type="button" onClick={() => void addPessoa()}>Adicionar responsável</button>

      <h2 className="secao">Itens</h2>
      <p className="ajuda">Dá para incluir ou desativar. A unidade e o rendimento ficam na ficha do item.</p>
      <input className="busca" type="search" placeholder="Buscar item" value={filtroItem} onChange={(e) => setFiltroItem(e.target.value)} />
      <button
        className="btn miudo secundario"
        type="button"
        onClick={() =>
          setEdit({
            id: "",
            pretty: "",
            unit: "KG",
            kind: "benef",
            saiposId: "",
            principalName: "",
            principalQty: "",
            principalUnit: "KG",
            yieldQty: "",
            active: true,
            section: "recheio",
            foods: [],
          })
        }
      >
        Novo item
      </button>
      <div className="lista" style={{ marginTop: 12 }}>
        {itens.filter((item) => {
          const q = filtroItem.trim().toLowerCase();
          if (!q) return true;
          return `${item.pretty} ${item.name}`.toLowerCase().includes(q);
        }).map((item) => (
          <button key={item.id} className="item" type="button" onClick={() => setEdit(editorDe(item))}>
            <strong>{item.pretty}</strong>
            <em>
              {item.unit}
              {item.kind === "benef" && item.principalQty != null && item.yieldQty != null
                ? ` · ficha ${campo(item.principalQty)} rende ${campo(item.yieldQty)}`
                : ""}
              {item.active ? "" : " · desativado"}
            </em>
          </button>
        ))}
      </div>

      {edit ? (
        <div className="card" style={{ marginTop: 12 }}>
          <h3>{edit.id ? "Editar item" : "Novo item"}</h3>
          {!edit.id ? (
            <label className="campo">
              Tipo
              <select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as Kind })}>
                <option value="benef">Preparo</option>
                <option value="pizza25">Pizza 25 cm</option>
                <option value="pizza">Pizza inteira (avaria)</option>
                <option value="insumo">Insumo</option>
              </select>
            </label>
          ) : null}
          <label className="campo">
            Nome
            <input value={edit.pretty} onChange={(e) => setEdit({ ...edit, pretty: e.target.value })} />
          </label>
          <label className="campo">
            Unidade do lançamento
            <select value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value === "UN" ? "UN" : "KG" })}>
              <option value="KG">KG</option>
              <option value="UN">UN</option>
            </select>
          </label>
          <label className="campo">
            Código Saipos
            <span className="ajuda">Só sai na exportação. A cozinha não vê na lista.</span>
            <input value={edit.saiposId} onChange={(e) => setEdit({ ...edit, saiposId: e.target.value })} inputMode="numeric" />
          </label>
          {edit.kind === "benef" ? (
            <>
              <label className="campo">
                Insumo principal
                <input value={edit.principalName} onChange={(e) => setEdit({ ...edit, principalName: e.target.value })} />
              </label>
              <label className="campo">
                Peso na ficha
                <input value={edit.principalQty} onChange={(e) => setEdit({ ...edit, principalQty: e.target.value })} inputMode="decimal" />
              </label>
              <label className="campo">
                Unidade desse peso
                <select value={edit.principalUnit} onChange={(e) => setEdit({ ...edit, principalUnit: e.target.value })}>
                  <option value="KG">KG</option>
                  <option value="UN">UN</option>
                  <option value="L">L</option>
                </select>
              </label>
              <label className="campo">
                Rendimento
                <input value={edit.yieldQty} onChange={(e) => setEdit({ ...edit, yieldQty: e.target.value })} inputMode="decimal" />
              </label>
            </>
          ) : null}
          {edit.id ? (
            <button
              className="btn secundario"
              type="button"
              onClick={() => {
                void pedir(`/api/itens/${edit.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ active: !edit.active }),
                }).then(async ({ res, data }) => {
                  if (!res.ok) setErro(String(data.erro || "Não alterou."));
                  else {
                    setEdit(null);
                    await onMudou();
                  }
                });
              }}
            >
              {edit.active ? "Desativar da lista" : "Ativar na lista"}
            </button>
          ) : null}
          <button className="btn" type="button" onClick={() => void salvarItem()}>Salvar item</button>
          <button className="fantasma" type="button" onClick={() => setEdit(null)}>Fechar</button>
        </div>
      ) : null}

      <h2 className="secao">Cópias</h2>
      <p className="ajuda">
        O servidor guarda uma cópia por dia, por {diasCopia} dias. Dá para trazer de volta o que faltar, sem apagar o que já está lançado.
        Baixe o arquivo se quiser guardar por mais tempo.
      </p>
      <div className="grade">
        <button className="btn secundario" type="button" onClick={() => void baixar()}>Baixar cópia</button>
      </div>
      <p className="campo" style={{ marginTop: 14 }}>Quem está fazendo isso</p>
      <div className="chips">
        {ativos.map((p) => (
          <button key={p.id} type="button" className="chip" aria-pressed={pessoa === p.name} onClick={() => setPessoa(p.name)}>
            {p.name}
          </button>
        ))}
      </div>
      <label className="campo">
        Para trazer uma cópia, digite RESTAURAR
        <input value={frase} onChange={(e) => setFrase(e.target.value)} autoCapitalize="characters" />
      </label>
      <label className="btn secundario">
        {arquivo ? "Arquivo escolhido" : "Escolher arquivo de cópia"}
        <input
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            void file.text().then((text) => {
              try {
                setArquivo(JSON.parse(text) as Record<string, unknown>);
              } catch {
                setErro("Arquivo inválido.");
              }
            });
          }}
        />
      </label>
      <button className="btn secundario" type="button" disabled={!arquivo} onClick={() => void restaurar({ copia: arquivo })}>
        Trazer o que faltar do arquivo
      </button>
      <div className="lista" style={{ marginTop: 12 }}>
        {copias.map((dia) => (
          <div key={dia} className="card linha">
            <span>Cópia de {dia.split("-").reverse().join("/")}</span>
            <button className="fantasma" type="button" onClick={() => void restaurar({ dia })}>Trazer o que faltar</button>
          </div>
        ))}
      </div>

      <h2 className="secao">Excluídos</h2>
      <p className="ajuda">Ficam aqui por 30 dias, com quem excluiu. Recuperar devolve o registro. Não apaga o resto do dia.</p>
      {excluidos.length === 0 ? <p className="resumo">Nenhum excluído recente.</p> : null}
      {excluidos.map((ex) => (
        <div key={ex.auditId} className="card">
          <strong>{ex.summary}</strong>
          <p className="ajuda">{ex.personName} · {new Date(ex.at).toLocaleString("pt-BR", { timeZone: "America/Belem" })}</p>
          <div className="acoes">
            <button className="btn miudo" type="button" onClick={() => void recuperar(ex.auditId, "recuperar")}>Recuperar</button>
            <button className="btn miudo secundario" type="button" onClick={() => void recuperar(ex.auditId, "dispensar")}>Dispensar</button>
          </div>
        </div>
      ))}

      {erro ? <p className="aviso fora">{erro}</p> : null}
      <div className="rodape">
        <button className="fantasma" type="button" onClick={onSair}>Sair deste aparelho</button>
      </div>
    </div>
  );
}

type Editor = {
  id: string;
  pretty: string;
  unit: "KG" | "UN";
  kind: Kind;
  saiposId: string;
  principalName: string;
  principalQty: string;
  principalUnit: string;
  yieldQty: string;
  active: boolean;
  section: string;
  foods: unknown[];
};

function editorDe(item: Item): Editor {
  return {
    id: item.id,
    pretty: item.pretty,
    unit: item.unit,
    kind: item.kind,
    saiposId: item.saiposId ?? "",
    principalName: item.principalPretty || item.principalName || "",
    principalQty: campo(item.principalQty, item.principalUnit ?? "KG"),
    principalUnit: item.principalUnit || "KG",
    yieldQty: campo(item.yieldQty, item.unit),
    active: item.active,
    section: item.section,
    foods: item.foods ?? [],
  };
}
