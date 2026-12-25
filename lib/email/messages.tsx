import { siteUrl } from "@/lib/env";
import { Notice } from "./template";

type Locale = "pt" | "en";
const pick = <T,>(l: Locale, v: { pt: T; en: T }) => v[l];

export type Message = { subject: string; react: React.ReactElement };

/* ---------------- Admin ---------------- */

export function verificationEmail({ name, url }: { name: string; url: string }): Message {
  return {
    subject: "Confirma o teu email · Porto Space Team",
    react: (
      <Notice
        preview="Confirma o teu email para ativar a conta"
        title={`Olá ${name}, confirma o teu email`}
        paragraphs={[
          "Recebemos um pedido de registo no painel de administração da Porto Space Team.",
          "Depois de confirmares o email, um administrador terá de aprovar o teu acesso. Se não foste tu, ignora esta mensagem.",
        ]}
        cta={{ label: "Confirmar email", url }}
      />
    ),
  };
}

export function passwordResetEmail({ name, url }: { name: string; url: string }): Message {
  return {
    subject: "Redefinir a palavra-passe · Porto Space Team",
    react: (
      <Notice
        preview="Redefine a tua palavra-passe"
        title={`Olá ${name}, redefine a palavra-passe`}
        paragraphs={[
          "Recebemos um pedido para redefinir a palavra-passe da tua conta na Porto Space Team. O link é válido durante 1 hora.",
          "Se não foste tu, ignora esta mensagem: a tua palavra-passe atual continua a funcionar.",
        ]}
        cta={{ label: "Escolher nova palavra-passe", url }}
      />
    ),
  };
}

export function adminInviteEmail({ inviter, roleLabel, url }: { inviter: string; roleLabel: string; url: string }): Message {
  return {
    subject: "Foste convidado para o painel · Porto Space Team",
    react: (
      <Notice
        preview="Convite para o painel de administração"
        title="Foste convidado para o painel"
        paragraphs={[
          `${inviter} convidou-te para o painel de administração da Porto Space Team com o perfil "${roleLabel}".`,
          "Cria a tua conta com este email e confirma-o. O convite expira em 7 dias.",
        ]}
        cta={{ label: "Criar conta", url }}
      />
    ),
  };
}

export function inventoryInviteEmail({ inviter, url }: { inviter: string; url: string }): Message {
  return {
    subject: "Foste convidado para o inventário · Porto Space Team",
    react: (
      <Notice
        preview="Convite para o inventário da equipa"
        title="Foste convidado para o inventário"
        paragraphs={[
          `${inviter} deu-te acesso ao INVENTARIUS, o inventário da Porto Space Team (funciona no telemóvel).`,
          "Cria a tua conta com este email e confirma-o. O convite expira em 7 dias.",
        ]}
        cta={{ label: "Criar conta", url }}
      />
    ),
  };
}

export function notificationTestEmail({ address, sender }: { address: string; sender: string }): Message {
  return {
    subject: "Teste de notificações · Porto Space Team",
    react: (
      <Notice
        preview="Email de teste das notificações do site"
        title="Teste de notificações"
        paragraphs={[
          `${sender} enviou este teste a partir do painel do site, para confirmar que os avisos chegam a ${address}.`,
          "Se estás a ler isto, está tudo a funcionar. Não é preciso responder.",
        ]}
      />
    ),
  };
}

export function accessApprovedEmail({ name }: { name: string }): Message {
  return {
    subject: "O teu acesso foi aprovado · Porto Space Team",
    react: (
      <Notice
        preview="Já podes entrar no painel"
        title={`Bem-vindo, ${name}!`}
        paragraphs={["O teu acesso ao painel de administração foi aprovado. Já podes iniciar sessão."]}
        cta={{ label: "Entrar no painel", url: `${siteUrl()}/admin/sign-in` }}
      />
    ),
  };
}

/* ---------------- Candidaturas ---------------- */

