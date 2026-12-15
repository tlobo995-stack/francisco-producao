import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { dataValida, hojeBelem, horaBelem } from "./dates";
import { PedidoErro } from "./errors";
import { parseQuantidade } from "./format";
import type { Comida, Excluido, Item, Kind, Pessoa, Registro } from "./types";
import { modoProducao } from "./producao";
import { expandirComida, limiteReceitas, receitas, rendimento } from "./yield";

type Row = Record<string, unknown>;

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function txt(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s === "" ? null : s;
}

function flag(v: unknown): boolean {
  return v === true || v === "t" || v === "true" || v === 1;
}

function dia(v: unknown): string {
  if (v instanceof Date) {
    const y = v.getUTCFullYear();
    const m = String(v.getUTCMonth() + 1).padStart(2, "0");
    const d = String(v.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(v).slice(0, 10);
}

function jsonVal<T>(v: unknown): T | null {
  if (v == null) return null;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return null;
    }
  }
  return v as T;
}

function comidasDe(v: unknown): Comida[] | null {
  const raw = jsonVal<unknown[]>(v);
  if (!Array.isArray(raw)) return null;
  return raw
    .map((item) => {
      const f = item as Record<string, unknown>;
      const qty = num(f.qty);
      if (!qty || typeof f.name !== "string") return null;
      return {
        name: f.name,
        pretty: typeof f.pretty === "string" ? f.pretty : f.name,
        qty,
        unit: typeof f.unit === "string" ? f.unit : "KG",
        saiposId: txt(f.saiposId),
      };
    })
    .filter((f): f is Comida => f !== null);
}

function itemDe(r: Row): Item {
  return {
    id: String(r.id),
    saiposId: txt(r.saipos_id),
    name: String(r.name),
    pretty: String(r.pretty),
    shortLabel: String(r.short_label),
    kind: String(r.kind) as Kind,
    section: String(r.section),
    unit: String(r.unit) === "UN" ? "UN" : "KG",
    active: flag(r.active),
    sortOrder: num(r.sort_order) ?? 0,
    chain: txt(r.chain),
    chainStep: num(r.chain_step),
    chainLabel: txt(r.chain_label),
    principalName: txt(r.principal_name),
    principalPretty: txt(r.principal_pretty),
    principalQty: num(r.principal_qty),
    principalUnit: txt(r.principal_unit),
    yieldQty: num(r.yield_qty),
    batchRecipes: num(r.batch_recipes),
    othersText: txt(r.others_text),
    fichaDate: txt(r.ficha_date),
    foods: comidasDe(r.foods),
    grupo: txt(r.grupo),
  };
}

function regDe(r: Row): Registro {
  return {
    id: String(r.id),
    kind: String(r.kind) === "perda" ? "perda" : String(r.kind) === "contagem" ? "contagem" : "producao",
    lossKind: txt(r.loss_kind),
    itemId: txt(r.item_id),
    itemName: String(r.item_name),
    saiposId: txt(r.saipos_id),
    unit: String(r.unit),
    qty: num(r.qty) ?? 0,
    grossQty: num(r.gross_qty),
    grossUnit: txt(r.gross_unit),
    expectedQty: num(r.expected_qty),
    deviation: num(r.deviation),
    alertYield: flag(r.alert_yield),
    alertBatch: flag(r.alert_batch),
    reason: txt(r.reason),
    personName: String(r.person_name),
    eventDate: dia(r.event_date),
    eventTime: String(r.event_time),
    status: String(r.status) === "lancado" ? "lancado" : "pendente",
    launchedBy: txt(r.launched_by),
    launchedAt: r.launched_at == null ? null : new Date(String(r.launched_at)).toISOString(),
    breakdown: comidasDe(r.breakdown),
  };
}

function pessoaDe(r: Row): Pessoa {
  return { id: String(r.id), name: String(r.name), active: flag(r.active), sortOrder: num(r.sort_order) ?? 0 };
}

