"use client";

import { useEffect, useMemo, useState } from "react";
import { Ajustes } from "@/components/Ajustes";
import { Cabecalho } from "@/components/Cabecalho";
import { Formulario } from "@/components/Formulario";
import { Icone } from "@/components/Icone";
import { PerdaPizzas } from "@/components/PerdaPizzas";
import { tipoRotulo } from "@/lib/exportar";
import { fraseProducao } from "@/lib/producao";
import { dataLonga } from "@/lib/dates";
import { fmt } from "@/lib/format";
import type { Item, Pessoa, Registro } from "@/lib/types";

type Tela = "inicio" | "producao" | "perda" | "contagem" | "dia" | "ajustes";
type Modal = {
  titulo: string;
  texto: string;
  ok: string;
  cancelar: string;
  perigo?: boolean;
  pedirPessoa?: boolean;
  onOk: (pessoa: string) => void;
};

function buscaOk(texto: string, q: string) {
  if (!q.trim()) return true;
  const n = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return n(texto).includes(n(q.trim()));
}

export function Cozinha() {
  const [tela, setTela] = useState<Tela>("inicio");
  const [etapa, setEtapa] = useState<"escolha" | "lista" | "form">("lista");
  const [perdaTipo, setPerdaTipo] = useState<"benef" | "pizza" | "insumo" | null>(null);
  const [data, setData] = useState("");
  const [hoje, setHoje] = useState("");
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [itens, setItens] = useState<Item[]>([]);
  const [regs, setRegs] = useState<Registro[]>([]);
  const [copias, setCopias] = useState<string[]>([]);
  const [diasCopia, setDiasCopia] = useState(30);
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [item, setItem] = useState<Item | null>(null);
  const [edit, setEdit] = useState<Registro | null>(null);
  const [erro, setErro] = useState("");
  const [toast, setToast] = useState("");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [pessoaModal, setPessoaModal] = useState("");
  const [pronto, setPronto] = useState(false);

  async function carregar(dia?: string) {
    const q = dia ?? "";
    const res = await fetch(q ? `/api/painel?data=${q}` : "/api/painel");
    if (res.status === 401) {
      location.reload();
      return;
    }
    const d = (await res.json()) as {
      hoje: string;
      data: string;
      pessoas: Pessoa[];
      itens: Item[];
      registros: Registro[];
      copias: string[];
      diasCopia: number;
    };
    setHoje(d.hoje);
    setData(d.data);
    setPessoas(d.pessoas);
    setItens(d.itens);
    setRegs(d.registros);
    setCopias(d.copias ?? []);
    setDiasCopia(d.diasCopia ?? 30);
    setPronto(true);
  }

  useEffect(() => {
    void carregar();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  function abrirItem(escolhido: Item) {
    setItem(escolhido);
    setEdit(null);
    setEtapa("form");
    setErro("");
  }

  function voltar() {
    setErro("");
    setTexto("");
    setToast("");
    if (etapa === "form") {
      setEtapa(tela === "perda" ? "lista" : "lista");
      setEdit(null);
      return;
    }
    if (tela === "perda" && perdaTipo) {
      setPerdaTipo(null);
      setEtapa("escolha");
      return;
    }
    setTela("inicio");
    setEtapa("lista");
    setPerdaTipo(null);
    setBusca("");
  }

  async function salvarPizzas(body: Record<string, unknown>) {
    setOcupado(true);
    setErro("");
    try {
      const res = await fetch("/api/registros", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, kind: "perda" }),
      });
      const payload = (await res.json().catch(() => ({}))) as { erro?: string };
      if (res.status === 401) {
        location.reload();
        return;
      }
      if (!res.ok) {
        setErro(payload.erro || "Não salvou. Confira a internet e tente de novo.");
        return;
      }
      setToast("Salvo.");
      setTela("inicio");
      setEtapa("lista");
      setPerdaTipo(null);
      await carregar(typeof body.data === "string" ? body.data : data);
    } catch {
      setErro("Não salvou. Confira a internet e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function enviar(body: Record<string, unknown>, confirmarLote = false) {
    if (!item) return;
    setOcupado(true);
    setErro("");
    try {
      const modo = tela === "perda" ? "perda" : tela === "contagem" ? "contagem" : "producao";
      const res = await fetch(edit ? `/api/registros/${edit.id}` : "/api/registros", {
        method: edit ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, kind: modo, confirmar: Boolean(edit), confirmarLote }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        erro?: string;
        codigo?: string;
        receitas?: number;
        limite?: number;
        registro?: Registro;
      };
      if (res.status === 401) {
        location.reload();
        return;
      }
      if (res.status === 409 && payload.codigo === "lote_grande") {
        setModal({
          titulo: "Lote grande",
          texto: `Isso dá cerca de ${fmt(payload.receitas ?? 0)} receitas. A ficha pede confirmação acima de ${payload.limite}. Digitou certo?`,
          ok: "Sim, está certo",
          cancelar: "Corrigir",
          onOk: () => {
            setModal(null);
            void enviar(body, true);
          },
        });
        return;
      }
      if (!res.ok) {
        setErro(payload.erro || "Não salvou. Confira a internet e tente de novo.");
        return;
      }
      setToast(payload.registro?.alertYield ? "Salvo. O rendimento ficou fora da ficha." : "Salvo.");
      setEtapa(tela === "perda" && perdaTipo ? "lista" : "lista");
      setEdit(null);
      const dia = typeof body.data === "string" ? body.data : data;
      await carregar(dia);
    } catch {
      setErro("Não salvou. Confira a internet e tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  function pedirSalvar(body: Record<string, unknown>) {
    if (!edit) {
      void enviar(body);
      return;
    }
    setModal({
      titulo: "Salvar alterações?",
      texto: "A mudança fica no registro e no log, com o responsável escolhido.",
      ok: "Salvar",
      cancelar: "Voltar",
      onOk: () => {
        setModal(null);
        void enviar(body);
      },
    });
  }

  function confirmarAcao(reg: Registro, acao: "excluir" | "lancado" | "pendente") {
    const textos = {
      excluir: ["Excluir este registro?", "Ele sai da lista. O log guarda quem excluiu e dá para recuperar em Ajustes.", "Excluir"],
      lancado: ["Marcar como lançado no Saipos?", "Assim ele não entra de novo no texto para copiar.", "Marcar lançado"],
      pendente: ["Voltar para pendente?", "Ele entra outra vez no texto do que falta lançar.", "Voltar para pendente"],
    } as const;
    const [titulo, textoAcao, ok] = textos[acao];
    const unico = pessoas.filter((p) => p.active);
    setPessoaModal(unico.length === 1 ? unico[0].name : "");
    setModal({
      titulo,
      texto: textoAcao,
      ok,
      cancelar: "Voltar",
      perigo: acao === "excluir",
      pedirPessoa: true,
      onOk: (pessoa) => {
        setModal(null);
        void agir(reg, acao, pessoa);
      },
    });
  }

  async function agir(reg: Registro, acao: "excluir" | "lancado" | "pendente", pessoa: string) {
    setOcupado(true);
    try {
      const res = await fetch(`/api/registros/${reg.id}`, {
        method: acao === "excluir" ? "DELETE" : "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          acao === "excluir"
            ? { pessoa, confirmar: true }
            : { acao: "status", status: acao, pessoa, confirmar: true },
        ),
      });
      const payload = (await res.json().catch(() => ({}))) as { erro?: string };
      if (res.status === 401) location.reload();
      if (!res.ok) setErro(payload.erro || "Não deu.");
      else setToast(acao === "excluir" ? "Excluído." : "Atualizado.");
      await carregar(data);
    } catch {
      setErro("Sem conexão.");
    } finally {
      setOcupado(false);
    }
  }

  async function copiar() {
    setErro("");
    const res = await fetch(`/api/exportar?data=${data}&formato=texto&escopo=pendente`);
    if (res.status === 401) location.reload();
    const payload = (await res.json()) as { texto?: string; erro?: string };
    if (!res.ok || !payload.texto) {
      setErro(payload.erro || "Não gerou o texto.");
      return;
    }
    setTexto(payload.texto);
    try {
      await navigator.clipboard.writeText(payload.texto);
      setToast("Texto copiado.");
    } catch {
      setToast("Selecione o texto abaixo para copiar.");
    }
  }

  async function baixar(formato: "csv" | "excel") {
    const res = await fetch(`/api/exportar?data=${data}&formato=${formato}&escopo=tudo`);
    if (res.status === 401) location.reload();
    if (!res.ok) {
      setErro("Não gerou o arquivo.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = formato === "excel" ? `francisco-${data}.xls` : `francisco-${data}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const producoes = regs.filter((r) => r.kind === "producao").length;
  const perdas = regs.filter((r) => r.kind === "perda").length;
  const pendentes = regs.filter((r) => r.status === "pendente").length;

  const listaProducao = useMemo(() => {
    const ativos = itens.filter((i) => i.active && (i.kind === "benef" || i.kind === "pizza25") && buscaOk(`${i.pretty} ${i.shortLabel}`, busca));
    return [
      { titulo: "Massa e molho", sub: "", itens: ativos.filter((i) => i.section === "base") },
      { titulo: "Filé", sub: "1: mignon cru → limpo. 2: limpo → pronto", itens: ativos.filter((i) => i.chain === "Filé") },
      { titulo: "Frango", sub: "1: peito cru → limpo. 2: limpo → desfiado", itens: ativos.filter((i) => i.chain === "Frango") },
      { titulo: "Camarão", sub: "1: bruto → limpo. 2: limpo → pronto", itens: ativos.filter((i) => i.chain === "Camarão") },
      { titulo: "Outros preparos", sub: "", itens: ativos.filter((i) => i.section === "recheio") },
      { titulo: "Pizzas 25 cm", sub: "", itens: ativos.filter((i) => i.section === "p25") },
    ].filter((g) => g.itens.length > 0);
  }, [itens, busca]);

  const listaPerda = useMemo(() => {
    const tipo = perdaTipo;
    const ativos = itens.filter((i) => i.active && buscaOk(`${i.pretty} ${i.name}`, busca));
    if (tipo === "benef") return ativos.filter((i) => i.kind === "benef");
    if (tipo === "pizza") return ativos.filter((i) => i.kind === "pizza" || i.kind === "pizza25");
    if (tipo === "insumo") return ativos.filter((i) => i.kind === "insumo");
    return [];
  }, [itens, perdaTipo, busca]);

  const diaFiltrado = regs.filter((r) => {
    if (filtroTipo === "producao" && r.kind !== "producao") return false;
    if (filtroTipo === "perda" && !(r.kind === "perda" && r.lossKind !== "pizza")) return false;
    if (filtroTipo === "avaria" && !(r.kind === "perda" && r.lossKind === "pizza")) return false;
    if (filtroTipo === "contagem" && r.kind !== "contagem") return false;
    if (filtroStatus === "pendente" && r.status !== "pendente") return false;
    if (filtroStatus === "lancado" && r.status !== "lancado") return false;
    return true;
  });

  const subtitulo =
    tela === "inicio" ? "O que a cozinha lançar fica no servidor." :
    tela === "producao" ? "Produção" :
    tela === "perda" ? "Perda" :
    tela === "contagem" ? "Contagem" :
    tela === "dia" ? "Consulta" : "Ajustes";

  if (!pronto) {
    return (
      <main className="app">
        <h1 className="marca">Produção · Pizzaria Francisco</h1>
        <p className="sub">Abrindo o dia…</p>
      </main>
    );
  }

  return (
    <main className="app">
      <Cabecalho sub={subtitulo} onVoltar={tela === "inicio" ? undefined : voltar} />

      {tela === "inicio" ? (
        <div>
          <p className="data-longa">{data ? dataLonga(data) : "Hoje"}</p>
          <label className="campo">
            Dia
            <input
              type="date"
              max={hoje}
              value={data}
              onChange={(e) => {
                setData(e.target.value);
                void carregar(e.target.value);
              }}
            />
          </label>
          {regs.length === 0 ? (
            <p className="resumo">Nada lançado neste dia.</p>
          ) : (
            <div className="resumo-pills">
              <span className="pill tipo">{producoes} {producoes === 1 ? "produção" : "produções"}</span>
              <span className="pill alerta">{perdas} {perdas === 1 ? "perda" : "perdas"}</span>
              <span className="pill pendente">{pendentes} {pendentes === 1 ? "pendente" : "pendentes"}</span>
            </div>
          )}
          <div className="grade">
            <button className="acao" type="button" onClick={() => { setTela("producao"); setEtapa("lista"); setBusca(""); }}>
              <span className="acao-icone"><Icone nome="panela" /></span>
              <span><strong>Lançar produção</strong><em>Preparos e pizzas 25 cm</em></span>
            </button>
            <button className="acao" type="button" onClick={() => { setTela("perda"); setEtapa("escolha"); setPerdaTipo(null); setBusca(""); }}>
              <span className="acao-icone alerta"><Icone nome="perda" /></span>
              <span><strong>Lançar perda</strong><em>Preparo, pizza ou insumo</em></span>
            </button>
            <button className="acao" type="button" onClick={() => { setTela("contagem"); setEtapa("lista"); setBusca(""); }}>
              <span className="acao-icone info"><Icone nome="contagem" /></span>
              <span><strong>Lançar contagem</strong><em>O que tem na cozinha</em></span>
            </button>
            <button className="acao" type="button" onClick={() => { setTela("dia"); setTexto(""); }}>
              <span className="acao-icone ok"><Icone nome="consulta" /></span>
              <span><strong>Consulta</strong><em>Filtrar, exportar e marcar no Saipos</em></span>
            </button>
            <button className="fantasma" type="button" onClick={() => setTela("ajustes")}>
              <Icone nome="ajustes" /> Ajustes
            </button>
          </div>
        </div>
      ) : null}

      {tela === "producao" && etapa !== "form" ? (
        <div>
          <input className="busca" type="search" placeholder="Buscar preparo" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {listaProducao.map((g) => (
            <section key={g.titulo}>
              <h2 className="grupo">{g.titulo}{g.sub ? <small>{g.sub}</small> : null}</h2>
              <div className="lista">
                {g.itens.map((it) => {
                  const n = regs.filter((r) => r.itemId === it.id && r.kind === "producao").length;
                  const rotulo = it.section === "p25" && it.kind === "pizza25" ? it.shortLabel : it.pretty;
                  return (
                    <button key={it.id} className="item" type="button" onClick={() => abrirItem(it)}>
                      <strong>{rotulo}</strong>
                      <em>{it.unit}{it.chainStep ? ` · etapa ${it.chainStep}` : ""}{n ? ` · ${n} ${n > 1 ? "lotes" : "lote"} neste dia` : ""}</em>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {tela === "perda" && etapa === "escolha" ? (
        <div className="grade">
          <button className="acao" type="button" onClick={() => { setPerdaTipo("benef"); setEtapa("lista"); setBusca(""); }}>
            <span className="acao-icone"><Icone nome="panela" /></span>
            <span><strong>Preparo</strong><em>O que a cozinha já produziu</em></span>
          </button>
          <button className="acao" type="button" onClick={() => { setPerdaTipo("pizza"); setEtapa("lista"); setBusca(""); }}>
            <span className="acao-icone alerta"><Icone nome="perda" /></span>
            <span><strong>Pizza inteira</strong><em>25 cm ou pizza da casa</em></span>
          </button>
          <button className="acao" type="button" onClick={() => { setPerdaTipo("insumo"); setEtapa("lista"); setBusca(""); }}>
            <span className="acao-icone info"><Icone nome="contagem" /></span>
            <span><strong>Insumo</strong><em>Ingrediente ainda cru</em></span>
          </button>
          <p className="ajuda">Na pizza da casa, marque os sabores e um motivo só. Entra a comida da ficha, sem caixa, bobina, adesivo e sachê. A de 25 cm baixa a pizza pronta, em unidades.</p>
        </div>
      ) : null}

      {tela === "perda" && etapa === "lista" ? (
        <div>
          <input className="busca" type="search" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {perdaTipo === "pizza" ? (
            <PerdaPizzas
              itens={listaPerda}
              pessoas={pessoas}
              dataInicial={data}
              hoje={hoje}
              ocupado={ocupado}
              onVoltar={voltar}
              onSave={(body) => void salvarPizzas(body)}
            />
          ) : (
            <div className="lista">
              {listaPerda.map((it) => (
                <button key={it.id} className="item" type="button" onClick={() => abrirItem(it)}>
                  <strong>{it.pretty}</strong>
                  <em>{it.unit}{it.grupo ? ` · ${it.grupo.toLowerCase()}` : ""}</em>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tela === "contagem" && etapa === "lista" ? (
        <div>
          <input className="busca" type="search" placeholder="Buscar item" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div className="lista">
            {itens.filter((it) => it.active && buscaOk(`${it.pretty} ${it.name}`, busca)).map((it) => (
              <button key={it.id} className="item" type="button" onClick={() => abrirItem(it)}>
                <strong>{it.pretty}</strong>
                <em>{it.unit}</em>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {etapa === "form" && item && (tela === "producao" || tela === "perda" || tela === "contagem") ? (
        <Formulario
          modo={tela === "perda" ? "perda" : tela === "contagem" ? "contagem" : "producao"}
          item={item}
          registro={edit}
          dataInicial={data}
          hoje={hoje}
          pessoas={pessoas}
          ocupado={ocupado}
          onVoltar={voltar}
          onSave={pedirSalvar}
        />
      ) : null}

      {tela === "dia" ? (
        <div>
          <label className="campo">
            Dia
            <input type="date" max={hoje} value={data} onChange={(e) => { setData(e.target.value); void carregar(e.target.value); }} />
          </label>
          <div className="chips" style={{ marginBottom: 10 }}>
            {[
              ["todos", "Tudo"],
              ["producao", "Produção"],
              ["perda", "Perda"],
              ["avaria", "Avaria"],
              ["contagem", "Contagem"],
            ].map(([id, rotulo]) => (
              <button key={id} className="chip" type="button" aria-pressed={filtroTipo === id} onClick={() => setFiltroTipo(id)}>{rotulo}</button>
            ))}
          </div>
          <div className="chips" style={{ marginBottom: 12 }}>
            {[
              ["todos", "Todos"],
              ["pendente", "Pendente de lançar"],
              ["lancado", "Lançado no Saipos"],
            ].map(([id, rotulo]) => (
              <button key={id} className="chip" type="button" aria-pressed={filtroStatus === id} onClick={() => setFiltroStatus(id)}>{rotulo}</button>
            ))}
          </div>
          <div className="grade" style={{ marginBottom: 14 }}>
            <button className="btn" type="button" onClick={() => void copiar()}>Copiar o que falta lançar</button>
            <button className="btn secundario" type="button" onClick={() => void baixar("csv")}>Baixar CSV</button>
            <button className="btn secundario" type="button" onClick={() => void baixar("excel")}>Baixar Excel do dia</button>
          </div>
          {texto ? <pre className="texto-copia">{texto}</pre> : null}
          {diaFiltrado.length === 0 ? <p className="resumo">Nada neste filtro.</p> : null}
          {diaFiltrado.map((r) => (
            <article key={r.id} className="card">
              <div className="linha">
                <span className={r.status === "lancado" ? "pill lancado" : "pill pendente"}>
                  {r.status === "lancado"
                    ? `Lançado no Saipos${r.launchedAt ? ` em ${new Date(r.launchedAt).toLocaleString("pt-BR", { timeZone: "America/Belem", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}` : ""}`
                    : "Pendente de lançar"}
                </span>
                <span>{r.eventTime}</span>
              </div>
              <h3>{r.itemName}</h3>
              <p>
                <span className="pill tipo">{tipoRotulo(r)}</span>{" "}
                {r.kind === "producao" ? fraseProducao(r) : `${fmt(r.qty, r.unit)} ${r.unit}${r.grossQty != null ? ` · bruto ${fmt(r.grossQty)} ${r.grossUnit}` : ""}`}
              </p>
              <p className="ajuda">{r.personName}{r.reason ? ` · ${r.reason}` : ""}{r.launchedBy ? ` · lançado por ${r.launchedBy}` : ""}</p>
              {r.alertYield ? <p className="aviso fora">Rendimento fora da ficha.</p> : null}
              <div className="acoes">
                <button className="btn miudo secundario" type="button" onClick={() => {
                  const alvo = itens.find((i) => i.id === r.itemId);
                  if (!alvo) {
                    setErro("Esse item não está mais na lista.");
                    return;
                  }
                  setTela(r.kind === "perda" ? "perda" : r.kind === "contagem" ? "contagem" : "producao");
                  setItem(alvo);
                  setEdit(r);
                  setEtapa("form");
                }}>Editar</button>
                <button className="btn miudo secundario" type="button" onClick={() => confirmarAcao(r, "excluir")}>Excluir</button>
                {r.status === "pendente" ? (
                  <button className="btn miudo" type="button" onClick={() => confirmarAcao(r, "lancado")}>Marcar lançado</button>
                ) : (
                  <button className="btn miudo secundario" type="button" onClick={() => confirmarAcao(r, "pendente")}>Desfazer lançamento</button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {tela === "ajustes" ? (
        <Ajustes
          pessoas={pessoas}
          itens={itens}
          copias={copias}
          diasCopia={diasCopia}
          onMudou={() => carregar(data)}
          onSair={() => {
            setPessoaModal("");
            setModal({
              titulo: "Sair deste aparelho?",
              texto: "Os lançamentos continuam no servidor. Para entrar de novo, use a senha da equipe.",
              ok: "Sair",
              cancelar: "Ficar",
              onOk: () => {
                void fetch("/api/sair", { method: "POST" }).then(() => location.reload());
              },
            });
          }}
        />
      ) : null}

      {erro && tela !== "ajustes" ? <p className="aviso erro">{erro}</p> : null}

      {modal ? (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="caixa">
            <h2>{modal.titulo}</h2>
            <p>{modal.texto}</p>
            {modal.pedirPessoa ? (
              <div className="chips" style={{ margin: "12px 0" }}>
                {pessoas.filter((p) => p.active).map((p) => (
                  <button key={p.id} type="button" className="chip" aria-pressed={pessoaModal === p.name} onClick={() => setPessoaModal(p.name)}>
                    {p.name}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="grade">
              <button
                className={modal.perigo ? "btn perigo" : "btn"}
                type="button"
                disabled={modal.pedirPessoa && pessoaModal === ""}
                onClick={() => modal.onOk(pessoaModal)}
              >
                {modal.ok}
              </button>
              <button className="btn secundario" type="button" onClick={() => setModal(null)}>{modal.cancelar}</button>
            </div>
          </div>
        </div>
      ) : null}
      {toast ? <div className="toast" role="status">{toast}</div> : null}
    </main>
  );
}