export function applicationReceivedEmail(p: {
  locale: Locale;
  name: string;
  ref: string;
  /** Por ordem de preferência */
  departments: string[];
}): Message {
  const l = p.locale;
  return {
    subject: pick(l, {
      pt: `[${p.ref}] Candidatura recebida · Porto Space Team`,
      en: `[${p.ref}] Application received · Porto Space Team`,
    }),
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: "Recebemos a tua candidatura", en: "We received your application" })}
        title={pick(l, { pt: `Obrigado, ${p.name}!`, en: `Thank you, ${p.name}!` })}
        paragraphs={[
          pick(l, {
            pt: "Recebemos a tua candidatura. A equipa vai analisá-la e entraremos em contacto por email. Guarda a tua referência para acompanhar o estado.",
            en: "We received your application. Our team will review it and contact you by email. Keep your reference to follow its status.",
          }),
        ]}
        details={[
          [pick(l, { pt: "Referência", en: "Reference" }), p.ref],
          ...p.departments.map(
            (d, i): [string, string] => [
              pick(l, { pt: `${i + 1}.ª opção`, en: `Choice #${i + 1}` }),
              d,
            ],
          ),
        ]}
        cta={{
          label: pick(l, { pt: "Ver estado da candidatura", en: "Check application status" }),
          url: `${siteUrl()}/${l}/apply?ref=${encodeURIComponent(p.ref)}`,
        }}
      />
    ),
  };
}

export function applicationInternalEmail(p: {
  name: string;
  email: string;
  ref: string;
  course: string;
  year: string;
  departments: string[];
  id: string;
}): Message {
  return {
    subject: `[${p.ref}] Nova candidatura: ${p.name}`,
    react: (
      <Notice
        preview={`${p.name} candidatou-se a ${p.departments.join(", ")}`}
        title="Nova candidatura"
        paragraphs={[`${p.name} submeteu uma candidatura.`]}
        details={[
          ["Email", p.email],
          ["Curso", `${p.course} (${p.year})`],
          ...p.departments.map((d, i): [string, string] => [`${i + 1}.ª opção`, d]),
        ]}
        cta={{ label: "Abrir no painel", url: `${siteUrl()}/admin/applications/${p.id}` }}
      />
    ),
  };
}

export type StatusKind = "reviewing" | "interview" | "accepted" | "rejected";