async function auditar(
  recordId: string,
  action: string,
  person: string,
  summary: string,
  before: unknown,
  after: unknown,
) {
  await sql(
    `insert into audit_log (record_id, action, person_name, summary, before_state, after_state)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    [
      recordId,
      action,
      person,
      summary.slice(0, 240),
      before == null ? null : JSON.stringify(before),
      after == null ? null : JSON.stringify(after),
    ],
  );
}

export async function guardarCopia(): Promise<void> {
  try {
    const hoje = hojeBelem();
    const [people, items, records] = await Promise.all([
      sql<Row>(`select * from people order by sort_order, name`),
      sql<Row>(`select * from items order by sort_order, pretty`),
      sql<Row>(`select * from records order by event_date, event_time`),
    ]);
    const payload = {
      versao: 1,
      pessoas: people.map(pessoaDe),
      itens: items.map(itemDe),
      registros: records.map(regDe),
    };
    await sql(
      `insert into snapshots (taken_on, payload) values ($1::date, $2::jsonb)
       on conflict (taken_on) do update set payload = excluded.payload, created_at = now()`,
      [hoje, JSON.stringify(payload)],
    );
    await sql(`delete from snapshots where taken_on < ($1::date - 30)`, [hoje]);
  } catch {
    // A cópia do dia não desfaz o lançamento que já entrou.
  }
}

export async function painel(data?: string) {
  const hoje = hojeBelem();
  const diaEscolhido = data && dataValida(data, hoje) ? data : hoje;
  const [people, items, records, copias] = await Promise.all([
    sql<Row>(`select * from people order by sort_order, name`),
    sql<Row>(`select * from items order by sort_order, pretty`),
    sql<Row>(`select * from records where event_date = $1::date order by event_time, item_name`, [diaEscolhido]),
    sql<{ taken_on: string }>(`select taken_on from snapshots order by taken_on desc`),
  ]);
  return {
    hoje,
    hora: horaBelem(),
    data: diaEscolhido,
    pessoas: people.map(pessoaDe),
    itens: items.map(itemDe),
    registros: records.map(regDe),
    copias: copias.map((c) => dia(c.taken_on)),
    diasCopia: 30,
  };
}

async function pessoaAtiva(nome: unknown): Promise<string> {
  const bruto = typeof nome === "string" ? nome.trim() : "";
  if (bruto === "") throw new PedidoErro("Escolha o responsável.", 400);
  const rows = await sql<{ name: string }>(
    `select name from people where active and lower(name) = lower($1)`,
    [bruto],
  );
  if (!rows[0]) throw new PedidoErro("Escolha o responsável.", 400);
  return rows[0].name;
}

async function itemPorId(id: string, somenteAtivo: boolean): Promise<Item> {
  const rows = await sql<Row>(
    `select * from items where id = $1 ${somenteAtivo ? "and active" : ""}`,
    [id],
  );
  if (!rows[0]) throw new PedidoErro("Esse item não está na lista.", 400);
  return itemDe(rows[0]);
}

type Entrada = {
  itemId?: unknown;
  data?: unknown;
  pessoa?: unknown;
  qty?: unknown;
  bruto?: unknown;
  motivo?: unknown;
  confirmarLote?: unknown;
};

function calcular(item: Item, entrada: Entrada, kind: "producao" | "perda" | "contagem") {
  const hoje = hojeBelem();
  const data = typeof entrada.data === "string" ? entrada.data : "";
  if (!dataValida(data, hoje)) throw new PedidoErro("A data não pode ser futura.", 400);

  if (kind === "producao" && item.kind !== "benef" && item.kind !== "pizza25") {
    throw new PedidoErro("Esse item não entra como produção.", 400);
  }
  if (kind === "perda" && !["benef", "pizza", "pizza25", "insumo"].includes(item.kind)) {
    throw new PedidoErro("Esse item não entra como perda.", 400);
  }
  if (kind === "contagem" && !["benef", "pizza", "pizza25", "insumo"].includes(item.kind)) {
    throw new PedidoErro("Esse item não entra como contagem.", 400);
  }

  const unidadeQty = item.unit;
  const qty = parseQuantidade(entrada.qty, unidadeQty);
  if (qty == null) {
    throw new PedidoErro(
      unidadeQty === "UN" ? "A quantidade em UN precisa ser um número inteiro." : "Informe a quantidade, com vírgula se precisar.",
      400,
    );
  }

  let gross: number | null = null;
  let grossUnit: string | null = null;
  let expected: number | null = null;
  let deviation: number | null = null;
  let alertYield = false;
  let alertBatch = false;
  let breakdown: Comida[] | null = null;
  let lossKind: string | null = null;
  let reason: string | null = null;

  if (kind === "contagem") {
    const motivo = typeof entrada.motivo === "string" ? entrada.motivo.trim() : "";
    reason = motivo === "" ? null : motivo.slice(0, 300);
  } else if (kind === "perda") {
    const motivo = typeof entrada.motivo === "string" ? entrada.motivo.trim() : "";
    if (motivo.length < 3 || motivo.length > 300) throw new PedidoErro("Escreva o motivo da perda.", 400);
    reason = motivo;
    lossKind = item.kind === "pizza" || item.kind === "pizza25" ? "pizza" : item.kind === "insumo" ? "insumo" : "benef";
    if (item.kind === "pizza25") {
      breakdown = [
        {
          name: item.name,
          pretty: item.pretty,
          qty,
          unit: "UN",
          saiposId: item.saiposId,
        },
      ];
    } else if (lossKind === "pizza") {
      breakdown = expandirComida(item.foods, qty);
    }
  } else if (item.kind === "benef") {
    if (item.principalQty == null || item.yieldQty == null || item.principalQty <= 0) {
      throw new PedidoErro("Este preparo está sem rendimento na ficha.", 400);
    }
    const modo = modoProducao(item);
    const porReceita = modo.tipo === "receitas";
    gross = parseQuantidade(entrada.bruto, porReceita ? "KG" : item.principalUnit === "UN" ? "UN" : "KG");
    if (gross == null) {
      throw new PedidoErro(porReceita ? "Informe quantas receitas." : "Informe o que entrou, em kg.", 400);
    }
    grossUnit = porReceita ? "REC" : item.principalUnit === "L" ? "L" : "KG";
    const base = porReceita ? 1 : item.principalQty;
    const conta = rendimento(gross, qty, base, item.yieldQty);
    expected = conta.esperado;
    deviation = conta.desvio;
    alertYield = conta.alerta;
    const usadas = receitas(gross, qty, base, item.yieldQty);
    if (item.batchRecipes != null && usadas > item.batchRecipes + 1e-9) {
      alertBatch = true;
      if (entrada.confirmarLote !== true) {
        throw new PedidoErro("Lote grande.", 409, "lote_grande", {
          receitas: Math.round(usadas * 10) / 10,
          limite: item.batchRecipes,
        });
      }
    }
  } else {
    if (item.batchRecipes != null && qty > item.batchRecipes) {
      alertBatch = true;
      if (entrada.confirmarLote !== true) {
        throw new PedidoErro("Lote grande.", 409, "lote_grande", {
          receitas: qty,
          limite: item.batchRecipes,
        });
      }
    }
  }

  return { data, qty, gross, grossUnit, expected, deviation, alertYield, alertBatch, breakdown, lossKind, reason };
}

function resumo(itemName: string, qty: number, unit: string, pessoa: string): string {
  return `${itemName} · ${qty} ${unit} · ${pessoa}`.slice(0, 240);
}

export async function criarVariasPerdas(entrada: Entrada & { itens?: unknown }): Promise<Registro[]> {
  const lista = Array.isArray(entrada.itens) ? entrada.itens : [];
  if (lista.length < 1 || lista.length > 30) throw new PedidoErro("Marque pelo menos uma pizza.", 400);
  const linhas: { itemId: string; qty: unknown }[] = [];
  for (const bruto of lista) {
    const linha = bruto as Record<string, unknown>;
    const item = await itemPorId(String(linha.itemId ?? ""), true);
    if (item.kind !== "pizza" && item.kind !== "pizza25") {
      throw new PedidoErro("Nesse lançamento só entra pizza inteira.", 400);
    }
    linhas.push({ itemId: item.id, qty: linha.qty });
  }
  const salvos: Registro[] = [];
  for (const linha of linhas) {
    salvos.push(await criarRegistro("perda", { ...entrada, itemId: linha.itemId, qty: linha.qty }));
  }
  return salvos;
}

export async function criarRegistro(kind: "producao" | "perda" | "contagem", entrada: Entrada): Promise<Registro> {
  const item = await itemPorId(String(entrada.itemId ?? ""), true);
  const pessoa = await pessoaAtiva(entrada.pessoa);
  const c = calcular(item, entrada, kind);
  const id = randomUUID();
  const hora = horaBelem();
  await sql(
    `insert into records (
      id, kind, loss_kind, item_id, item_name, saipos_id, unit, qty, gross_qty, gross_unit,
      expected_qty, deviation, alert_yield, alert_batch, reason, person_name, event_date, event_time,
      status, breakdown
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date,$18,'pendente',$19::jsonb
    )`,
    [
      id, kind, c.lossKind, item.id, item.pretty, item.saiposId, item.unit, c.qty, c.gross, c.grossUnit,
      c.expected, c.deviation, c.alertYield, c.alertBatch, c.reason, pessoa, c.data, hora,
      c.breakdown ? JSON.stringify(c.breakdown) : null,
    ],
  );
  const reg = (await registroPorId(id))!;
  await auditar(id, "criar", pessoa, resumo(item.pretty, c.qty, item.unit, pessoa), null, reg);
  await guardarCopia();
  return reg;
}

export async function atualizarRegistro(id: string, entrada: Entrada & { confirmar?: unknown }): Promise<Registro> {
  if (entrada.confirmar !== true) throw new PedidoErro("Confirme a alteração.", 400);
  const atual = await registroPorId(id);
  if (!atual) throw new PedidoErro("Registro não encontrado.", 404);
  const item = await itemPorId(String(entrada.itemId ?? atual.itemId ?? ""), false);
  const pessoa = await pessoaAtiva(entrada.pessoa);
  const c = calcular(item, entrada, atual.kind);
  await sql(
    `update records set
      loss_kind=$2, item_id=$3, item_name=$4, saipos_id=$5, unit=$6, qty=$7, gross_qty=$8, gross_unit=$9,
      expected_qty=$10, deviation=$11, alert_yield=$12, alert_batch=$13, reason=$14, person_name=$15,
      event_date=$16::date, breakdown=$17::jsonb, updated_at=now()
     where id=$1`,
    [
      id, c.lossKind, item.id, item.pretty, item.saiposId, item.unit, c.qty, c.gross, c.grossUnit,
      c.expected, c.deviation, c.alertYield, c.alertBatch, c.reason, pessoa, c.data,
      c.breakdown ? JSON.stringify(c.breakdown) : null,
    ],
  );
  const reg = (await registroPorId(id))!;
  await auditar(id, "editar", pessoa, resumo(item.pretty, c.qty, item.unit, pessoa), atual, reg);
  await guardarCopia();
  return reg;
}

export async function registroPorId(id: string): Promise<Registro | null> {
  const rows = await sql<Row>(`select * from records where id = $1`, [id]);
  return rows[0] ? regDe(rows[0]) : null;
}

export async function excluirRegistro(id: string, pessoaBruta: unknown, confirmar: unknown): Promise<void> {
  if (confirmar !== true) throw new PedidoErro("Confirme a exclusão.", 400);
  const pessoa = await pessoaAtiva(pessoaBruta);
  const atual = await registroPorId(id);
  if (!atual) throw new PedidoErro("Registro não encontrado.", 404);
  await auditar(id, "excluir", pessoa, resumo(atual.itemName, atual.qty, atual.unit, pessoa), atual, null);
  await sql(`delete from records where id = $1`, [id]);
  await guardarCopia();
}

export async function marcarStatus(id: string, status: unknown, pessoaBruta: unknown, confirmar: unknown): Promise<Registro> {
  if (confirmar !== true) throw new PedidoErro("Confirme a alteração.", 400);
  if (status !== "pendente" && status !== "lancado") throw new PedidoErro("Status inválido.", 400);
  const pessoa = await pessoaAtiva(pessoaBruta);
  const atual = await registroPorId(id);
  if (!atual) throw new PedidoErro("Registro não encontrado.", 404);
  if (status === "lancado") {
    await sql(
      `update records set status='lancado', launched_by=$2, launched_at=now(), updated_at=now() where id=$1`,
      [id, pessoa],
    );
  } else {
    await sql(
      `update records set status='pendente', launched_by=null, launched_at=null, updated_at=now() where id=$1`,
      [id],
    );
  }
  const reg = (await registroPorId(id))!;
  await auditar(id, "status", pessoa, `${status === "lancado" ? "Lançado no Saipos" : "Voltou para pendente"} · ${atual.itemName}`, atual, reg);
  await guardarCopia();
  return reg;
}

export async function listarExcluidos(): Promise<Excluido[]> {
  const rows = await sql<Row>(
    `select id, record_id, person_name, summary, at
     from audit_log
     where action = 'excluir' and before_state is not null and at > now() - interval '30 days'
     order by at desc
     limit 100`,
  );
  return rows.map((r) => ({
    auditId: Number(r.id),
    recordId: String(r.record_id),
    personName: txt(r.person_name),
    at: new Date(String(r.at)).toISOString(),
    summary: txt(r.summary),
  }));
}

export async function recuperarExcluido(auditId: number, pessoaBruta: unknown, confirmar: unknown): Promise<Registro> {
  if (confirmar !== true) throw new PedidoErro("Confirme a recuperação.", 400);
  const pessoa = await pessoaAtiva(pessoaBruta);
  const rows = await sql<Row>(
    `select before_state from audit_log where id = $1 and action = 'excluir' and before_state is not null`,
    [auditId],
  );
  const antes = jsonVal<Registro>(rows[0]?.before_state);
  if (!antes) throw new PedidoErro("Esse registro não está mais na recuperação.", 404);
  const existe = await registroPorId(antes.id);
  if (existe) return existe;
  await sql(
    `insert into records (
      id, kind, loss_kind, item_id, item_name, saipos_id, unit, qty, gross_qty, gross_unit,
      expected_qty, deviation, alert_yield, alert_batch, reason, person_name, event_date, event_time,
      status, launched_by, launched_at, breakdown, created_at, updated_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date,$18,$19,$20,$21,$22::jsonb, now(), now()
    ) on conflict (id) do nothing`,
    [
      antes.id, antes.kind, antes.lossKind, antes.itemId, antes.itemName, antes.saiposId, antes.unit, antes.qty,
      antes.grossQty, antes.grossUnit, antes.expectedQty, antes.deviation, antes.alertYield, antes.alertBatch,
      antes.reason, antes.personName, antes.eventDate, antes.eventTime, antes.status, antes.launchedBy,
      antes.launchedAt, antes.breakdown ? JSON.stringify(antes.breakdown) : null,
    ],
  );
  const reg = await registroPorId(antes.id);
  if (!reg) throw new PedidoErro("Não foi possível recuperar.", 500);
  await auditar(reg.id, "recuperar", pessoa, `Recuperado · ${reg.itemName}`, null, reg);
  await guardarCopia();
  return reg;
}

export async function dispensarExcluido(auditId: number, pessoaBruta: unknown, confirmar: unknown): Promise<void> {
  if (confirmar !== true) throw new PedidoErro("Confirme para dispensar.", 400);
  const pessoa = await pessoaAtiva(pessoaBruta);
  const rows = await sql<Row>(`select record_id, summary from audit_log where id = $1 and action = 'excluir'`, [auditId]);
  if (!rows[0]) throw new PedidoErro("Não encontrado.", 404);
  await sql(`update audit_log set before_state = null where id = $1`, [auditId]);
  await auditar(String(rows[0].record_id), "dispensar", pessoa, `Dispensado da recuperação · ${txt(rows[0].summary) ?? ""}`, null, null);
}

function nomePessoa(raw: unknown): string {
  const nome = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!/^[\p{L}][\p{L}\s'.-]{1,39}$/u.test(nome)) throw new PedidoErro("Escreva o nome do responsável.", 400);
  return nome;
}

export async function adicionarPessoa(raw: unknown): Promise<Pessoa> {
  const nome = nomePessoa(raw);
  const dup = await sql(`select id from people where lower(name) = lower($1)`, [nome]);
  if (dup.length) throw new PedidoErro("Esse nome já está na lista.", 400);
  const id = `r-${randomUUID().slice(0, 8)}`;
  const ordem = await sql<{ n: number }>(`select coalesce(max(sort_order), 0) + 1 as n from people`);
  await sql(`insert into people (id, name, active, sort_order) values ($1, $2, true, $3)`, [id, nome, ordem[0]?.n ?? 1]);
  await guardarCopia();
  return { id, name: nome, active: true, sortOrder: Number(ordem[0]?.n ?? 1) };
}

export async function atualizarPessoa(id: string, active: unknown): Promise<void> {
  if (typeof active !== "boolean") throw new PedidoErro("Não deu para atualizar.", 400);
  if (!active) {
    const n = await sql<{ n: number }>(`select count(*)::int as n from people where active and id <> $1`, [id]);
    if (Number(n[0]?.n ?? 0) === 0) throw new PedidoErro("Precisa ficar pelo menos um responsável.", 400);
  }
  const rows = await sql(`update people set active = $2 where id = $1 returning id`, [id, active]);
  if (!rows.length) throw new PedidoErro("Responsável não encontrado.", 404);
  await guardarCopia();
}

function codigoSaipos(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  const s = String(raw).trim();
  if (!/^\d{1,12}$/.test(s)) throw new PedidoErro("O código Saipos é só número.", 400);
  return s;
}

function sanearComidas(raw: unknown): Comida[] | null {
  if (raw == null) return null;
  if (!Array.isArray(raw)) throw new PedidoErro("A ficha da pizza veio incompleta.", 400);
  if (raw.length > 40) throw new PedidoErro("A ficha tem linhas demais.", 400);
  return raw.map((item) => {
    const f = item as Record<string, unknown>;
    const name = typeof f.name === "string" ? f.name.trim() : "";
    if (name.length < 2 || name.length > 80) throw new PedidoErro("Cada comida da ficha precisa de um nome.", 400);
    const unit = f.unit === "UN" || f.unit === "L" || f.unit === "KG" ? f.unit : null;
    if (!unit) throw new PedidoErro("Unidade da ficha: KG, UN ou L.", 400);
    const qty = parseQuantidade(f.qty, unit === "UN" ? "UN" : "KG");
    if (qty == null) throw new PedidoErro("Quantidade inválida na ficha.", 400);
    let saiposId: string | null = null;
    if (f.saiposId != null && f.saiposId !== "") saiposId = codigoSaipos(f.saiposId);
    return { name, pretty: typeof f.pretty === "string" && f.pretty.trim() ? f.pretty.trim() : name, qty, unit, saiposId };
  });
}

async function codigoLivre(codigo: string | null, ignorarId?: string) {
  if (!codigo) return;
  const rows = await sql<{ id: string }>(`select id from items where saipos_id = $1`, [codigo]);
  if (rows.some((r) => r.id !== ignorarId)) throw new PedidoErro("Esse código já está em outro item.", 400);
}

export async function adicionarItem(body: Record<string, unknown>): Promise<Item> {
  const kind = body.kind;
  if (kind !== "benef" && kind !== "pizza25" && kind !== "pizza" && kind !== "insumo") {
    throw new PedidoErro("Escolha o tipo do item.", 400);
  }
  const pretty = typeof body.pretty === "string" ? body.pretty.trim() : "";
  if (pretty.length < 2 || pretty.length > 80) throw new PedidoErro("Escreva o nome do item.", 400);
  const unit = body.unit === "UN" ? "UN" : body.unit === "KG" ? "KG" : null;
  if (!unit) throw new PedidoErro("A unidade é KG ou UN.", 400);
  const saipos = codigoSaipos(body.saiposId);
  await codigoLivre(saipos);
  let principalQty: number | null = null;
  let yieldQty: number | null = null;
  let principalUnit: string | null = null;
  let principalName: string | null = null;
  if (kind === "benef") {
    principalUnit = body.principalUnit === "UN" || body.principalUnit === "L" ? body.principalUnit : "KG";
    principalQty = parseQuantidade(body.principalQty, principalUnit === "UN" ? "UN" : "KG");
    yieldQty = parseQuantidade(body.yieldQty, unit);
    if (principalQty == null || yieldQty == null) throw new PedidoErro("Informe o peso da ficha e o rendimento.", 400);
    principalName = typeof body.principalName === "string" ? body.principalName.trim().slice(0, 80) : null;
  }
  const foods = kind === "pizza" || kind === "pizza25" ? sanearComidas(body.foods ?? []) : null;
  const section = kind === "pizza25" || (kind === "benef" && body.section === "p25") ? "p25" : kind === "pizza" ? "pizza" : kind === "insumo" ? "insumo" : "recheio";
  const id = `n-${randomUUID().slice(0, 8)}`;
  const ordem = await sql<{ n: number }>(`select coalesce(max(sort_order), 0) + 10 as n from items`);
  const batch = limiteReceitas(principalQty, kind);
  await sql(
    `insert into items (
      id, saipos_id, name, pretty, short_label, kind, section, unit, active, sort_order,
      principal_name, principal_pretty, principal_qty, principal_unit, yield_qty, batch_recipes, foods
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,true,$9,$10,$11,$12,$13,$14,$15,$16::jsonb)`,
    [
      id, saipos, pretty, pretty, pretty, kind, section, unit, ordem[0]?.n ?? 10,
      principalName, principalName, principalQty, principalUnit, yieldQty, batch,
      foods ? JSON.stringify(foods) : null,
    ],
  );
  await guardarCopia();
  return itemPorId(id, false);
}

export async function atualizarItem(id: string, body: Record<string, unknown>): Promise<Item> {
  const atual = await itemPorId(id, false);
  const pretty = typeof body.pretty === "string" ? body.pretty.trim() : atual.pretty;
  if (pretty.length < 2 || pretty.length > 80) throw new PedidoErro("Escreva o nome do item.", 400);
  const unit = body.unit === "UN" || body.unit === "KG" ? body.unit : atual.unit;
  const active = typeof body.active === "boolean" ? body.active : atual.active;
  const saipos = body.saiposId === undefined ? atual.saiposId : codigoSaipos(body.saiposId);
  await codigoLivre(saipos, id);
  let principalQty = atual.principalQty;
  let yieldQty = atual.yieldQty;
  let principalUnit = atual.principalUnit;
  let principalName = atual.principalName;
  let foods = atual.foods;
  if (atual.kind === "benef") {
    principalUnit = body.principalUnit === "UN" || body.principalUnit === "L" || body.principalUnit === "KG" ? body.principalUnit : principalUnit ?? "KG";
    if (body.principalQty !== undefined) principalQty = parseQuantidade(body.principalQty, principalUnit === "UN" ? "UN" : "KG");
    if (body.yieldQty !== undefined) yieldQty = parseQuantidade(body.yieldQty, unit);
    if (principalQty == null || yieldQty == null) throw new PedidoErro("Informe o peso da ficha e o rendimento.", 400);
    if (typeof body.principalName === "string") principalName = body.principalName.trim().slice(0, 80) || null;
  }
  if ((atual.kind === "pizza" || atual.kind === "pizza25") && body.foods !== undefined) {
    foods = sanearComidas(body.foods);
  }
  const batch = limiteReceitas(principalQty, atual.kind);
  await sql(
    `update items set
      saipos_id=$2, name=$3, pretty=$4, short_label=$5, unit=$6, active=$7,
      principal_name=$8, principal_pretty=$9, principal_qty=$10, principal_unit=$11,
      yield_qty=$12, batch_recipes=$13, foods=$14::jsonb
     where id=$1`,
    [
      id, saipos, pretty, pretty, pretty, unit, active,
      principalName, principalName, principalQty, principalUnit, yieldQty, batch,
      foods ? JSON.stringify(foods) : null,
    ],
  );
  await guardarCopia();
  return itemPorId(id, false);
}

export async function copiaAtual() {
  const estado = await painel();
  const records = await sql<Row>(`select * from records order by event_date, event_time`);
  return {
    versao: 1,
    geradoEm: new Date().toISOString(),
    pessoas: estado.pessoas,
    itens: estado.itens,
    registros: records.map(regDe),
  };
}

type Copia = {
  versao?: number;
  pessoas?: Pessoa[];
  itens?: Item[];
  registros?: Registro[];
};

async function inseriu(consulta: Promise<unknown[]>): Promise<boolean> {
  try {
    const rows = await consulta;
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function restaurarCopia(copia: Copia, pessoaBruta: unknown, frase: unknown, confirmar: unknown) {
  if (confirmar !== true || frase !== "RESTAURAR") throw new PedidoErro("Digite RESTAURAR para trazer a cópia.", 400);
  await pessoaAtiva(pessoaBruta);
  let pessoas = 0;
  let itens = 0;
  let registros = 0;
  for (const p of copia.pessoas ?? []) {
    if (!p || typeof p.name !== "string" || typeof p.id !== "string") continue;
    if (await inseriu(sql(
      `insert into people (id, name, active, sort_order) values ($1, $2, $3, $4)
       on conflict (id) do nothing returning id`,
      [p.id, p.name.slice(0, 40), p.active !== false, p.sortOrder ?? 0],
    ))) pessoas += 1;
  }
  for (const item of copia.itens ?? []) {
    if (!item || typeof item.id !== "string" || typeof item.pretty !== "string") continue;
    if (item.unit !== "KG" && item.unit !== "UN") continue;
    if (!["benef", "pizza25", "pizza", "insumo"].includes(item.kind)) continue;
    if (await inseriu(sql(
      `insert into items (
        id, saipos_id, name, pretty, short_label, kind, section, unit, active, sort_order,
        chain, chain_step, chain_label, principal_name, principal_pretty, principal_qty, principal_unit,
        yield_qty, batch_recipes, others_text, ficha_date, foods, grupo
      ) values (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb,$23
      ) on conflict (id) do nothing returning id`,
      [
        item.id, item.saiposId, item.name || item.pretty, item.pretty, item.shortLabel || item.pretty,
        item.kind, item.section || item.kind, item.unit, item.active !== false, item.sortOrder ?? 0,
        item.chain, item.chainStep, item.chainLabel, item.principalName, item.principalPretty,
        item.principalQty, item.principalUnit, item.yieldQty, item.batchRecipes, item.othersText,
        item.fichaDate, item.foods ? JSON.stringify(item.foods) : null, item.grupo,
      ],
    ))) itens += 1;
  }
  for (const r of copia.registros ?? []) {
    if (!r || typeof r.id !== "string" || (r.kind !== "producao" && r.kind !== "perda")) continue;
    if (await inseriu(sql(
      `insert into records (
        id, kind, loss_kind, item_id, item_name, saipos_id, unit, qty, gross_qty, gross_unit,
        expected_qty, deviation, alert_yield, alert_batch, reason, person_name, event_date, event_time,
        status, launched_by, launched_at, breakdown
      ) values (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date,$18,$19,$20,$21,$22::jsonb
      ) on conflict (id) do nothing returning id`,
      [
        r.id, r.kind, r.lossKind, r.itemId, r.itemName, r.saiposId, r.unit, r.qty, r.grossQty, r.grossUnit,
        r.expectedQty, r.deviation, r.alertYield, r.alertBatch, r.reason, r.personName, r.eventDate, r.eventTime,
        r.status === "lancado" ? "lancado" : "pendente", r.launchedBy, r.launchedAt,
        r.breakdown ? JSON.stringify(r.breakdown) : null,
      ],
    ))) registros += 1;
  }
  await guardarCopia();
  return { pessoas, itens, registros };
}

export async function restaurarDia(diaCopia: string, pessoaBruta: unknown, frase: unknown, confirmar: unknown) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(diaCopia)) throw new PedidoErro("Cópia não encontrada.", 404);
  const rows = await sql<{ payload: Copia }>(`select payload from snapshots where taken_on = $1::date`, [diaCopia]);
  const payload = jsonVal<Copia>(rows[0]?.payload);
  if (!payload) throw new PedidoErro("Cópia não encontrada.", 404);
  return restaurarCopia(payload, pessoaBruta, frase, confirmar);
}
