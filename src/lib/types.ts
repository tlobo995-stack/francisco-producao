export type Kind = "benef" | "pizza25" | "pizza" | "insumo";

export type Comida = {
  name: string;
  pretty: string;
  qty: number;
  unit: string;
  saiposId: string | null;
};

export type Item = {
  id: string;
  saiposId: string | null;
  name: string;
  pretty: string;
  shortLabel: string;
  kind: Kind;
  section: string;
  unit: "KG" | "UN";
  active: boolean;
  sortOrder: number;
  chain: string | null;
  chainStep: number | null;
  chainLabel: string | null;
  principalName: string | null;
  principalPretty: string | null;
  principalQty: number | null;
  principalUnit: string | null;
  yieldQty: number | null;
  batchRecipes: number | null;
  othersText: string | null;
  fichaDate: string | null;
  foods: Comida[] | null;
  grupo: string | null;
};

export type Registro = {
  id: string;
  kind: "producao" | "perda" | "contagem";
  lossKind: string | null;
  itemId: string | null;
  itemName: string;
  saiposId: string | null;
  unit: string;
  qty: number;
  grossQty: number | null;
  grossUnit: string | null;
  expectedQty: number | null;
  deviation: number | null;
  alertYield: boolean;
  alertBatch: boolean;
  reason: string | null;
  personName: string;
  eventDate: string;
  eventTime: string;
  status: "pendente" | "lancado";
  launchedBy: string | null;
  launchedAt: string | null;
  breakdown: Comida[] | null;
};

export type Pessoa = { id: string; name: string; active: boolean; sortOrder: number };

export type Excluido = {
  auditId: number;
  recordId: string;
  personName: string | null;
  at: string;
  summary: string | null;
};