export function statusUpdateEmail(p: {
  locale: Locale;
  name: string;
  ref: string;
  status: StatusKind;
  /** Departamento a que o estado se refere (em "reviewing" é geral e vem vazio) */
  department?: string;
}): Message {
  const l = p.locale;
  const d = p.department ?? "";
  const copy: Record<StatusKind, { subject: { pt: string; en: string }; title: { pt: string; en: string }; body: { pt: string; en: string } }> = {
    reviewing: {
      subject: { pt: "A tua candidatura está em análise", en: "Your application is under review" },
      title: { pt: "A tua candidatura está em análise", en: "Your application is under review" },
      body: {
        pt: "Já começámos a analisar a tua candidatura. Voltaremos a contactar-te assim que houver novidades.",
        en: "We have started reviewing your application. We will get back to you as soon as there is news.",
      },
    },
    interview: {
      subject: { pt: `Convite para entrevista · ${d}`, en: `Interview invitation · ${d}` },
      title: { pt: `Convite para entrevista — ${d}`, en: `Interview invitation — ${d}` },
      body: {
        pt: `Gostámos da tua candidatura e queremos conhecer-te melhor. Escolhe um horário para a entrevista do departamento ${d}.`,
        en: `We liked your application and would like to get to know you. Pick a time for the ${d} department interview.`,
      },
    },
    accepted: {
      subject: { pt: `Bem-vindo à Porto Space Team! · ${d}`, en: `Welcome to Porto Space Team! · ${d}` },
      title: { pt: `Foste aceite — ${d} 🚀`, en: `You're in — ${d} 🚀` },
      body: {
        pt: `Temos o prazer de te informar que foste aceite no departamento ${d}. Entraremos em contacto com os próximos passos.`,
        en: `We are happy to tell you that you have been accepted into the ${d} department. We will follow up with next steps.`,
      },
    },
    rejected: {
      subject: { pt: `Atualização da candidatura${d ? ` · ${d}` : ""}`, en: `Application update${d ? ` · ${d}` : ""}` },
      title: { pt: "Atualização da tua candidatura", en: "An update on your application" },
      body: {
        pt: `Obrigado pelo interesse${d ? ` no departamento ${d}` : ""}. Desta vez não vamos avançar com a tua candidatura, mas encorajamos-te a voltar a candidatar-te no futuro.`,
        en: `Thank you for your interest${d ? ` in the ${d} department` : ""}. We will not be moving forward this time, but we encourage you to apply again in the future.`,
      },
    },
  };
  const c = copy[p.status];
  return {
    subject: `[${p.ref}] ${pick(l, c.subject)}`,
    react: (
      <Notice
        locale={l}
        preview={pick(l, c.subject)}
        title={pick(l, c.title)}
        paragraphs={[pick(l, c.body)]}
        details={[[pick(l, { pt: "Referência", en: "Reference" }), p.ref]]}
        cta={
          p.status === "interview"
            ? {
                label: pick(l, { pt: "Escolher horário", en: "Pick a time" }),
                url: `${siteUrl()}/${l}/apply?ref=${encodeURIComponent(p.ref)}`,
              }
            : undefined
        }
      />
    ),
  };
}

export function applicationRemovedEmail(p: { locale: Locale; name: string; ref: string }): Message {
  const l = p.locale;
  return {
    subject: `[${p.ref}] ${pick(l, { pt: "A tua candidatura foi removida", en: "Your application was removed" })}`,
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: "A tua candidatura foi removida", en: "Your application was removed" })}
        title={pick(l, { pt: "Candidatura removida", en: "Application removed" })}
        paragraphs={[
          pick(l, {
            pt: `Olá ${p.name}, a tua candidatura (${p.ref}) foi removida do nosso sistema. Se achas que foi um engano, responde a este email.`,
            en: `Hi ${p.name}, your application (${p.ref}) was removed from our system. If you think this was a mistake, just reply to this email.`,
          }),
        ]}
      />
    ),
  };
}

/* ---------------- Entrevistas ---------------- */

export function interviewBookedEmail(p: {
  locale: Locale;
  name: string;
  ref: string;
  department: string;
  when: string;
  meetUrl: string;
}): Message {
  const l = p.locale;
  return {
    subject: `[${p.ref}] ${pick(l, { pt: `Entrevista confirmada · ${p.department}`, en: `Interview confirmed · ${p.department}` })}`,
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: "A tua entrevista está marcada", en: "Your interview is booked" })}
        title={pick(l, { pt: "Entrevista confirmada", en: "Interview confirmed" })}
        paragraphs={[
          pick(l, {
            pt: "Está tudo marcado. Entra na sala alguns minutos antes da hora. A hora indicada é a de Lisboa. Podes remarcar ou cancelar até 24 horas antes, na página da candidatura.",
            en: "You're all set. Join the room a few minutes before the start time. Times are Lisbon time. You can reschedule or cancel up to 24 hours before, from your application page.",
          }),
        ]}
        details={[
          [pick(l, { pt: "Departamento", en: "Department" }), p.department],
          [pick(l, { pt: "Quando", en: "When" }), p.when],
        ]}
        cta={{ label: pick(l, { pt: "Entrar na reunião", en: "Join the meeting" }), url: p.meetUrl }}
      />
    ),
  };
}

