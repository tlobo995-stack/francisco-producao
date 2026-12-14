export class PedidoErro extends Error {
  status: number;
  codigo?: string;
  extra?: Record<string, unknown>;
  constructor(message: string, status = 400, codigo?: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.codigo = codigo;
    this.extra = extra;
  }
}
