/**
 * Notificações internas: QUEM recebe os avisos de cada ação do site.
 * Registo único — para um novo evento basta acrescentar uma entrada em NOTIFICATION_EVENTS
 * e chamar `resolveRecipients("<chave>")` no sítio onde o aviso é enviado.
 * Os endereços e as ligações evento → endereços são editáveis em /admin/notifications.
 */

export type NotificationEvent = {
  key: string;
  label: string;
  description: string;
  /** Também avisa a caixa do(s) departamento(s) escolhido(s) pelo candidato */
  perDepartment?: boolean;
};

export const NOTIFICATION_EVENTS = [
  { key: "contact", label: "Mensagem de contacto", description: "Alguém submete o formulário de contacto." },
  { key: "application", label: "Nova candidatura", description: "Alguém submete uma candidatura.", perDepartment: true },
  { key: "interview-booked", label: "Entrevista marcada", description: "Um candidato marca ou reagenda a entrevista.", perDepartment: true },
  { key: "interview-cancelled", label: "Entrevista cancelada", description: "Um candidato cancela a entrevista.", perDepartment: true },
] as const satisfies readonly NotificationEvent[];

export type NotificationKey = (typeof NOTIFICATION_EVENTS)[number]["key"];

export type NotificationAddress = { id: string; label: string; email: string };

export type NotificationConfig = {
  /** Livro de endereços da equipa */
  addresses: NotificationAddress[];
  /** evento → ids de endereços */
  routes: Record<string, string[]>;
  /** slug do departamento → ids de endereços (usado nos eventos com perDepartment) */
  departments: Record<string, string[]>;
};

export const DEFAULT_ADDRESSES: NotificationAddress[] = [
  { id: "direcao", label: "Direção", email: "direcao@portospaceteam.pt" },
  { id: "geral", label: "Geral", email: "geral@portospaceteam.pt" },
  { id: "operacoes", label: "Operações", email: "operacoes@portospaceteam.pt" },
  { id: "parcerias", label: "Parcerias", email: "parcerias@portospaceteam.pt" },
  { id: "marketing", label: "Marketing", email: "marketing@portospaceteam.pt" },
  { id: "invictus", label: "INVICTUS", email: "invictus@portospaceteam.pt" },
  { id: "icarus", label: "ICARUS", email: "icarus@portospaceteam.pt" },
];

export function defaultConfig(): NotificationConfig {
  return {
    addresses: DEFAULT_ADDRESSES,
    routes: Object.fromEntries(NOTIFICATION_EVENTS.map((e) => [e.key, ["direcao"]])),
    departments: {},
  };
}