export function interviewBookedInternalEmail(p: {
  name: string;
  email: string;
  department: string;
  when: string;
  meetUrl: string;
  id: string;
  /** Substituiu uma reserva anterior */
  rescheduled?: boolean;
}): Message {
  return {
    subject: `${p.rescheduled ? "Entrevista remarcada" : "Entrevista marcada"}: ${p.name} · ${p.department} · ${p.when}`,
    react: (
      <Notice
        preview={`${p.name} marcou entrevista`}
        title={p.rescheduled ? "Entrevista remarcada" : "Nova entrevista marcada"}
        paragraphs={[p.rescheduled ? `${p.name} remarcou a entrevista para um novo horário.` : `${p.name} reservou um horário.`]}
        details={[
          ["Email", p.email],
          ["Departamento", p.department],
          ["Quando", p.when],
          ["Sala", p.meetUrl],
        ]}
        cta={{ label: "Ver candidatura", url: `${siteUrl()}/admin/applications/${p.id}` }}
      />
    ),
  };
}

/** Reserva libertada: `byTeam` = a equipa libertou o horário; senão é a confirmação do cancelamento pedido pelo candidato. */
export function interviewCancelledEmail(p: {
  locale: Locale;
  name: string;
  ref: string;
  department: string;
  when: string;
  byTeam: boolean;
}): Message {
  const l = p.locale;
  const title = pick(l, { pt: "Entrevista cancelada", en: "Interview cancelled" });
  return {
    subject: `[${p.ref}] ${title} · ${p.department}`,
    react: (
      <Notice
        locale={l}
        preview={title}
        title={title}
        paragraphs={[
          p.byTeam
            ? pick(l, {
                pt: `Olá ${p.name}, a equipa teve de libertar o teu horário de entrevista. Pedimos desculpa pelo incómodo — escolhe um novo horário quando te der jeito.`,
                en: `Hi ${p.name}, the team had to release your interview slot. Sorry for the inconvenience — please pick a new time whenever suits you.`,
              })
            : pick(l, {
                pt: "A tua entrevista foi cancelada, como pediste. Podes escolher outro horário quando quiseres.",
                en: "Your interview was cancelled, as you requested. You can pick another time whenever you like.",
              }),
        ]}
        details={[
          [pick(l, { pt: "Departamento", en: "Department" }), p.department],
          [pick(l, { pt: "Era em", en: "Was on" }), p.when],
        ]}
        cta={{ label: pick(l, { pt: "Escolher novo horário", en: "Pick a new time" }), url: `${siteUrl()}/${l}/apply?ref=${encodeURIComponent(p.ref)}` }}
      />
    ),
  };
}

export function interviewCancelledInternalEmail(p: {
  name: string;
  email: string;
  department: string;
  when: string;
  id: string;
}): Message {
  return {
    subject: `Entrevista cancelada: ${p.name} · ${p.department} · ${p.when}`,
    react: (
      <Notice
        preview={`${p.name} cancelou a entrevista`}
        title="Entrevista cancelada pelo candidato"
        paragraphs={[`${p.name} cancelou a entrevista. O horário voltou a ficar livre.`]}
        details={[
          ["Email", p.email],
          ["Departamento", p.department],
          ["Era em", p.when],
        ]}
        cta={{ label: "Ver candidatura", url: `${siteUrl()}/admin/applications/${p.id}` }}
      />
    ),
  };
}

/* ---------------- Contactos ---------------- */

export function contactReceivedEmail(p: { name: string; ticket: string }): Message {
  return {
    subject: `[${p.ticket}] Recebemos a tua mensagem / We got your message`,
    react: (
      <Notice
        preview="Recebemos a tua mensagem"
        title={`Obrigado, ${p.name}!`}
        paragraphs={[
          "Recebemos a tua mensagem e responderemos o mais brevemente possível.",
          "We received your message and will get back to you as soon as possible.",
        ]}
        details={[["Ticket", p.ticket]]}
      />
    ),
  };
}

export function contactInternalEmail(p: {
  name: string;
  email: string;
  subject: string;
  message: string;
  ticket: string;
  id: string;
}): Message {
  return {
    subject: `[${p.ticket}] Novo contacto: ${p.name}`,
    react: (
      <Notice
        preview={p.message.slice(0, 90)}
        title="Novo pedido de contacto"
        paragraphs={[p.message]}
        details={[
          ["De", `${p.name} <${p.email}>`],
          ["Assunto", p.subject],
        ]}
        cta={{ label: "Abrir no painel", url: `${siteUrl()}/admin/contacts/${p.id}` }}
      />
    ),
  };
}

/* ---------------- Newsletter ---------------- */

export function newsletterConfirmEmail(p: { locale: Locale; name: string; confirmUrl: string; unsubscribeUrl: string }): Message {
  const l = p.locale;
  return {
    subject: pick(l, { pt: "Confirma a tua subscrição · Porto Space Team", en: "Confirm your subscription · Porto Space Team" }),
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: "Confirma o teu email para receber a newsletter", en: "Confirm your email to get the newsletter" })}
        title={pick(l, { pt: `Olá ${p.name}, confirma a tua subscrição`, en: `Hi ${p.name}, confirm your subscription` })}
        paragraphs={[
          pick(l, {
            pt: "Pediram para subscrever a newsletter da Porto Space Team com este email. Só começas a receber as edições depois de confirmares.",
            en: "Someone asked to subscribe this email to the Porto Space Team newsletter. You will only receive issues once you confirm.",
          }),
          pick(l, { pt: "Se não foste tu, ignora este email e não acontece nada.", en: "If this wasn't you, just ignore this email and nothing happens." }),
        ]}
        cta={{ label: pick(l, { pt: "Confirmar subscrição", en: "Confirm subscription" }), url: p.confirmUrl }}
        footnote={`${pick(l, { pt: "Cancelar", en: "Unsubscribe" })}: ${p.unsubscribeUrl}`}
      />
    ),
  };
}

export function newsletterWelcomeEmail(p: { locale: Locale; name: string; unsubscribeUrl: string }): Message {
  const l = p.locale;
  return {
    subject: pick(l, { pt: "Subscrição confirmada · Porto Space Team", en: "Subscription confirmed · Porto Space Team" }),
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: "Bem-vindo à newsletter", en: "Welcome to the newsletter" })}
        title={pick(l, { pt: `Bem-vindo, ${p.name}!`, en: `Welcome, ${p.name}!` })}
        paragraphs={[
          pick(l, {
            pt: "Vais receber as novidades da Porto Space Team diretamente no teu email.",
            en: "You will receive Porto Space Team news straight to your inbox.",
          }),
        ]}
        footnote={`${pick(l, { pt: "Cancelar subscrição", en: "Unsubscribe" })}: ${p.unsubscribeUrl}`}
      />
    ),
  };
}

export function newsletterIssueEmail(p: {
  locale: Locale;
  title: string;
  pdfUrl: string;
  previewUrl?: string | null;
}): Message {
  const l = p.locale;
  return {
    subject: pick(l, { pt: `Saiu: ${p.title}`, en: `Out now: ${p.title}` }),
    react: (
      <Notice
        locale={l}
        preview={pick(l, { pt: `${p.title} já saiu`, en: `${p.title} is out` })}
        title={p.title}
        paragraphs={[
          pick(l, {
            pt: "A nova edição da nossa newsletter já está disponível. Boa leitura!",
            en: "The new issue of our newsletter is available now. Enjoy the read!",
          }),
        ]}
        image={p.previewUrl ? { src: p.previewUrl, alt: p.title } : undefined}
        cta={{ label: pick(l, { pt: "Ler newsletter (PDF)", en: "Read the newsletter (PDF)" }), url: p.pdfUrl }}
      />
    ),
  };
}
